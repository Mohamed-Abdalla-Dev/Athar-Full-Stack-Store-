"use client";

import { useActionState, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { Edit, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { getAdminCategories } from "@/data/admin";
import { deleteCategoryAction, upsertCategoryAction } from "@/actions/admin";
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

type AdminCategory = Awaited<ReturnType<typeof getAdminCategories>>[number];

export function CategoriesManager({
  initialCategories,
}: {
  initialCategories: AdminCategory[];
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    id: undefined as number | undefined,
    slug: "",
    nameAr: "",
    nameEn: "",
    descriptionAr: "",
    descriptionEn: "",
    sortOrder: "0",
    isActive: true,
  });

  const openCreate = () => {
    setForm({
      id: undefined,
      slug: "",
      nameAr: "",
      nameEn: "",
      descriptionAr: "",
      descriptionEn: "",
      sortOrder: String(initialCategories.length),
      isActive: true,
    });
    setOpen(true);
  };

  const openEdit = (cat: AdminCategory) => {
    setForm({
      id: cat.id,
      slug: cat.slug,
      nameAr: cat.nameAr,
      nameEn: cat.nameEn,
      descriptionAr: cat.descriptionAr ?? "",
      descriptionEn: cat.descriptionEn ?? "",
      sortOrder: String(cat.sortOrder),
      isActive: cat.isActive,
    });
    setOpen(true);
  };

  const [, saveFormAction, isSaving] = useActionState(async () => {
    const res = await upsertCategoryAction({
      id: form.id,
      slug: form.slug.trim().toLowerCase(),
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      descriptionAr: form.descriptionAr || null,
      descriptionEn: form.descriptionEn || null,
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
    });

    if (!res.ok) {
      toast.error(res.error ?? "Failed to save category");
      return { ok: false };
    }

    toast.success(isAr ? "تم حفظ الفئة بنجاح" : "Category saved");
    setOpen(false);
    return { ok: true };
  }, null);

  const handleDelete = (cat: AdminCategory) => {
    if (
      !window.confirm(
        isAr ? `حذف فئة «${cat.nameAr}»؟` : `Delete category "${cat.nameEn}"?`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await deleteCategoryAction(cat.id);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to delete category");
        return;
      }
      toast.success(isAr ? "تم حذف الفئة" : "Category deleted");
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isAr ? "فئات العطور" : "Fragrance Categories"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "نظّم مجموعات المتجر لتظهر في الفلاتر والصفحة الرئيسية"
              : "Organize collections shown in storefront filters and navigation"}
          </p>
        </div>

        <Button onClick={openCreate} className="rounded-xl">
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إضافة فئة" : "Add Category"}</span>
        </Button>
      </div>

      {open && (
        <Card className="rounded-2xl border-gold/40 bg-white">
          <CardContent className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {form.id
                  ? isAr
                    ? "تعديل الفئة"
                    : "Edit Category"
                  : isAr
                    ? "فئة جديدة"
                    : "New Category"}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form action={saveFormAction} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{isAr ? "الاسم (عربي)" : "Arabic Name"}</Label>
                  <Input
                    required
                    value={form.nameAr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, nameAr: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{isAr ? "الاسم (إنجليزي)" : "English Name"}</Label>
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
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug</Label>
                  <Input
                    required
                    dir="ltr"
                    value={form.slug}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, slug: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                  />
                  <span>{isAr ? "نشطة" : "Active"}</span>
                </label>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl"
                  >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{isAr ? "حفظ" : "Save"}</span>
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "الفئة" : "Category"}</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>{isAr ? "عدد العطور" : "Products"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">
                  {isAr ? "إجراءات" : "Actions"}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initialCategories.map((cat) => (
                <TableRow key={cat.id}>
                  <TableCell className="font-medium">
                    {isAr ? cat.nameAr : cat.nameEn}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {cat.slug}
                  </TableCell>
                  <TableCell>{cat.products.length}</TableCell>
                  <TableCell>
                    <Badge variant={cat.isActive ? "default" : "secondary"}>
                      {cat.isActive
                        ? isAr
                          ? "نشطة"
                          : "Active"
                        : isAr
                          ? "معطلة"
                          : "Hidden"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(cat)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() => handleDelete(cat)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
