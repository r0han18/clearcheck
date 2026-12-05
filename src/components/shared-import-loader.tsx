"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  base64ToBlob,
  extensionForImageType,
} from "@/lib/image-input";

type SharedImportLoaderProps = {
  onImage: (file: File) => void;
  onText: (text: string) => void;
  onError: (message: string) => void;
};

type SharedImportResponse = {
  kind?: "image" | "text";
  mimeType?: string | null;
  data?: string | null;
  text?: string | null;
  error?: string;
};

export function SharedImportLoader({
  onImage,
  onText,
  onError,
}: SharedImportLoaderProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const loadedShareRef = useRef<string | null>(null);
  const handledErrorRef = useRef<string | null>(null);

  const shareId = searchParams.get("share");
  const shareError = searchParams.get("shareError");

  useEffect(() => {
    if (shareError) {
      if (handledErrorRef.current !== shareError) {
        handledErrorRef.current = shareError;
        onError(shareError);
      }
      router.replace("/", { scroll: false });
      return;
    }

    if (!shareId || loadedShareRef.current === shareId) return;
    loadedShareRef.current = shareId;

    let active = true;

    async function loadSharedImport() {
      try {
        const response = await fetch(`/api/shared-imports/${shareId}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as
          | SharedImportResponse
          | null;

        if (!response.ok || !data) {
          throw new Error(
            data?.error || "The shared content could not be loaded.",
          );
        }

        if (!active) return;

        if (data.kind === "image" && data.data && data.mimeType) {
          const blob = base64ToBlob(data.data, data.mimeType);
          const extension = extensionForImageType(data.mimeType);
          onImage(
            new File([blob], `shared-image.${extension}`, {
              type: data.mimeType,
            }),
          );
        } else if (data.kind === "text" && data.text) {
          onText(data.text);
        } else {
          onError("The shared content did not contain an image or text.");
        }
      } catch (error) {
        if (active) {
          onError(
            error instanceof Error
              ? error.message
              : "The shared content could not be loaded.",
          );
        }
      } finally {
        if (active) {
          router.replace("/", { scroll: false });
        }
      }
    }

    void loadSharedImport();

    return () => {
      active = false;
    };
  }, [onError, onImage, onText, router, shareError, shareId]);

  return null;
}

// Shared imports are loaded by the component above.