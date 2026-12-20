import crypto from "node:crypto";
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
 * Signs a short capability token bound to a specific receipt Blob URL.
 * Proves that the caller who requests replacing/deleting a receipt is the
 * exact browser that uploaded it — preventing attackers from deleting other orders' receipts.
 */
function getHmacSecret(): string {
  return (
    process.env.BETTER_AUTH_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    "athar-dev-fallback-secret"
  );
}

export function signBlobDeleteToken(blobUrl: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`delete-receipt:${blobUrl}`)
    .digest("hex");
}

export function verifyBlobDeleteToken(blobUrl: string, token: string): boolean {
  if (!blobUrl || !token) return false;
  const expected = signBlobDeleteToken(blobUrl);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(token, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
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
