import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { ALLOWED_IMAGE_MIME_TYPES } from "@/lib/blob";

const MAX_RECEIPT_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

/**
 * POST /api/upload-receipt
 * Scoped customer upload handshake strictly for bank-transfer receipt screenshots.
 * Locked to `receipts/` prefix, image MIME types only, and max 3MB.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("receipts/")) {
          throw new Error("Invalid receipt upload path");
        }

        return {
          allowedContentTypes: [...ALLOWED_IMAGE_MIME_TYPES],
          maximumSizeInBytes: MAX_RECEIPT_SIZE_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // Attached to the order inside `placeOrderAction`
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message || "Receipt upload failed" },
      { status: 400 },
    );
  }
}
