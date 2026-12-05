import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FactCheckResultCard } from "@/components/fact-check-result";
import { SiteHeader } from "@/components/site-header";
import { getFactCheck } from "@/lib/fact-check/queries";

export const metadata: Metadata = {
  title: "Fact check result · ClearCheck",
  description: "A fact-check result with links to its sources.",
};

type CheckPageProps = {
  params: Promise<{ id: string }>;
};

export default async function CheckPage({ params }: CheckPageProps) {
  const { id } = await params;
  const check = await getFactCheck(id);

  if (!check) notFound();

  return (
    <div className="min-h-screen bg-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          href="/"
          className="text-sm font-medium text-slate-600 hover:text-indigo-700"
        >
          ← Check another fact
        </Link>
        <div className="mb-5 mt-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Fact check result
          </h1>
        </div>
        <FactCheckResultCard check={check} />
      </main>
    </div>
  );
}