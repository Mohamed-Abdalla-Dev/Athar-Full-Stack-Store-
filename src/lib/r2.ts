import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// ============================================================================
// Upload Security Constraints
// ============================================================================

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

const MIME_TO_EXT: Record<AllowedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

// ============================================================================
// S3 Client configured for Cloudflare R2 (100% AWS S3 compatible!)
// ============================================================================

let cachedR2Client: S3Client | null = null;

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");

  if (
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !publicUrl
  ) {
    throw new Error(
      "Cloudflare R2 environment variables are missing. Check .env.local.",
    );
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

function getR2Client(): { client: S3Client; bucketName: string; publicUrl: string } {
  const config = getR2Config();

  if (!cachedR2Client) {
    cachedR2Client = new S3Client({
      region: "auto", // Cloudflare R2 requires "auto"
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  return {
    client: cachedR2Client,
    bucketName: config.bucketName,
    publicUrl: config.publicUrl,
  };
}

// ============================================================================
// Generate Safe Collision-Free Object Key
// ============================================================================

export function buildR2Key(
  folder: "products" | "categories",
  contentType: AllowedImageMimeType,
): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const ext = MIME_TO_EXT[contentType];

  // Never trust the user's raw filename (prevents path traversal & collisions)
  return `${folder}/${year}/${month}/${crypto.randomUUID()}.${ext}`;
}

// ============================================================================
// Create Short-Lived Presigned PUT URL (Browser -> R2 directly)
// ============================================================================

export async function createPresignedUploadUrl(params: {
  folder: "products" | "categories";
  contentType: AllowedImageMimeType;
  fileSize: number;
}): Promise<{
  uploadUrl: string;
  publicUrl: string;
  r2Key: string;
}> {
  const { client, bucketName, publicUrl } = getR2Client();
  const r2Key = buildR2Key(params.folder, params.contentType);

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: r2Key,
    ContentType: params.contentType,
    ContentLength: params.fileSize,
    // Immutable cache headers because every uploaded image has a unique UUID key
    CacheControl: "public, max-age=31536000, immutable",
  });

  // URL expires automatically after 120 seconds (2 minutes)
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 120 });

  return {
    uploadUrl,
    publicUrl: `${publicUrl}/${r2Key}`,
    r2Key,
  };
}

// ============================================================================
// Delete Object from R2 (Clean up when admin deletes an image/product)
// ============================================================================

export async function deleteR2Object(r2Key: string): Promise<void> {
  // Skip seeded local placeholder keys that do not live in R2
  if (!r2Key || r2Key.startsWith("seed/")) {
    return;
  }

  const { client, bucketName } = getR2Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucketName,
      Key: r2Key,
    }),
  );
}
