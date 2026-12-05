"use client";

import { Suspense, useCallback, useState } from "react";
import { ClaimChecker } from "@/components/claim-checker";
import { ImageChecker } from "@/components/image-checker";
import { SharedImportLoader } from "@/components/shared-import-loader";

type Mode = "text" | "image";

type ImageSession = {
  file: File;
  autoStart: boolean;
};

type TextSession = {
  claim: string;
  autoStart: boolean;
};

export function FactCheckApp() {
  const [mode, setMode] = useState<Mode>("text");
  const [imageSession, setImageSession] = useState<ImageSession | null>(null);
  const [imageKey, setImageKey] = useState(0);
  const [textSession, setTextSession] = useState<TextSession | null>(null);
  const [textKey, setTextKey] = useState(0);
  const [sharedError, setSharedError] = useState<string | null>(null);

  const openImage = useCallback((file: File) => {
    setImageSession({ file, autoStart: true });
    setImageKey((value) => value + 1);
    setSharedError(null);
    setMode("image");
  }, []);

  const openText = useCallback((text: string) => {
    setTextSession({ claim: text.slice(0, 1000), autoStart: true });
    setTextKey((value) => value + 1);
    setSharedError(null);
    setMode("text");
  }, []);

  const handleSharedError = useCallback((message: string) => {
    setSharedError(message);
  }, []);

  function selectMode(nextMode: Mode) {
    setMode(nextMode);

    if (nextMode === "image") {
      setImageSession((current) =>
        current ? { ...current, autoStart: false } : null,
      );
    } else {
      setTextSession((current) =>
        current ? { ...current, autoStart: false } : null,
      );
    }
  }

  return (
    <div>
      <Suspense fallback={null}>
        <SharedImportLoader
          onImage={openImage}
          onText={openText}
          onError={handleSharedError}
        />
      </Suspense>

      {sharedError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {sharedError}
        </div>
      )}

      <div
        role="tablist"
        aria-label="Choose what to check"
        className="grid grid-cols-2 rounded-xl bg-[#e9edf2] p-1 dark:bg-[#1c2530]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "text"}
          onClick={() => selectMode("text")}
          className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
            mode === "text"
              ? "bg-white text-[#2d3643] shadow-sm dark:bg-[#253041] dark:text-[#edf1f6]"
              : "text-[#667085] hover:text-[#2d3643] dark:text-[#a3adba] dark:hover:text-[#edf1f6]"
          }`}
        >
          Text
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "image"}
          onClick={() => selectMode("image")}
          className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
            mode === "image"
              ? "bg-white text-[#2d3643] shadow-sm dark:bg-[#253041] dark:text-[#edf1f6]"
              : "text-[#667085] hover:text-[#2d3643] dark:text-[#a3adba] dark:hover:text-[#edf1f6]"
          }`}
        >
          Image
        </button>
      </div>

      <div className="mt-4" role="tabpanel">
        {mode === "text" ? (
          <ClaimChecker
            key={textKey}
            initialClaim={textSession?.claim ?? ""}
            autoStart={textSession?.autoStart ?? false}
            onImagePaste={openImage}
          />
        ) : (
          <ImageChecker
            key={imageKey}
            initialFile={imageSession?.file ?? null}
            autoStart={imageSession?.autoStart ?? false}
          />
        )}
      </div>
    </div>
  );
}