import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";
import { hasLocale } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getProductBySlug } from "@/data/catalog";
import { StoreNavbar } from "@/components/store/StoreNavbar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductDetailInteractive } from "@/components/store/ProductDetailInteractive";
import { Skeleton } from "@/components/ui/skeleton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const product = await getProductBySlug(slug);
  if (!product) return {};

  const isAr = locale === "ar";
  return {
    title: isAr ? product.nameAr : product.nameEn,
    description: isAr ? product.descriptionAr : product.descriptionEn,
    openGraph: {
      title: isAr ? product.nameAr : product.nameEn,
      description: isAr ? product.descriptionAr : product.descriptionEn,
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : [],
    },
  };
}

/**
 * Dynamic Server Component wrapped in <Suspense>:
 * `await params` (which includes dynamic `[slug]`) happens ONLY inside this boundary!
 */
async function ProductContent({
  locale,
  params,
}: {
  locale: AppLocale;
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const lowestVariant = product.variants[0];
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: locale === "ar" ? product.nameAr : product.nameEn,
    description:
      locale === "ar" ? product.descriptionAr : product.descriptionEn,
    image: product.images.map((i) => i.url),
    brand: {
      "@type": "Brand",
      name: "ATHAR",
    },
    offers: lowestVariant
      ? {
          "@type": "Offer",
          priceCurrency: "USD",
          price: (lowestVariant.priceCents / 100).toFixed(2),
          availability: product.variants.some((v) => v.stock > 0)
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        }
      : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <ProductDetailInteractive product={product} />
    </>
  );
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  // Read ONLY the static root param (`locale`) via next/root-params without awaiting `[slug]`!
  const rawLocale = await getRootLocale();
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  const isAr = locale === "ar";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StoreNavbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/shop"
          className="mb-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition hover:text-gold"
        >
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
          <span>{isAr ? "العودة إلى المتجر" : "Back to Shop"}</span>
        </Link>

        <Suspense
          fallback={
            <div className="grid gap-10 lg:grid-cols-2">
              <Skeleton className="aspect-square w-full rounded-3xl" />
              <div className="space-y-4">
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="h-6 w-1/3" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-12 w-full rounded-full" />
              </div>
            </div>
          }
        >
          <ProductContent locale={locale} params={params} />
        </Suspense>
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
