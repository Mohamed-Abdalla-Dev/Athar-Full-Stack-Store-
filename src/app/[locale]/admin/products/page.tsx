import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getAdminCategories, getAdminProducts } from "@/data/admin";
import { ProductsManager } from "@/components/admin/ProductsManager";
import { Skeleton } from "@/components/ui/skeleton";

async function ProductsContent() {
  const [products, categories] = await Promise.all([
    getAdminProducts(),
    getAdminCategories(),
  ]);

  return <ProductsManager initialProducts={products} categories={categories} />;
}

export default async function AdminProductsPage({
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
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <ProductsContent />
    </Suspense>
  );
}
