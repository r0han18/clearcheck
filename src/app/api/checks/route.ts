import { createFactCheck } from "@/lib/fact-check/service";
import { getRecentChecks } from "@/lib/fact-check/queries";
import { toPublicFactCheck } from "@/lib/fact-check/types";
import { enforceRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const checks = await getRecentChecks(10);
    return Response.json({ checks: checks.map(toPublicFactCheck) });
  } catch (error) {
    console.error("Could not load recent checks", error);
    return Response.json(
      { error: "Could not load recent checks." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const limited = await enforceRateLimit(request, "text");
  if (limited) return limited;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a valid JSON body." }, { status: 400 });
  }

  const rawClaim =
    body && typeof body === "object" && "claim" in body
      ? (body as { claim?: unknown }).claim
      : null;

  if (typeof rawClaim !== "string") {
    return Response.json(
      { error: "The claim field must be a string." },
      { status: 400 },
    );
  }

  const claim = rawClaim.replace(/\s+/g, " ").trim();

  if (claim.length < 10) {
    return Response.json(
      { error: "Enter a complete claim of at least 10 characters." },
      { status: 400 },
    );
  }

  if (claim.length > 1000) {
    return Response.json(
      { error: "Keep the claim under 1,000 characters." },
      { status: 400 },
    );
  }

  try {
    const result = await createFactCheck(claim);
    return Response.json(
      {
        check: toPublicFactCheck(result.check),
        deduplicated: result.deduplicated,
      },
      { status: result.deduplicated ? 200 : 201 },
    );
  } catch (error) {
    console.error("Could not create fact check", error);
    return Response.json(
      { error: "The claim could not be checked. Please try again." },
      { status: 500 },
    );
  }
}