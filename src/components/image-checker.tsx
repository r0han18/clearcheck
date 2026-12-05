"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { FactCheckResultCard } from "@/components/fact-check-result";
import {
  IMAGE_INPUT_ACCEPT,
  imageFileFromClipboard,
  validateImageFile,
} from "@/lib/image-input";
import type { PublicFactCheck } from "@/lib/fact-check/types";

type ImageCheck = {
  check: PublicFactCheck;
  deduplicated: boolean;
};

type ImageResponse = {
  checks?: ImageCheck[];
  claims?: string[];
  extractedText?: string;
  description?: string;
  message?: string;
  error?: string;
};

type ImageCheckerProps = {
  initialFile?: File | null;
  autoStart?: boolean;
};

export function ImageChecker({
  initialFile = null,
  autoStart = false,
}: ImageCheckerProps) {
  const [file, setFile] = useState<File | null>(initialFile);
  const [checks, setChecks] = useState<ImageCheck[]>([]);
  const [extractedText, setExtractedText] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [canCaptureScreen, setCanCaptureScreen] = useState(false);
  const autoStartedRef = useRef(false);

  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    let mounted = true;

    void Promise.resolve().then(() => {
      if (!mounted) return;
      setCanCaptureScreen(
        typeof navigator !== "undefined" &&
          Boolean(navigator.mediaDevices?.getDisplayMedia),
      );
    });

    return () => {
      mounted = false;
    };
  }, []);

  const checkImage = useCallback(async (targetFile: File) => {
    setError(null);
    setMessage(null);
    setIsLoading(true);
    setChecks([]);
    setExtractedText("");
    setDescription("");
    setFile(targetFile);

    try {
      const formData = new FormData();
      formData.append("image", targetFile);

      const response = await fetch("/api/checks/image", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as
        | ImageResponse
        | null;

      if (!response.ok || !data) {
        throw new Error(
          data?.error || "The image could not be checked. Please try again.",
        );
      }

      setChecks(data.checks ?? []);
      setExtractedText(data.extractedText ?? "");
      setDescription(data.description ?? "");
      setMessage(data.message ?? null);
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
    if (!autoStart || !initialFile || autoStartedRef.current) return;
    autoStartedRef.current = true;
    void checkImage(initialFile);
  }, [autoStart, checkImage, initialFile]);

  function handleFileChange(nextFile: File | null) {
    setError(null);
    setMessage(null);
    setChecks([]);
    setExtractedText("");
    setDescription("");

    if (!nextFile) {
      setFile(null);
      return;
    }

    const validationError = validateImageFile(nextFile);
    if (validationError) {
      setFile(null);
      setError(validationError);
      return;
    }

    setFile(nextFile);
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const image = imageFileFromClipboard(event.clipboardData);
    if (!image) return;

    event.preventDefault();
    handleFileChange(image);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    void checkImage(file);
  }

  async function captureScreen() {
    setError(null);

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(
        "Screen capture is not available in this browser. Take a screenshot and share or upload it instead.",
      );
      return;
    }

    let stream: MediaStream | null = null;
    setIsCapturing(true);

    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );

      if (!video.videoWidth || !video.videoHeight) {
        throw new Error("The selected screen could not be captured.");
      }

      const scale = Math.min(
        1,
        1920 / video.videoWidth,
        1080 / video.videoHeight,
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

      const context = canvas.getContext("2d");
      if (!context) throw new Error("Screen capture is not available.");

      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (value) => {
            if (value) resolve(value);
            else reject(new Error("The screen image could not be created."));
          },
          "image/jpeg",
          0.9,
        );
      });

      const capturedFile = new File(
        [blob],
        `screen-capture-${Date.now()}.jpg`,
        { type: "image/jpeg" },
      );
      const validationError = validateImageFile(capturedFile);

      if (validationError) {
        setError(validationError);
        return;
      }

      await checkImage(capturedFile);
    } catch (captureError) {
      if (
        captureError instanceof DOMException &&
        (captureError.name === "NotAllowedError" ||
          captureError.name === "AbortError")
      ) {
        return;
      }

      setError(
        captureError instanceof Error
          ? captureError.message
          : "The screen could not be captured. Try uploading a screenshot instead.",
      );
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      setIsCapturing(false);
    }
  }

  return (
    <div onPaste={handlePaste}>
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#e2e6ec] bg-white p-5 shadow-sm dark:border-[#2a3442] dark:bg-[#171e27] sm:p-6"
      >
        <label
          htmlFor="image"
          className="text-sm font-semibold text-[#374151] dark:text-[#e4e8ee]"
        >
          Image to check
        </label>
        <p className="mt-1 text-sm leading-6 text-[#7a8494] dark:text-[#98a4b4]">
          Upload a screenshot, paste one here, or capture a desktop screen.
        </p>

        <input
          id="image"
          name="image"
          type="file"
          accept={IMAGE_INPUT_ACCEPT}
          onChange={(event) =>
            handleFileChange(event.target.files?.[0] ?? null)
          }
          className="mt-4 block w-full rounded-xl border border-[#dfe4ea] bg-[#f8f9fb] px-4 py-3 text-sm text-[#596575] file:mr-4 file:rounded-lg file:border-0 file:bg-[#3f4a5a] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-[#4f46a5] dark:border-[#334052] dark:bg-[#121923] dark:text-[#b3bdc9] dark:file:bg-[#4f46a5] dark:hover:file:bg-[#5b54b8]"
        />
        <p className="mt-2 text-xs text-[#98a2b3] dark:text-[#6f7c8e]">
          JPG, PNG, or WebP · up to 6 MB · paste an image anywhere in this panel
        </p>

        {canCaptureScreen && (
          <button
            type="button"
            onClick={() => void captureScreen()}
            disabled={isLoading || isCapturing}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#dfe4ea] bg-white px-4 py-2.5 text-sm font-semibold text-[#596575] transition hover:border-[#c7d2fe] hover:bg-[#f1f4fb] hover:text-[#4f46a5] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334052] dark:bg-[#1b2430] dark:text-[#b3bdc9] dark:hover:border-[#4f46a5] dark:hover:bg-[#252f42] dark:hover:text-[#c7d2fe]"
          >
            {isCapturing ? "Waiting for screen selection…" : "Capture screen"}
          </button>
        )}

        {previewUrl && (
          <div className="mt-4 overflow-hidden rounded-xl border border-[#dfe4ea] bg-[#f8f9fb] dark:border-[#334052] dark:bg-[#121923]">
            <Image
              src={previewUrl}
              alt="Selected image preview"
              width={960}
              height={540}
              unoptimized
              className="max-h-80 w-full object-contain"
            />
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={isLoading || isCapturing || !file}
            aria-busy={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3f4a5a] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4f46a5] focus:outline-none focus:ring-4 focus:ring-[#dfe5f5] disabled:cursor-not-allowed disabled:bg-[#c6cdd6] dark:bg-[#4f46a5] dark:hover:bg-[#5b54b8] dark:focus:ring-[#343c61] dark:disabled:bg-[#394353]"
          >
            {isLoading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {isLoading ? "Reading and checking…" : "Check image"}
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

      {message && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
          {message}
        </div>
      )}

      {(extractedText || description) && (
        <div className="mt-4 rounded-2xl border border-[#e2e6ec] bg-white p-5 dark:border-[#2a3442] dark:bg-[#171e27]">
          {description && (
            <p className="text-sm leading-6 text-[#667085] dark:text-[#a3adba]">{description}</p>
          )}
          {extractedText && (
            <details className={description ? "mt-3" : ""}>
              <summary className="cursor-pointer text-sm font-semibold text-[#374151] dark:text-[#e4e8ee]">
                View text found in the image
              </summary>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#667085] dark:text-[#a3adba]">
                {extractedText}
              </p>
            </details>
          )}
        </div>
      )}

      {checks.length > 0 && (
        <div className="mt-6 space-y-6">
          {checks.length > 1 && (
            <p className="text-sm text-[#667085] dark:text-[#a3adba]">
              Found {checks.length} checkable claims in this image.
            </p>
          )}
          {checks.map(({ check, deduplicated }) => (
            <div key={check.id}>
              {deduplicated && (
                <p className="mb-2 text-xs text-[#8a93a1] dark:text-[#8290a1]">
                  This claim was already saved, so the existing result is shown.
                </p>
              )}
              <FactCheckResultCard check={check} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}