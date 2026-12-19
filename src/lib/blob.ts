import { del } from "@vercel/blob";

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export function isVercelBlobUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/**
 * Deletes an uploaded image from Vercel Blob.
 * Safely skips local seeded placeholders (e.g. "/images/products/..." or "seed/...").
 */
export async function deleteBlobImage(urlOrKey: string): Promise<void> {
  if (!urlOrKey || urlOrKey.startsWith("seed/") || urlOrKey.startsWith("/")) {
    return;
  }

  if (!isVercelBlobUrl(urlOrKey)) {
    return;
  }

  await del(urlOrKey);
}
