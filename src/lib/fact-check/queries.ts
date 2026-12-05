import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { evidenceSources, factChecks } from "@/db/schema";
import type { FactCheckResult } from "./types";

type FactCheckRow = typeof factChecks.$inferSelect;
type EvidenceSourceRow = typeof evidenceSources.$inferSelect;

function serializeCheck(
  check: FactCheckRow,
  sources: EvidenceSourceRow[],
): FactCheckResult {
  return {
    id: check.id,
    claim: check.claim,
    verdict: check.verdict,
    summary: check.summary,
    reasoning: check.reasoning,
    aiUsed: check.aiUsed,
    model: check.model,
    pipelineVersion: check.pipelineVersion,
    createdAt: check.createdAt.toISOString(),
    sources: sources
      .sort((a, b) => a.position - b.position)
      .map((source) => ({
        id: source.id,
        title: source.title,
        url: source.url,
        extract: source.extract,
        position: source.position,
      })),
  };
}

export async function getRecentChecks(limit = 8): Promise<FactCheckResult[]> {
  const checks = await db
    .select()
    .from(factChecks)
    .orderBy(desc(factChecks.createdAt))
    .limit(limit);

  if (checks.length === 0) return [];

  const sources = await db
    .select()
    .from(evidenceSources)
    .where(
      inArray(
        evidenceSources.checkId,
        checks.map((check) => check.id),
      ),
    );

  return checks.map((check) =>
    serializeCheck(
      check,
      sources.filter((source) => source.checkId === check.id),
    ),
  );
}

export async function getFactCheck(id: string): Promise<FactCheckResult | null> {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    );

  if (!isUuid) return null;

  const [check] = await db
    .select()
    .from(factChecks)
    .where(eq(factChecks.id, id))
    .limit(1);

  if (!check) return null;

  const sources = await db
    .select()
    .from(evidenceSources)
    .where(eq(evidenceSources.checkId, check.id));

  return serializeCheck(check, sources);
}

export async function getFactChecksBySourceHash(
  sourceHash: string,
): Promise<FactCheckResult[]> {
  const checks = await db
    .select()
    .from(factChecks)
    .where(eq(factChecks.sourceHash, sourceHash))
    .orderBy(factChecks.createdAt);

  if (checks.length === 0) return [];

  const sources = await db
    .select()
    .from(evidenceSources)
    .where(
      inArray(
        evidenceSources.checkId,
        checks.map((check) => check.id),
      ),
    );

  return checks.map((check) =>
    serializeCheck(
      check,
      sources.filter((source) => source.checkId === check.id),
    ),
  );
}

export async function getFactCheckByNormalizedClaim(
  normalizedClaim: string,
): Promise<FactCheckResult | null> {
  const [check] = await db
    .select()
    .from(factChecks)
    .where(eq(factChecks.normalizedClaim, normalizedClaim))
    .limit(1);

  if (!check) return null;

  const sources = await db
    .select()
    .from(evidenceSources)
    .where(eq(evidenceSources.checkId, check.id));

  return serializeCheck(check, sources);
}

export { serializeCheck };
export type { FactCheckRow, EvidenceSourceRow };