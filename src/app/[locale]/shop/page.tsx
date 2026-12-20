import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";
import {
  getActiveCategories,
  getShopProducts,
  type ShopSort,
} from "@/data/catalog";
import { StoreNavbar } from "@/components/store/StoreNavbar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ShopFilters } from "@/components/store/ShopFilters";
import { ProductCard } from "@/components/store/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";

interface ShopSearchParams {
  category?: string;
  q?: string;
  sort?: string;
  inStock?: string;
}

const VALID_SORTS = new Set<ShopSort>([
  "featured",
  "newest",
  "price-asc",
  "price-desc",
]);

/**
 * Dynamic Server Component wrapped inside <Suspense> so Next.js 16
 * prerenders the page shell while streaming URL searchParams results cleanly.
 */
async function ShopContent({
  locale,
  searchParams,
}: {
  locale: AppLocale;
  searchParams: Promise<ShopSearchParams>;
}) {
  const sp = await searchParams;
  const sort: ShopSort =
    sp.sort && VALID_SORTS.has(sp.sort as ShopSort)
      ? (sp.sort as ShopSort)
      : "featured";
  const inStockOnly = sp.inStock === "1";

  const [categories, products] = await Promise.all([
    getActiveCategories(),
    getShopProducts({
      categorySlug: sp.category || undefined,
      search: sp.q || undefined,
      sort,
      inStockOnly,
    }),
  ]);

  const isAr = locale === "ar";

  return (
    <div className="space-y-8">
      <ShopFilters
        categories={categories}
        activeCategory={sp.category}
        initialSearch={sp.q ?? ""}
        activeSort={sort}
        inStockOnly={inStockOnly}
      />

      {products.length === 0 ? (
        <div className="rounded-3xl border border-border bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl font-medium text-foreground">
            {isAr ? "لم نعثر على عطور مطابقة" : "No matching fragrances found"}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {isAr
              ? "جرّب تعديل كلمات البحث أو إزالة بعض الفلاتر."
              : "Try adjusting your search keywords or resetting the filters."}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<ShopSearchParams>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const isAr = locale === "ar";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StoreNavbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            {isAr ? "مجموعة أثر الكاملة" : "ATHAR COLLECTION"}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium text-foreground">
            {isAr ? "المتجر" : "Shop All Fragrances"}
          </h1>
        </div>

        <Suspense
          fallback={
            <div className="space-y-6">
              <Skeleton className="h-32 w-full rounded-2xl" />
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-96 rounded-2xl" />
                <Skeleton className="h-96 rounded-2xl" />
                <Skeleton className="h-96 rounded-2xl" />
                <Skeleton className="h-96 rounded-2xl" />
              </div>
            </div>
          }
        >
          <ShopContent locale={locale} searchParams={searchParams} />
        </Suspense>
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
