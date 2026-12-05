export const verdicts = [
  "supported",
  "contradicted",
  "mixed",
  "not_enough_evidence",
  "unassessed",
] as const;

export type Verdict = (typeof verdicts)[number];

export type ReasoningStep = {
  text: string;
  sourceIndexes: number[];
};

export type EvidenceSource = {
  id: string;
  title: string;
  url: string;
  extract: string;
  position: number;
};

export type FactCheckResult = {
  id: string;
  claim: string;
  verdict: Verdict;
  summary: string;
  reasoning: ReasoningStep[];
  aiUsed: boolean;
  model: string | null;
  pipelineVersion: number;
  createdAt: string;
  sources: EvidenceSource[];
};

export type PublicFactCheck = Pick<
  FactCheckResult,
  "id" | "claim" | "verdict" | "summary" | "createdAt"
> & {
  sources: Array<Pick<EvidenceSource, "id" | "title" | "url" | "position">>;
};

export function toPublicFactCheck(check: FactCheckResult): PublicFactCheck {
  return {
    id: check.id,
    claim: check.claim,
    verdict: check.verdict,
    summary: check.summary,
    createdAt: check.createdAt,
    sources: check.sources.map((source) => ({
      id: source.id,
      title: source.title,
      url: source.url,
      position: source.position,
    })),
  };
}

export type Assessment = {
  verdict: Exclude<Verdict, "unassessed">;
  summary: string;
  reasoning: ReasoningStep[];
};