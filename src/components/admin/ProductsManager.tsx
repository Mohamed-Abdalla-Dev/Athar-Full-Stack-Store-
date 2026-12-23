"use client";

import { useActionState, useState, useTransition } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import { Edit, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { getAdminCategories, getAdminProducts } from "@/data/admin";
import { deleteProductAction, upsertProductAction } from "@/actions/admin";
import { formatPrice } from "@/lib/format";
import {
  ImageUploader,
  type UploadedImageItem,
} from "@/components/admin/ImageUploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type AdminProduct = Awaited<ReturnType<typeof getAdminProducts>>[number];
type AdminCategory = Awaited<ReturnType<typeof getAdminCategories>>[number];

interface VariantDraft {
  id?: number;
  sku: string;
  labelAr: string;
  labelEn: string;
  volumeMl: string;
  priceDollars: string;
  compareAtDollars: string;
  stock: string;
  isDefault: boolean;
}

interface ProductFormState {
  id?: number;
  categoryId: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  notesTopAr: string;
  notesTopEn: string;
  notesHeartAr: string;
  notesHeartEn: string;
  notesBaseAr: string;
  notesBaseEn: string;
  isFeatured: boolean;
  isActive: boolean;
  images: UploadedImageItem[];
  variants: VariantDraft[];
}

function createEmptyForm(defaultCategoryId?: number): ProductFormState {
  return {
    categoryId: defaultCategoryId ? String(defaultCategoryId) : "",
    slug: "",
    nameAr: "",
    nameEn: "",
    subtitleAr: "",
    subtitleEn: "",
    descriptionAr: "",
    descriptionEn: "",
    notesTopAr: "",
    notesTopEn: "",
    notesHeartAr: "",
    notesHeartEn: "",
    notesBaseAr: "",
    notesBaseEn: "",
    isFeatured: false,
    isActive: true,
    images: [],
    variants: [
      {
        sku: "",
        labelAr: "100 مل",
        labelEn: "100ml",
        volumeMl: "100",
        priceDollars: "145",
        compareAtDollars: "",
        stock: "10",
        isDefault: true,
      },
    ],
  };
}

function splitNotes(raw: string): string[] {
  return raw
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ProductsManager({
  initialProducts,
  categories,
}: {
  initialProducts: AdminProduct[];
  categories: AdminCategory[];
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(() =>
    createEmptyForm(categories[0]?.id),
  );

  const openCreate = () => {
    setForm(createEmptyForm(categories[0]?.id));
    setIsEditorOpen(true);
  };

  const openEdit = (product: AdminProduct) => {
    setForm({
      id: product.id,
      categoryId: product.categoryId ? String(product.categoryId) : "",
      slug: product.slug,
      nameAr: product.nameAr,
      nameEn: product.nameEn,
      subtitleAr: product.subtitleAr ?? "",
      subtitleEn: product.subtitleEn ?? "",
      descriptionAr: product.descriptionAr,
      descriptionEn: product.descriptionEn,
      notesTopAr: product.fragranceNotes?.top.ar.join("، ") ?? "",
      notesTopEn: product.fragranceNotes?.top.en.join(", ") ?? "",
      notesHeartAr: product.fragranceNotes?.heart.ar.join("، ") ?? "",
      notesHeartEn: product.fragranceNotes?.heart.en.join(", ") ?? "",
      notesBaseAr: product.fragranceNotes?.base.ar.join("، ") ?? "",
      notesBaseEn: product.fragranceNotes?.base.en.join(", ") ?? "",
      isFeatured: product.isFeatured,
      isActive: product.isActive,
      images: product.images.map((img) => ({
        url: img.url,
        r2Key: img.r2Key,
        altAr: img.altAr ?? undefined,
        altEn: img.altEn ?? undefined,
        isPrimary: img.isPrimary,
      })),
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        labelAr: v.labelAr,
        labelEn: v.labelEn,
        volumeMl: v.volumeMl ? String(v.volumeMl) : "",
        priceDollars: String(v.priceCents / 100),
        compareAtDollars: v.compareAtPriceCents
          ? String(v.compareAtPriceCents / 100)
          : "",
        stock: String(v.stock),
        isDefault: v.isDefault,
      })),
    });
    setIsEditorOpen(true);
  };

  const addVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          sku: "",
          labelAr: "50 مل",
          labelEn: "50ml",
          volumeMl: "50",
          priceDollars: "95",
          compareAtDollars: "",
          stock: "10",
          isDefault: false,
        },
      ],
    }));
  };

  const removeVariantRow = (idx: number) => {
    setForm((prev) => {
      if (prev.variants.length <= 1) return prev;
      const next = prev.variants.filter((_, i) => i !== idx);
      if (!next.some((v) => v.isDefault)) {
        next[0] = { ...next[0], isDefault: true };
      }
      return { ...prev, variants: next };
    });
  };

  const updateVariant = (idx: number, patch: Partial<VariantDraft>) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) =>
        i === idx ? { ...v, ...patch } : v,
      ),
    }));
  };

  const [, saveFormAction, isSaving] = useActionState(async () => {
    if (form.images.length === 0) {
      toast.error(
        isAr
          ? "يرجى رفع صورة واحدة على الأقل للعطر"
          : "Please upload at least one image",
      );
      return { ok: false };
    }

    const hasNotes =
      form.notesTopAr ||
      form.notesTopEn ||
      form.notesHeartAr ||
      form.notesHeartEn ||
      form.notesBaseAr ||
      form.notesBaseEn;

    const res = await upsertProductAction({
      id: form.id,
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      slug: form.slug.trim().toLowerCase(),
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      subtitleAr: form.subtitleAr || null,
      subtitleEn: form.subtitleEn || null,
      descriptionAr: form.descriptionAr,
      descriptionEn: form.descriptionEn,
      fragranceNotes: hasNotes
        ? {
            top: {
              ar: splitNotes(form.notesTopAr),
              en: splitNotes(form.notesTopEn),
            },
            heart: {
              ar: splitNotes(form.notesHeartAr),
              en: splitNotes(form.notesHeartEn),
            },
            base: {
              ar: splitNotes(form.notesBaseAr),
              en: splitNotes(form.notesBaseEn),
            },
          }
        : null,
      isFeatured: form.isFeatured,
      isActive: form.isActive,
      images: form.images,
      variants: form.variants.map((v) => ({
        id: v.id,
        sku: v.sku.trim().toUpperCase(),
        labelAr: v.labelAr,
        labelEn: v.labelEn,
        volumeMl: v.volumeMl ? Number(v.volumeMl) : null,
        priceCents: Math.round(Number(v.priceDollars) * 100),
        compareAtPriceCents: v.compareAtDollars
          ? Math.round(Number(v.compareAtDollars) * 100)
          : null,
        stock: Number(v.stock),
        isDefault: v.isDefault,
        isActive: true,
      })),
    });

    if (!res.ok) {
      toast.error(res.error ?? "Failed to save product");
      return { ok: false };
    }

    toast.success(
      isAr
        ? "تم حفظ العطر وتحديث المتجر فوراً"
        : "Product saved & storefront updated",
    );
    setIsEditorOpen(false);
    return { ok: true };
  }, null);

  const handleDelete = (product: AdminProduct) => {
    const confirmed = window.confirm(
      isAr
        ? `هل أنت متأكد من حذف «${product.nameAr}»؟ سيتم حذف صوره السحابية أيضاً.`
        : `Delete "${product.nameEn}"? Its cloud images will also be removed.`,
    );
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteProductAction(product.id);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to delete product");
        return;
      }
      toast.success(isAr ? "تم حذف العطر بنجاح" : "Product deleted");
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isAr ? "العطور والخيارات" : "Products & Variants"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "أضف عطوراً جديدة، ارفع صورها إلى Vercel Blob، وأدر المخزون لكل حجم"
              : "Manage fragrances, Vercel Blob photos, and per-variant stock"}
          </p>
        </div>

        <Button onClick={openCreate} className="rounded-xl">
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إضافة عطر جديد" : "Add Product"}</span>
        </Button>
      </div>

      {/* Product Editor Drawer/Panel */}
      {isEditorOpen && (
        <Card className="rounded-2xl border-gold/40 bg-white shadow-md">
          <CardContent className="p-6">
            <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
              <h2 className="text-lg font-semibold text-foreground">
                {form.id
                  ? isAr
                    ? "تعديل العطر"
                    : "Edit Fragrance"
                  : isAr
                    ? "إضافة عطر جديد"
                    : "Create New Fragrance"}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsEditorOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form action={saveFormAction} className="space-y-6">
              {/* Basic Info */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{isAr ? "الاسم بالعربية" : "Arabic Name"}</Label>
                  <Input
                    required
                    value={form.nameAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, nameAr: e.target.value }))
                    }
                    placeholder="العود الملكي"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "الاسم بالإنجليزية" : "English Name"}</Label>
                  <Input
                    required
                    dir="ltr"
                    value={form.nameEn}
                    onChange={(e) => {
                      const nameEn = e.target.value;
                      setForm((p) => ({
                        ...p,
                        nameEn,
                        slug: p.id
                          ? p.slug
                          : nameEn
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/(^-|-$)/g, ""),
                      }));
                    }}
                    placeholder="Royal Oud Extrait"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Slug (URL)</Label>
                  <Input
                    required
                    dir="ltr"
                    value={form.slug}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, slug: e.target.value }))
                    }
                    placeholder="royal-oud-extrait"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{isAr ? "الفئة" : "Category"}</Label>
                  <select
                    value={form.categoryId}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, categoryId: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-ring"
                  >
                    <option value="">
                      {isAr ? "بدون فئة" : "Uncategorized"}
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {isAr ? cat.nameAr : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>
                    {isAr ? "وصف مختصر (عربي)" : "Subtitle (Arabic)"}
                  </Label>
                  <Input
                    value={form.subtitleAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, subtitleAr: e.target.value }))
                    }
                    placeholder="إصدار خاص • تركيز إكستريت"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>
                    {isAr ? "وصف مختصر (إنجليزي)" : "Subtitle (English)"}
                  </Label>
                  <Input
                    dir="ltr"
                    value={form.subtitleEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, subtitleEn: e.target.value }))
                    }
                    placeholder="Collection Privée • Extrait"
                  />
                </div>
              </div>

              {/* Descriptions */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>
                    {isAr ? "الوصف الكامل (عربي)" : "Description (Arabic)"}
                  </Label>
                  <textarea
                    required
                    rows={3}
                    value={form.descriptionAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, descriptionAr: e.target.value }))
                    }
                    className="w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus:border-ring"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    {isAr ? "الوصف الكامل (إنجليزي)" : "Description (English)"}
                  </Label>
                  <textarea
                    required
                    dir="ltr"
                    rows={3}
                    value={form.descriptionEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, descriptionEn: e.target.value }))
                    }
                    className="w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus:border-ring"
                  />
                </div>
              </div>

              {/* Fragrance Pyramid Notes */}
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {isAr
                    ? "النوتات العطرية (افصل بينها بفاصلة)"
                    : "Fragrance Pyramid Notes (comma-separated)"}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Input
                    placeholder={
                      isAr ? "القمة (عربي): زعفران، برغموت" : "Top (AR)"
                    }
                    value={form.notesTopAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notesTopAr: e.target.value }))
                    }
                  />
                  <Input
                    placeholder={
                      isAr ? "القلب (عربي): عود كمبودي، ورد" : "Heart (AR)"
                    }
                    value={form.notesHeartAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notesHeartAr: e.target.value }))
                    }
                  />
                  <Input
                    placeholder={
                      isAr ? "القاعدة (عربي): عنبر، صندل" : "Base (AR)"
                    }
                    value={form.notesBaseAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notesBaseAr: e.target.value }))
                    }
                  />
                  <Input
                    dir="ltr"
                    placeholder="Top (EN): Saffron, Bergamot"
                    value={form.notesTopEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notesTopEn: e.target.value }))
                    }
                  />
                  <Input
                    dir="ltr"
                    placeholder="Heart (EN): Cambodian Oud, Rose"
                    value={form.notesHeartEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notesHeartEn: e.target.value }))
                    }
                  />
                  <Input
                    dir="ltr"
                    placeholder="Base (EN): Warm Amber, Sandalwood"
                    value={form.notesBaseEn}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notesBaseEn: e.target.value }))
                    }
                  />
                </div>
              </div>

              {/* Vercel Blob Image Uploader */}
              <div className="space-y-2">
                <Label>
                  {isAr
                    ? "صور المنتج (Vercel Blob)"
                    : "Product Images (Vercel Blob)"}
                </Label>
                <ImageUploader
                  value={form.images}
                  onChange={(images) => setForm((p) => ({ ...p, images }))}
                  folder="products"
                  locale={locale}
                />
              </div>

              {/* Dynamic Variants Builder */}
              <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">
                    {isAr
                      ? "خيارات الحجم والسعر والمخزون (Variants)"
                      : "Size, Price & Stock Variants"}
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addVariantRow}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isAr ? "إضافة خيار" : "Add Variant"}</span>
                  </Button>
                </div>

                <div className="space-y-3">
                  {form.variants.map((v, idx) => (
                    <div
                      key={v.id ?? `new-${idx}`}
                      className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-12"
                    >
                      <div className="space-y-1 lg:col-span-2">
                        <Label className="text-[11px] text-muted-foreground">
                          {isAr ? "الرمز (SKU)" : "SKU"}
                        </Label>
                        <Input
                          required
                          dir="ltr"
                          placeholder="ATH-01"
                          value={v.sku}
                          onChange={(e) =>
                            updateVariant(idx, { sku: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-3">
                        <Label className="text-[11px] text-muted-foreground">
                          {isAr ? "اسم الخيار (عربي)" : "Variant Label (AR)"}
                        </Label>
                        <Input
                          required
                          placeholder={
                            isAr ? "مثال: 100 مل أو صندوق VIP" : "Label AR"
                          }
                          value={v.labelAr}
                          onChange={(e) =>
                            updateVariant(idx, { labelAr: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-3">
                        <Label className="text-[11px] text-muted-foreground">
                          {isAr ? "اسم الخيار (إنجليزي)" : "Variant Label (EN)"}
                        </Label>
                        <Input
                          required
                          dir="ltr"
                          placeholder="e.g. 100ml or VIP Box"
                          value={v.labelEn}
                          onChange={(e) =>
                            updateVariant(idx, { labelEn: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-1">
                        <Label className="text-[11px] text-muted-foreground">
                          {isAr ? "السعر ($)" : "Price ($)"}
                        </Label>
                        <Input
                          required
                          type="number"
                          step="0.01"
                          min="1"
                          dir="ltr"
                          placeholder="145"
                          value={v.priceDollars}
                          onChange={(e) =>
                            updateVariant(idx, { priceDollars: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-1">
                        <Label className="text-[11px] text-muted-foreground">
                          {isAr ? "المخزون" : "Stock"}
                        </Label>
                        <Input
                          required
                          type="number"
                          min="0"
                          dir="ltr"
                          placeholder="10"
                          value={v.stock}
                          onChange={(e) =>
                            updateVariant(idx, { stock: e.target.value })
                          }
                        />
                      </div>

                      <div className="flex items-end justify-between gap-2 pb-1.5 lg:col-span-2">
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                          <input
                            type="radio"
                            name="defaultVariant"
                            checked={v.isDefault}
                            onChange={() =>
                              setForm((prev) => ({
                                ...prev,
                                variants: prev.variants.map((item, i) => ({
                                  ...item,
                                  isDefault: i === idx,
                                })),
                              }))
                            }
                          />
                          <span>{isAr ? "افتراضي" : "Default"}</span>
                        </label>
                        {form.variants.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => removeVariantRow(idx)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flags + Actions */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-6">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isFeatured: e.target.checked }))
                      }
                    />
                    <span>
                      {isAr ? "عرض في الرئيسية (مميز)" : "Featured on Homepage"}
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isActive: e.target.checked }))
                      }
                    />
                    <span>
                      {isAr ? "نشط ومتاح للبيع" : "Active in Storefront"}
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditorOpen(false)}
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl"
                  >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{isAr ? "حفظ العطر" : "Save Product"}</span>
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Products Table */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isAr ? "العطر" : "Fragrance"}</TableHead>
                  <TableHead>{isAr ? "الفئة" : "Category"}</TableHead>
                  <TableHead>
                    {isAr ? "السعر (من)" : "Starting Price"}
                  </TableHead>
                  <TableHead>{isAr ? "المخزون" : "Stock"}</TableHead>
                  <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                  <TableHead className="text-end">
                    {isAr ? "إجراءات" : "Actions"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialProducts.map((product) => {
                  const thumb = product.images[0]?.url;
                  const lowestPrice = product.variants[0]?.priceCents ?? 0;
                  const totalStock = product.variants.reduce(
                    (sum, v) => sum + v.stock,
                    0,
                  );

                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                            {thumb && (
                              <Image
                                src={thumb}
                                alt={product.nameEn}
                                fill
                                sizes="48px"
                                className="object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-foreground">
                              {isAr ? product.nameAr : product.nameEn}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {product.variants.length}{" "}
                              {isAr ? "خيارات" : "variants"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {product.category
                          ? isAr
                            ? product.category.nameAr
                            : product.category.nameEn
                          : "—"}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {formatPrice(lowestPrice, locale)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            totalStock <= 5
                              ? "border-amber-300 bg-amber-50 text-amber-800"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800"
                          }
                        >
                          {totalStock}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={product.isActive ? "default" : "secondary"}
                          >
                            {product.isActive
                              ? isAr
                                ? "نشط"
                                : "Active"
                              : isAr
                                ? "مؤرشف"
                                : "Draft"}
                          </Badge>
                          {product.isFeatured && (
                            <Badge
                              variant="outline"
                              className="border-gold/40 bg-accent text-accent-foreground"
                            >
                              <Sparkles className="h-3 w-3" />
                              {isAr ? "مميز" : "Featured"}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEdit(product)}
                            aria-label="Edit"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => handleDelete(product)}
                            aria-label="Delete"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
