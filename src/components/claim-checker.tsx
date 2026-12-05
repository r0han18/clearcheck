"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { FactCheckResultCard } from "@/components/fact-check-result";
import {
  imageFileFromClipboard,
  validateImageFile,
} from "@/lib/image-input";
import type { PublicFactCheck } from "@/lib/fact-check/types";

type ClaimCheckerProps = {
  initialClaim?: string;
  autoStart?: boolean;
  onImagePaste?: (file: File) => void;
};

export function ClaimChecker({
  initialClaim = "",
  autoStart = false,
  onImagePaste,
}: ClaimCheckerProps) {
  const [claim, setClaim] = useState(initialClaim);
  const [result, setResult] = useState<PublicFactCheck | null>(null);
  const [deduplicated, setDeduplicated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoStartedRef = useRef(false);

  const checkClaim = useCallback(async (value: string) => {
    setError(null);
    setIsLoading(true);
    setResult(null);
    setDeduplicated(false);

    try {
      const response = await fetch("/api/checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claim: value }),
      });

      const data = (await response.json().catch(() => null)) as {
        check?: PublicFactCheck;
        deduplicated?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !data?.check) {
        throw new Error(
          data?.error || "We couldn't check that statement. Please try again.",
        );
      }

      setResult(data.check);
      setDeduplicated(data.deduplicated === true);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!autoStart || !initialClaim || autoStartedRef.current) return;
    autoStartedRef.current = true;
    void checkClaim(initialClaim);
  }, [autoStart, checkClaim, initialClaim]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void checkClaim(claim);
  }

  function handlePaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const image = imageFileFromClipboard(event.clipboardData);
    if (!image || !onImagePaste) return;

    const validationError = validateImageFile(image);
    if (validationError) {
      event.preventDefault();
      setError(validationError);
      return;
    }

    event.preventDefault();
    setError(null);
    onImagePaste(image);
  }

  return (
    <div>
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#e2e6ec] bg-white p-5 shadow-sm dark:border-[#2a3442] dark:bg-[#171e27] sm:p-6"
      >
        <label
          htmlFor="claim"
          className="text-sm font-semibold text-[#374151] dark:text-[#e4e8ee]"
        >
          Statement to check
        </label>
        <textarea
          id="claim"
          name="claim"
          value={claim}
          onChange={(event) => setClaim(event.target.value)}
          onPaste={handlePaste}
          required
          minLength={10}
          maxLength={1000}
          rows={4}
          placeholder="Enter a statement, or paste an image…"
          className="mt-3 w-full resize-y rounded-xl border border-[#dfe4ea] bg-[#f8f9fb] px-4 py-3 text-base leading-7 text-[#2d3643] outline-none transition placeholder:text-[#98a2b3] focus:border-[#818cf8] focus:bg-white focus:ring-4 focus:ring-[#e0e7ff] dark:border-[#334052] dark:bg-[#121923] dark:text-[#e4e8ee] dark:placeholder:text-[#6f7c8e] dark:focus:border-[#818cf8] dark:focus:bg-[#171e27] dark:focus:ring-[#2c3550]"
        />
        <div className="mt-2 flex items-center justify-between gap-4">
          <p className="text-xs leading-5 text-[#8a93a1] dark:text-[#8290a1]">
            Tip: copy an image and paste it here with Ctrl/Cmd + V.
          </p>
          <span className="shrink-0 text-xs text-[#98a2b3] dark:text-[#6f7c8e]">
            {claim.length}/1000
          </span>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={isLoading || claim.trim().length < 10}
            aria-busy={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3f4a5a] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4f46a5] focus:outline-none focus:ring-4 focus:ring-[#dfe5f5] disabled:cursor-not-allowed disabled:bg-[#c6cdd6] dark:bg-[#4f46a5] dark:hover:bg-[#5b54b8] dark:focus:ring-[#343c61] dark:disabled:bg-[#394353]"
          >
            {isLoading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {isLoading ? "Checking…" : "Check fact"}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6">
          {deduplicated && (
            <p className="mb-3 text-sm text-[#8a93a1] dark:text-[#8290a1]">
              This claim was already saved, so the existing result is shown.
            </p>
          )}
          <FactCheckResultCard check={result} />
        </div>
      )}
    </div>
  );
}