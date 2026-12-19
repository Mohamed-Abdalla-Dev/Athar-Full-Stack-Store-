import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getAdminCategories } from "@/data/admin";
import { CategoriesManager } from "@/components/admin/CategoriesManager";
import { Skeleton } from "@/components/ui/skeleton";

async function CategoriesContent() {
  const categories = await getAdminCategories();
  return <CategoriesManager initialCategories={categories} />;
}

export default async function AdminCategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense fallback={<Skeleton className="h-80 w-full rounded-2xl" />}>
      <CategoriesContent />
    </Suspense>
  );
}
