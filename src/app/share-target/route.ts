import { lt } from "drizzle-orm";
import { db } from "@/db";
import { sharedImports } from "@/db/schema";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from "@/lib/image-input";
import {
  consumeRateLimit,
  isRateLimitEnabled,
  routeRateLimits,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";

function redirectToApp(_request: Request, params: Record<string, string>) {
  const searchParams = new URLSearchParams(params);
  const query = searchParams.toString();

  return new Response(null, {
    status: 303,
    headers: {
      Location: query ? `/?${query}` : "/",
    },
  });
}

export async function POST(request: Request) {
  if (isRateLimitEnabled()) {
    const rate = await consumeRateLimit(request, routeRateLimits("share"));
    if (!rate.allowed) {
      return redirectToApp(request, {
        shareError:
          "Too many items were shared recently. Please wait and try again.",
      });
    }
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return redirectToApp(request, {
      shareError: "The shared content could not be read.",
    });
  }

  const image = formData.get("image");
  const sharedTitle = String(formData.get("title") ?? "").trim();
  const sharedText = String(formData.get("text") ?? "").trim();
  const sharedUrl = String(formData.get("url") ?? "").trim();

  await db
    .delete(sharedImports)
    .where(
      lt(sharedImports.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)),
    );

  if (image && typeof image !== "string") {
    if (!ALLOWED_IMAGE_TYPES.has(image.type)) {
      return redirectToApp(request, {
        shareError: "Use a JPG, PNG, or WebP image.",
      });
    }

    if (image.size === 0 || image.size > MAX_IMAGE_BYTES) {
      return redirectToApp(request, {
        shareError: "Keep the shared image under 6 MB.",
      });
    }

    const bytes = Buffer.from(await image.arrayBuffer());
    const [shared] = await db
      .insert(sharedImports)
      .values({
        kind: "image",
        mimeType: image.type,
        data: bytes.toString("base64"),
      })
      .returning({ id: sharedImports.id });

    return redirectToApp(request, { share: shared.id });
  }

  const text = [sharedTitle, sharedText].filter(Boolean).join("\n").trim();

  if (text) {
    const [shared] = await db
      .insert(sharedImports)
      .values({
        kind: "text",
        text: text.slice(0, 4000),
      })
      .returning({ id: sharedImports.id });

    return redirectToApp(request, { share: shared.id });
  }

  if (sharedUrl) {
    return redirectToApp(request, {
      shareError:
        "Shared links are not fetched yet. Share a screenshot or the statement text instead.",
    });
  }

  return redirectToApp(request, {
    shareError: "No image or text was found in the shared content.",
  });
}