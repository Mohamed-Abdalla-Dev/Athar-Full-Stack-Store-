import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { CatalogProduct } from "@/data/catalog";
import { formatPrice } from "@/lib/format";

export function ProductCard({
  product,
  locale,
}: {
  product: CatalogProduct;
  locale: AppLocale;
}) {
  const isAr = locale === "ar";
  const imageUrl = product.images[0]?.url ?? "/images/products/royal-oud.jpg";
  const lowestVariant = product.variants[0];
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const sizesLabel = product.variants
    .slice(0, 2)
    .map((v) => (isAr ? v.labelAr : v.labelEn))
    .join(" / ");

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-white transition duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-lg hover:shadow-stone-900/[0.04]">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-square w-full overflow-hidden bg-[#F5F3EF]"
      >
        <Image
          src={imageUrl}
          alt={isAr ? product.nameAr : product.nameEn}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition duration-500 group-hover:scale-105"
        />

        {totalStock <= 0 ? (
          <span className="absolute top-3 start-3 rounded-full bg-foreground/85 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
            {isAr ? "نفدت الكمية" : "Sold Out"}
          </span>
        ) : totalStock <= 5 ? (
          <span className="absolute top-3 start-3 rounded-full border border-amber-300 bg-amber-50/95 px-2.5 py-0.5 text-[11px] font-medium text-amber-900 backdrop-blur-xs">
            {isAr ? "كمية محدودة" : "Limited Stock"}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        {product.category && (
          <p className="text-[11px] font-medium uppercase tracking-widest text-gold">
            {isAr ? product.category.nameAr : product.category.nameEn}
          </p>
        )}

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <Link
            href={`/products/${product.slug}`}
            className="font-serif text-xl font-semibold text-foreground transition group-hover:text-gold"
          >
            {isAr ? product.nameAr : product.nameEn}
          </Link>

          {lowestVariant && (
            <div className="shrink-0 text-end">
              <span className="text-sm font-bold text-foreground">
                {formatPrice(lowestVariant.priceCents, locale)}
              </span>
              {lowestVariant.compareAtPriceCents &&
                lowestVariant.compareAtPriceCents >
                  lowestVariant.priceCents && (
                  <span className="ms-1.5 text-xs text-muted-foreground line-through">
                    {formatPrice(lowestVariant.compareAtPriceCents, locale)}
                  </span>
                )}
            </div>
          )}
        </div>

        <p className="mt-1 text-xs text-muted-foreground">{sizesLabel}</p>

        <div className="mt-auto pt-4">
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex items-center text-xs font-semibold uppercase tracking-wider text-foreground/80 transition group-hover:text-gold"
          >
            {isAr ? "استكشف العطر ←" : "View Fragrance →"}
          </Link>
        </div>
      </div>
    </article>
  );
}
