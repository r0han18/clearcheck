import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sharedImports } from "@/db/schema";
import { enforceRateLimit } from "@/lib/security/rate-limit";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const limited = await enforceRateLimit(request, "share");
  if (limited) return limited;

  const { id } = await context.params;
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    );

  if (!isUuid) {
    return Response.json({ error: "Invalid shared item." }, { status: 400 });
  }

  const [shared] = await db
    .select()
    .from(sharedImports)
    .where(eq(sharedImports.id, id))
    .limit(1);

  if (!shared) {
    return Response.json(
      { error: "This shared item has expired or was not found." },
      { status: 404 },
    );
  }

  return Response.json(
    {
      kind: shared.kind,
      mimeType: shared.mimeType,
      data: shared.data,
      text: shared.text,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}