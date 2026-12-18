"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface UploadedImageItem {
  url: string;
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

export function ImageUploader({
  value,
  onChange,
  folder = "products",
  maxImages = 5,
  locale = "ar",
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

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
        // 1. Client-side guard for instant feedback (Server validates again!)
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

        // 2. Request a short-lived Presigned PUT URL from our Next.js API
        const presignRes = await fetch("/api/admin/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            folder,
            contentType: file.type,
            fileSize: file.size,
          }),
        });

        if (!presignRes.ok) {
          const err = (await presignRes.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(err?.error ?? "Failed to request upload URL");
        }

        const { uploadUrl, publicUrl, r2Key } = (await presignRes.json()) as {
          uploadUrl: string;
          publicUrl: string;
          r2Key: string;
        };

        // 3. Upload the binary file DIRECTLY from the browser to Cloudflare R2
        const uploadRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": file.type,
          },
          body: file,
        });

        if (!uploadRes.ok) {
          throw new Error("Direct upload to Cloudflare R2 failed");
        }

        newlyUploaded.push({
          url: publicUrl,
          r2Key,
          isPrimary: value.length === 0 && newlyUploaded.length === 0,
        });
      }

      if (newlyUploaded.length > 0) {
        onChange([...value, ...newlyUploaded]);
        toast.success(
          isAr
            ? "تم رفع الصور بنجاح إلى Cloudflare R2"
            : "Images uploaded to R2",
        );
      }
    } catch (error) {
      console.error(error);
      toast.error(
        isAr
          ? "فشل رفع الصورة. تأكد من إعداد Cloudflare R2 وCORS."
          : "Upload failed. Verify Cloudflare R2 credentials and CORS.",
      );
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };

  const handleRemove = async (r2Key: string) => {
    setDeletingKey(r2Key);
    try {
      // Remove from Cloudflare R2 if it's a real R2 object
      if (!r2Key.startsWith("seed/")) {
        const res = await fetch("/api/admin/upload-url", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ r2Key }),
        });

        if (!res.ok) {
          throw new Error("Failed to delete object from R2");
        }
      }

      const next = value.filter((img) => img.r2Key !== r2Key);
      // Ensure at least one image stays marked as primary
      if (next.length > 0 && !next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      onChange(next);
    } catch (error) {
      console.error(error);
      toast.error(
        isAr ? "تعذّر حذف الصورة من السحابة" : "Could not delete image from R2",
      );
    } finally {
      setDeletingKey(null);
    }
  };

  const handleSetPrimary = (r2Key: string) => {
    onChange(
      value.map((img) => ({
        ...img,
        isPrimary: img.r2Key === r2Key,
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
              key={img.r2Key}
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
                  onClick={() => handleSetPrimary(img.r2Key)}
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
                  disabled={deletingKey === img.r2Key}
                  onClick={() => handleRemove(img.r2Key)}
                  aria-label={isAr ? "حذف الصورة" : "Delete image"}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/90 text-destructive backdrop-blur-md transition hover:bg-destructive hover:text-white disabled:opacity-50"
                >
                  {deletingKey === img.r2Key ? (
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
                  ? "جاري الرفع إلى Cloudflare R2..."
                  : "Uploading to R2..."}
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
