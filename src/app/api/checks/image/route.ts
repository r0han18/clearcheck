import { createHash } from "node:crypto";
import { extractClaimsFromImage } from "@/lib/fact-check/image-claims";
import { getFactChecksBySourceHash } from "@/lib/fact-check/queries";
import {
  createFactCheck,
  getCurrentPipelineVersion,
} from "@/lib/fact-check/service";
import { toPublicFactCheck } from "@/lib/fact-check/types";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from "@/lib/image-input";
import { enforceRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await enforceRateLimit(request, "image");
  if (limited) return limited;

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Upload the image as multipart form data." },
      { status: 400 },
    );
  }

  const image = formData.get("image");

  if (!image || typeof image === "string") {
    return Response.json(
      { error: "Choose an image to check." },
      { status: 400 },
    );
  }

  if (!ALLOWED_IMAGE_TYPES.has(image.type)) {
    return Response.json(
      { error: "Use a JPG, PNG, or WebP image." },
      { status: 415 },
    );
  }

  if (image.size === 0) {
    return Response.json({ error: "The image is empty." }, { status: 400 });
  }

  if (image.size > MAX_IMAGE_BYTES) {
    return Response.json(
      { error: "Keep the image under 6 MB." },
      { status: 413 },
    );
  }

  const bytes = Buffer.from(await image.arrayBuffer());
  const sourceHash = createHash("sha256").update(bytes).digest("hex");
  const existingChecks = await getFactChecksBySourceHash(sourceHash);

  const canReuseImageChecks =
    existingChecks.length > 0 &&
    existingChecks.every(
      (check) =>
        check.aiUsed &&
        check.pipelineVersion === getCurrentPipelineVersion(),
    );

  if (canReuseImageChecks) {
    return Response.json({
      checks: existingChecks.map((check) => ({
        check: toPublicFactCheck(check),
        deduplicated: true,
      })),
      claims: existingChecks.map((check) => check.claim),
      extractedText: "",
      description: "",
      message:
        "This exact image was checked before, so the saved result is shown.",
    });
  }

  const dataUrl = `data:${image.type};base64,${bytes.toString("base64")}`;
  const extractionResult = await extractClaimsFromImage({
    dataUrl,
    mimeType: image.type,
  });

  if (!extractionResult.extraction) {
    return Response.json(
      {
        error:
          extractionResult.warning ||
          "The image could not be read. Please try another image.",
      },
      { status: 502 },
    );
  }

  const { extractedText, description, claims } = extractionResult.extraction;

  if (claims.length === 0) {
    return Response.json({
      checks: [],
      claims: [],
      extractedText,
      description,
      message:
        "No checkable factual claim was found in this image. Try an image with a clear statement or headline.",
    });
  }

  const settled = await Promise.allSettled(
    claims.map((claim) => createFactCheck(claim, { sourceHash })),
  );

  const checks = settled.flatMap((result) => {
    if (result.status !== "fulfilled") {
      console.error("Image claim check failed", result.reason);
      return [];
    }

    return [
      {
        check: toPublicFactCheck(result.value.check),
        deduplicated: result.value.deduplicated,
      },
    ];
  });

  if (checks.length === 0) {
    return Response.json(
      {
        error:
          "The image was read, but its claims could not be checked. Please try again.",
        extractedText,
        description,
        claims,
      },
      { status: 500 },
    );
  }

  return Response.json({
    checks,
    claims,
    extractedText,
    description,
  });
}