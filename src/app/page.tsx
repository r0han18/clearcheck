import { FactCheckApp } from "@/components/fact-check-app";
import { QuickAccessHelp } from "@/components/quick-access-help";
import { SiteHeader } from "@/components/site-header";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f5f6f8] dark:bg-[#10151c]">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="mb-7">
          <h1 className="text-3xl font-semibold tracking-tight text-[#2d3643] dark:text-[#edf1f6] sm:text-4xl">
            Check a claim or post
          </h1>
          <p className="mt-2 text-base leading-7 text-[#667085] dark:text-[#a3adba]">
            Paste a statement or image, upload a screenshot, or share one from
            your phone to see what the evidence says.
          </p>
          <div className="mt-3">
            <QuickAccessHelp />
          </div>
        </div>
        <FactCheckApp />
        <p className="mt-5 text-xs leading-5 text-[#8a93a1] dark:text-[#8290a1]">
          ClearCheck evaluates factual claims written in text or images. It does
          not determine whether a photo itself was edited or AI-generated.
        </p>
      </main>
    </div>
  );
}