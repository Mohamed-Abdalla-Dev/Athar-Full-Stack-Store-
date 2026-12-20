import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { AuthError, requireAdmin } from "@/lib/auth-guard";

/**
 * GET /api/blob/[...pathname]
 * Streams files stored in our Private Vercel Blob store safely:
 * - `products/*` & `categories/*`: public storefront images with 1-year immutable cache.
 * - `receipts/*`: strictly protected by `requireAdmin()` so customer bank receipts stay private!
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ pathname: string[] }> },
) {
  try {
    const { pathname: segments } = await context.params;
    const pathname = segments.join("/");

    if (!pathname || pathname.includes("..")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const isPublicCatalogAsset =
      pathname.startsWith("products/") || pathname.startsWith("categories/");
    const isPrivateReceipt = pathname.startsWith("receipts/");

    if (!isPublicCatalogAsset && !isPrivateReceipt) {
      return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
    }

    if (isPrivateReceipt) {
      await requireAdmin();
    }

    const result = await get(pathname, { access: "private" });

    if (!result || result.statusCode !== 200) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Cache-Control": isPrivateReceipt
          ? "private, no-store"
          : "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("[Blob Proxy GET]", error);
    return NextResponse.json(
      { error: "Failed to load blob asset" },
      { status: 500 },
    );
  }
}
