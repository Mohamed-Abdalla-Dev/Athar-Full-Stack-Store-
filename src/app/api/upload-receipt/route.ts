import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  deleteBlobImage,
  isVercelBlobUrl,
  signBlobDeleteToken,
  toBlobProxyUrl,
  verifyBlobDeleteToken,
} from "@/lib/blob";

const MAX_RECEIPT_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const ALLOWED_SET = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);

/**
 * POST /api/upload-receipt
 * Uploads a customer's bank transfer receipt (<= 3MB) to Private Vercel Blob.
 * If the customer is replacing a previously uploaded receipt (sending `previousKey` +
 * a valid HMAC `previousDeleteToken`), the old receipt is deleted automatically so
 * ZERO orphan files remain in Vercel Blob!
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_SET.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image format" },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_RECEIPT_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Receipt image must be under 3MB" },
        { status: 400 },
      );
    }

    const ext = MIME_TO_EXT[file.type] ?? "jpg";
    const blob = await put(`receipts/${Date.now()}.${ext}`, file, {
      access: "private",
      contentType: file.type,
      addRandomSuffix: true,
    });

    // Clean up previous receipt automatically when replacing (only if HMAC token is valid!)
    const previousKey = String(formData.get("previousKey") ?? "");
    const previousDeleteToken = String(
      formData.get("previousDeleteToken") ?? "",
    );

    if (
      previousKey &&
      previousDeleteToken &&
      isVercelBlobUrl(previousKey) &&
      verifyBlobDeleteToken(previousKey, previousDeleteToken)
    ) {
      await deleteBlobImage(previousKey).catch((err) => {
        console.error("[Receipt replace cleanup failed]", err);
      });
    }

    return NextResponse.json(
      {
        url: toBlobProxyUrl(blob.pathname),
        key: blob.url,
        deleteToken: signBlobDeleteToken(blob.url),
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[Receipt POST]", error);
    return NextResponse.json(
      { error: "Failed to upload receipt" },
      { status: 500 },
    );
  }
}

const deleteReceiptSchema = z.object({
  key: z.string().url().refine(isVercelBlobUrl, "Invalid Blob URL"),
  deleteToken: z.string().min(10),
});

/**
 * DELETE /api/upload-receipt
 * Allows the customer to remove an uploaded receipt before placing the order,
 * verified via HMAC capability token so strangers cannot delete others' receipts.
 */
export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();
    const parsed = deleteReceiptSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    if (!verifyBlobDeleteToken(parsed.data.key, parsed.data.deleteToken)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    await deleteBlobImage(parsed.data.key);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    console.error("[Receipt DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete receipt" },
      { status: 500 },
    );
  }
}
