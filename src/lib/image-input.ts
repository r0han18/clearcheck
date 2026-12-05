export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const IMAGE_INPUT_ACCEPT =
  "image/jpeg,image/png,image/webp";

export function validateImageFile(
  file: Pick<File, "type" | "size">,
): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "Use a JPG, PNG, or WebP image.";
  }

  if (file.size === 0) {
    return "The selected image is empty.";
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return "Keep the image under 6 MB.";
  }

  return null;
}

export function imageFileFromClipboard(
  clipboardData: DataTransfer,
): File | null {
  const directFile = Array.from(clipboardData.files ?? []).find((file) =>
    file.type.startsWith("image/"),
  );

  if (directFile) return directFile;

  for (const item of Array.from(clipboardData.items ?? [])) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }

  return null;
}

export function extensionForImageType(mimeType: string) {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

export function base64ToBlob(base64: string, mimeType: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: mimeType });
}