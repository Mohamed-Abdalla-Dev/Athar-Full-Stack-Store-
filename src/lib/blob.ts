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
    return (
      parsed.hostname.endsWith(".public.blob.vercel-storage.com") ||
      parsed.hostname.endsWith(".private.blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

/**
 * Converts a Private Vercel Blob pathname (e.g. "products/123.jpg")
 * into our secure first-party streaming proxy URL ("/api/blob/products/123.jpg").
 */
export function toBlobProxyUrl(pathname: string): string {
  const clean = pathname.replace(/^\/+/, "");
  return `/api/blob/${clean}`;
}

/**
 * Deletes an uploaded image from Vercel Blob (supports both private & public Blob URLs).
 * Safely skips local seeded placeholders ("seed/..." or "/images/...").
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
