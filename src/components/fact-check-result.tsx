import type { PublicFactCheck, Verdict } from "@/lib/fact-check/types";

const verdictStyles: Record<
  Verdict,
  { label: string; className: string; icon: "check" | "cross" | "question" }
> = {
  supported: {
    label: "Correct",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300",
    icon: "check",
  },
  contradicted: {
    label: "Not correct",
    className:
      "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300",
    icon: "cross",
  },
  mixed: {
    label: "Not enough evidence",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200",
    icon: "question",
  },
  not_enough_evidence: {
    label: "Not enough evidence",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200",
    icon: "question",
  },
  unassessed: {
    label: "Unable to verify",
    className:
      "border-[#dfe4ea] bg-[#f4f6f8] text-[#596575] dark:border-[#3a4657] dark:bg-[#202936] dark:text-[#b3bdc9]",
    icon: "question",
  },
};

function ResultIcon({ icon }: { icon: "check" | "cross" | "question" }) {
  if (icon === "check") {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
        <path
          d="m5 10 3.2 3.2L15 6.8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (icon === "cross") {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
        <path
          d="m6 6 8 8m0-8-8 8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M7.8 7.5a2.3 2.3 0 0 1 4.4 1c0 1.7-2.2 2-2.2 3.5M10 15h.01"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FactCheckResultCard({ check }: { check: PublicFactCheck }) {
  const verdict = verdictStyles[check.verdict];
  const sources = check.sources.slice(0, 3);
  const showOverview =
    check.verdict !== "unassessed" && check.summary.trim().length > 0;

  return (
    <article className="overflow-hidden rounded-2xl border border-[#e2e6ec] bg-white shadow-sm dark:border-[#2a3442] dark:bg-[#171e27]">
      <div className="border-b border-[#edf0f4] p-5 dark:border-[#253041] sm:p-6">
        <p className="text-sm font-medium text-[#8a93a1] dark:text-[#8290a1]">Result</p>
        <div
          className={`mt-2 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-lg font-semibold ${verdict.className}`}
        >
          <ResultIcon icon={verdict.icon} />
          {verdict.label}
        </div>
      </div>

      {showOverview && (
        <div className="border-b border-[#edf0f4] p-5 dark:border-[#253041] sm:p-6">
          <h2 className="text-sm font-semibold text-[#374151] dark:text-[#e4e8ee]">Overview</h2>
          <p className="mt-2 text-[15px] leading-7 text-[#596575] dark:text-[#b3bdc9]">
            {check.summary}
          </p>
        </div>
      )}

      <div className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-[#374151] dark:text-[#e4e8ee]">Sources</h2>
        {sources.length > 0 ? (
          <ol className="mt-3 space-y-2">
            {sources.map((source, index) => (
              <li key={source.id}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-[#e2e6ec] px-4 py-3 transition hover:border-[#c7d2fe] hover:bg-[#f4f6fb] dark:border-[#2f3b4b] dark:hover:border-[#4f46a5] dark:hover:bg-[#20293a]"
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#eef1f5] text-xs font-semibold text-[#667085] dark:bg-[#253041] dark:text-[#b3bdc9]">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#374151] group-hover:text-[#4f46a5] dark:text-[#dbe1ea] dark:group-hover:text-[#c7d2fe]">
                    {source.title}
                  </span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-[#98a2b3] group-hover:text-[#4f46a5] dark:text-[#6f7c8e] dark:group-hover:text-[#c7d2fe]"
                  >
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-[#8a93a1] dark:text-[#8290a1]">No sources were found.</p>
        )}
      </div>
    </article>
  );
}