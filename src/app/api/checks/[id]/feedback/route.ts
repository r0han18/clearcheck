import { db } from "@/db";
import { feedback } from "@/db/schema";
import { getFactCheck } from "@/lib/fact-check/queries";
import { enforceRateLimit } from "@/lib/security/rate-limit";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const limited = await enforceRateLimit(request, "feedback");
  if (limited) return limited;

  const { id } = await context.params;
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a valid JSON body." }, { status: 400 });
  }

  const rating =
    body && typeof body === "object" && "rating" in body
      ? (body as { rating?: unknown }).rating
      : null;

  if (rating !== "helpful" && rating !== "not_helpful") {
    return Response.json(
      { error: "Rating must be helpful or not_helpful." },
      { status: 400 },
    );
  }

  const check = await getFactCheck(id);
  if (!check) {
    return Response.json({ error: "Fact check not found." }, { status: 404 });
  }

  await db.insert(feedback).values({
    checkId: id,
    rating,
  });

  return Response.json({ ok: true }, { status: 201 });
}