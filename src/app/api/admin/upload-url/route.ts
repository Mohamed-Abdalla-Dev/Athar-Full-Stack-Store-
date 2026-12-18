import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAdmin } from "@/lib/auth-guard";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  createPresignedUploadUrl,
  deleteR2Object,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/r2";

const createUploadSchema = z.object({
  folder: z.enum(["products", "categories"]).default("products"),
  contentType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(MAX_IMAGE_SIZE_BYTES, "File exceeds 5MB limit"),
});

const deleteUploadSchema = z.object({
  r2Key: z
    .string()
    .min(1)
    .refine(
      (key) => key.startsWith("products/") || key.startsWith("categories/"),
      "Invalid R2 key prefix",
    ),
});

/**
 * POST /api/admin/upload-url
 * Validates admin auth + file metadata, returns a 2-minute signed R2 PUT URL.
 */
export async function POST(request: Request) {
  try {
    await requireAdmin();

    const body: unknown = await request.json();
    const parsed = createUploadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid upload parameters",
          details: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 },
      );
    }

    const result = await createPresignedUploadUrl(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("[R2 upload-url POST]", error);
    return NextResponse.json(
      { error: "Failed to create upload URL" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/admin/upload-url
 * Deletes an uploaded object from R2 when the admin removes it.
 */
export async function DELETE(request: Request) {
  try {
    await requireAdmin();

    const body: unknown = await request.json();
    const parsed = deleteUploadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid R2 key" }, { status: 400 });
    }

    await deleteR2Object(parsed.data.r2Key);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("[R2 upload-url DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete file from R2" },
      { status: 500 },
    );
  }
}
