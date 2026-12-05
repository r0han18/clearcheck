import { eq } from "drizzle-orm";
import { db } from "@/db";
import { evidenceSources, factChecks } from "@/db/schema";
import { assessClaim, unassessedSummary } from "./assess";
import { retrieveEvidence } from "./evidence";
import { hasWebSearch } from "./web-search";
import { normalizeClaim } from "./normalize";
import {
  getFactCheckByNormalizedClaim,
  serializeCheck,
} from "./queries";
import type { FactCheckResult } from "./types";

// Bump this when retrieval, prompts, or assessment logic changes so cached
// results are refreshed instead of being reused indefinitely.
export const ASSESSMENT_PIPELINE_VERSION = 3;

export function getCurrentPipelineVersion() {
  // A different retrieval capability should refresh previous assessments.
  return ASSESSMENT_PIPELINE_VERSION * 2 + (hasWebSearch() ? 1 : 0);
}

export type FactCheckWriteResult = {
  check: FactCheckResult;
  deduplicated: boolean;
};

export type FactCheckOrigin = {
  sourceHash?: string;
};

type RetrievedSources = Awaited<
  ReturnType<typeof retrieveEvidence>
>["sources"];

async function insertSources(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  checkId: string,
  sources: RetrievedSources,
) {
  if (sources.length === 0) return [];

  return tx
    .insert(evidenceSources)
    .values(
      sources.map((source) => ({
        checkId,
        title: source.title,
        url: source.url,
        extract: source.extract,
        position: source.position,
      })),
    )
    .returning();
}

export async function createFactCheck(
  claim: string,
  origin: FactCheckOrigin = {},
): Promise<FactCheckWriteResult> {
  const normalizedClaim = normalizeClaim(claim);
  const pipelineVersion = getCurrentPipelineVersion();
  const existing = await getFactCheckByNormalizedClaim(normalizedClaim);

  // Reuse a completed assessment from the current pipeline instead of
  // repeating retrieval and AI work.
  if (existing?.aiUsed && existing.pipelineVersion === pipelineVersion) {
    return { check: existing, deduplicated: true };
  }

  const evidence = await retrieveEvidence(claim);
  const assessableSources = evidence.sources.filter(
    (source) => source.extract.trim().length > 0,
  );
  const ai = await assessClaim(claim, assessableSources);

  // Refresh old or incomplete rows without creating duplicates. A stale row is
  // cleared when the new retrieval finds no assessment-worthy evidence, but a
  // transient AI-provider failure does not erase a previously good result.
  if (existing) {
    const assessment = ai.assessment;
    const isStale = existing.pipelineVersion !== pipelineVersion;
    const canRefreshWithoutAssessment = isStale && !ai.warning;

    if (!assessment && !canRefreshWithoutAssessment) {
      return { check: existing, deduplicated: true };
    }

    const refreshedValues = assessment
      ? {
          verdict: assessment.verdict,
          summary: assessment.summary,
          reasoning: assessment.reasoning,
          aiUsed: ai.aiUsed,
          model: ai.model,
          pipelineVersion,
          ...(origin.sourceHash ? { sourceHash: origin.sourceHash } : {}),
        }
      : {
          verdict: "unassessed" as const,
          summary: unassessedSummary(
            evidence.sources.length,
            evidence.warning,
            ai.warning,
          ),
          reasoning: [],
          aiUsed: false,
          model: ai.model,
          pipelineVersion,
          ...(origin.sourceHash ? { sourceHash: origin.sourceHash } : {}),
        };

    const refreshed = await db.transaction(async (tx) => {
      const [check] = await tx
        .update(factChecks)
        .set(refreshedValues)
        .where(eq(factChecks.id, existing.id))
        .returning();

      await tx
        .delete(evidenceSources)
        .where(eq(evidenceSources.checkId, existing.id));
      const sources = await insertSources(tx, check.id, evidence.sources);

      return serializeCheck(check, sources);
    });

    return { check: refreshed, deduplicated: true };
  }

  const verdict = ai.assessment?.verdict ?? "unassessed";
  const summary =
    ai.assessment?.summary ??
    unassessedSummary(
      evidence.sources.length,
      evidence.warning,
      ai.warning,
    );
  const reasoning = ai.assessment?.reasoning ?? [];

  const inserted = await db.transaction(async (tx) => {
    const [check] = await tx
      .insert(factChecks)
      .values({
        claim,
        normalizedClaim,
        verdict,
        summary,
        reasoning,
        aiUsed: ai.aiUsed,
        model: ai.model,
        pipelineVersion,
        sourceHash: origin.sourceHash ?? null,
      })
      .onConflictDoNothing({ target: factChecks.normalizedClaim })
      .returning();

    // Another request inserted the same normalized claim concurrently.
    if (!check) return null;

    const sources = await insertSources(tx, check.id, evidence.sources);
    return serializeCheck(check, sources);
  });

  if (inserted) {
    return { check: inserted, deduplicated: false };
  }

  const concurrent = await getFactCheckByNormalizedClaim(normalizedClaim);
  if (concurrent) {
    return { check: concurrent, deduplicated: true };
  }

  throw new Error("The claim could not be saved.");
}