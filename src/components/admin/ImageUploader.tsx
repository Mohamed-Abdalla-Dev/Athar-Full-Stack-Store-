"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { upload } from "@vercel/blob/client";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface UploadedImageItem {
  url: string;
  // Stores the Vercel Blob pathname (or "seed/..." for local seeded images)
  r2Key: string;
  altAr?: string;
  altEn?: string;
  isPrimary: boolean;
}

interface ImageUploaderProps {
  value: UploadedImageItem[];
  onChange: (images: UploadedImageItem[]) => void;
  folder?: "products" | "categories";
  maxImages?: number;
  locale?: "ar" | "en";
}

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function ImageUploader({
  value,
  onChange,
  folder = "products",
  maxImages = 5,
  locale = "ar",
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);

  const isAr = locale === "ar";

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const remainingSlots = maxImages - value.length;
    if (files.length > remainingSlots) {
      toast.error(
        isAr
          ? `الحد الأقصى هو ${maxImages} صور لهذا المنتج`
          : `Maximum ${maxImages} images allowed`,
      );
      event.target.value = "";
      return;
    }

    setIsUploading(true);
    const newlyUploaded: UploadedImageItem[] = [];

    try {
      for (const file of files) {
        if (!ALLOWED_TYPES.has(file.type)) {
          toast.error(
            isAr
              ? `نوع الملف غير مدعوم (${file.name}). استخدم JPG/PNG/WebP/AVIF.`
              : `Unsupported file type (${file.name}). Use JPG/PNG/WebP/AVIF.`,
          );
          continue;
        }

        if (file.size > MAX_SIZE_BYTES) {
          toast.error(
            isAr
              ? `حجم الصورة أكبر من 5MB (${file.name})`
              : `File exceeds 5MB (${file.name})`,
          );
          continue;
        }

        const ext = MIME_TO_EXT[file.type] ?? "jpg";
        const safePathname = `${folder}/${Date.now()}.${ext}`;

        // Direct Browser -> Private Vercel Blob upload (served safely via /api/blob/[...pathname])
        const blob = await upload(safePathname, file, {
          access: "private",
          handleUploadUrl: "/api/admin/upload-url",
        });

        newlyUploaded.push({
          url: `/api/blob/${blob.pathname}`,
          // Store real private Blob URL in r2Key so del() can remove it later
          r2Key: blob.url,
          isPrimary: value.length === 0 && newlyUploaded.length === 0,
        });
      }

      if (newlyUploaded.length > 0) {
        onChange([...value, ...newlyUploaded]);
        toast.success(
          isAr
            ? "تم رفع الصور بنجاح إلى Vercel Blob"
            : "Images uploaded to Vercel Blob",
        );
      }
    } catch (error) {
      console.error(error);
      toast.error(
        isAr
          ? "فشل رفع الصورة. تأكد من وجود BLOB_READ_WRITE_TOKEN في .env.local."
          : "Upload failed. Check BLOB_READ_WRITE_TOKEN in .env.local.",
      );
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };

  const handleRemove = async (img: UploadedImageItem) => {
    setDeletingUrl(img.url);
    try {
      // Delete real Vercel Blob using the stored private blob URL in r2Key
      const blobUrl = img.r2Key.startsWith("https://")
        ? img.r2Key
        : img.url.startsWith("https://")
          ? img.url
          : null;

      if (blobUrl && !img.r2Key.startsWith("seed/")) {
        const res = await fetch("/api/admin/upload-url", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: blobUrl }),
        });

        if (!res.ok) {
          throw new Error("Failed to delete image from Vercel Blob");
        }
      }

      const next = value.filter((item) => item.url !== img.url);
      if (next.length > 0 && !next.some((item) => item.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      onChange(next);
    } catch (error) {
      console.error(error);
      toast.error(
        isAr ? "تعذّر حذف الصورة من السحابة" : "Could not delete image",
      );
    } finally {
      setDeletingUrl(null);
    }
  };

  const handleSetPrimary = (url: string) => {
    onChange(
      value.map((img) => ({
        ...img,
        isPrimary: img.url === url,
      })),
    );
  };

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple={maxImages > 1}
        onChange={handleFileSelect}
        className="hidden"
      />

      {value.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {value.map((img) => (
            <div
              key={img.url}
              className={`group relative overflow-hidden rounded-xl border bg-muted ${
                img.isPrimary
                  ? "border-gold ring-2 ring-gold/30"
                  : "border-border"
              }`}
            >
              <div className="relative aspect-square w-full">
                <Image
                  src={img.url}
                  alt={img.altEn || img.altAr || "Product image"}
                  fill
                  sizes="180px"
                  className="object-cover"
                />
              </div>

              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleSetPrimary(img.url)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium backdrop-blur-md transition ${
                    img.isPrimary
                      ? "bg-primary text-primary-foreground"
                      : "bg-white/90 text-foreground hover:bg-white"
                  }`}
                >
                  <Star className="h-3 w-3" />
                  <span>
                    {img.isPrimary
                      ? isAr
                        ? "رئيسية"
                        : "Primary"
                      : isAr
                        ? "تعيين"
                        : "Set"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={deletingUrl === img.url}
                  onClick={() => handleRemove(img)}
                  aria-label={isAr ? "حذف الصورة" : "Delete image"}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/90 text-destructive backdrop-blur-md transition hover:bg-destructive hover:text-white disabled:opacity-50"
                >
                  {deletingUrl === img.url ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {value.length < maxImages && (
        <Button
          type="button"
          variant="outline"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="h-24 w-full border-dashed bg-card hover:border-gold/60 hover:bg-accent/30"
        >
          {isUploading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-gold" />
              <span>
                {isAr
                  ? "جاري الرفع إلى Vercel Blob..."
                  : "Uploading to Vercel Blob..."}
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
              <ImagePlus className="h-5 w-5 text-gold" />
              <span className="text-sm font-medium text-foreground">
                {isAr ? "اختر صوراً للرفع" : "Select images to upload"}
              </span>
              <span className="text-xs">
                {isAr
                  ? `JPG, PNG, WebP, AVIF — حتى 5MB (${value.length}/${maxImages})`
                  : `JPG, PNG, WebP, AVIF — up to 5MB (${value.length}/${maxImages})`}
              </span>
            </div>
          )}
        </Button>
      )}
    </div>
  );
}
