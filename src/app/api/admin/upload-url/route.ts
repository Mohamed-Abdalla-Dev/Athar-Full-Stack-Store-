import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { z } from "zod";
import { AuthError, requireAdmin } from "@/lib/auth-guard";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  deleteBlobImage,
  isVercelBlobUrl,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/blob";

const deleteBlobSchema = z.object({
  url: z
    .string()
    .url()
    .refine(isVercelBlobUrl, "URL must belong to Vercel Blob storage"),
});

/**
 * POST /api/admin/upload-url
 * Official Vercel Blob client-upload handshake:
 * 1. Browser requests a short-lived client upload token.
 * 2. `onBeforeGenerateToken` verifies `requireAdmin()` and locks MIME types, size (5MB), and folder prefix.
 * 3. Browser uploads the binary image DIRECTLY to Vercel Blob (bypassing the 4.5MB serverless body limit).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        // Security gate: only authenticated admins can mint upload tokens
        await requireAdmin();

        const allowedPrefixes = ["products/", "categories/"];
        const hasValidPrefix = allowedPrefixes.some((prefix) =>
          pathname.startsWith(prefix),
        );

        if (!hasValidPrefix) {
          throw new AuthError("Invalid upload folder path", 400);
        }

        return {
          allowedContentTypes: [...ALLOWED_IMAGE_MIME_TYPES],
          maximumSizeInBytes: MAX_IMAGE_SIZE_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // DB persistence happens atomically when the admin saves the product form
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { error: (error as Error).message || "Upload handshake failed" },
      { status: 400 },
    );
  }
}

/**
 * DELETE /api/admin/upload-url
 * Deletes an uploaded image from Vercel Blob when removed by an admin.
 */
export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    await requireAdmin();

    const body: unknown = await request.json();
    const parsed = deleteBlobSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid Blob URL" }, { status: 400 });
    }

    await deleteBlobImage(parsed.data.url);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("[Vercel Blob DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete image from Vercel Blob" },
      { status: 500 },
    );
  }
}
