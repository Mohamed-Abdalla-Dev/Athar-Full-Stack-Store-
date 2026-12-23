import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  productImages,
  products,
  productVariants,
} from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";

export type ShopSort = "featured" | "newest" | "price-asc" | "price-desc";

export interface ShopFilterInput {
  categorySlug?: string;
  search?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  inStockOnly?: boolean;
  sort?: ShopSort;
}

/**
 * Cached active categories for Navbar, Homepage, and Shop sidebar.
 * Revalidated immediately whenever an admin edits categories via `updateTag("categories")`.
 */
export async function getActiveCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.categories);

  return db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.id));
}

/**
 * Cached featured fragrances for the Homepage showcase.
 */
export async function getFeaturedProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.products);

  const rows = await db.query.products.findMany({
    where: and(eq(products.isActive, true), eq(products.isFeatured, true)),
    orderBy: [desc(products.createdAt)],
    with: {
      category: true,
      images: {
        orderBy: [desc(productImages.isPrimary), asc(productImages.sortOrder)],
      },
      variants: {
        where: eq(productVariants.isActive, true),
        orderBy: [asc(productVariants.priceCents)],
      },
    },
  });

  // Never show a featured card that has zero active variants
  return rows.filter((p) => p.variants.length > 0).slice(0, 8);
}

/**
 * Cached full active catalog, filtered & sorted cleanly for /shop.
 * Because `filters` are serializable arguments, Next.js 16 includes them in the cache key automatically!
 */
export async function getShopProducts(filters: ShopFilterInput = {}) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);

  const rows = await db.query.products.findMany({
    where: eq(products.isActive, true),
    orderBy: [desc(products.isFeatured), desc(products.createdAt)],
    with: {
      category: true,
      images: {
        orderBy: [desc(productImages.isPrimary), asc(productImages.sortOrder)],
      },
      variants: {
        where: eq(productVariants.isActive, true),
        orderBy: [asc(productVariants.priceCents)],
      },
    },
  });

  const normalizedSearch = filters.search?.trim().toLowerCase() ?? "";

  const filtered = rows.filter((product) => {
    if (
      filters.categorySlug &&
      product.category?.slug !== filters.categorySlug
    ) {
      return false;
    }

    if (normalizedSearch) {
      const searchable = [
        product.nameAr,
        product.nameEn,
        product.subtitleAr ?? "",
        product.subtitleEn ?? "",
        product.descriptionAr,
        product.descriptionEn,
        ...(product.fragranceNotes?.top.ar ?? []),
        ...(product.fragranceNotes?.top.en ?? []),
        ...(product.fragranceNotes?.heart.ar ?? []),
        ...(product.fragranceNotes?.heart.en ?? []),
        ...(product.fragranceNotes?.base.ar ?? []),
        ...(product.fragranceNotes?.base.en ?? []),
      ]
        .join(" ")
        .toLowerCase();

      if (!searchable.includes(normalizedSearch)) {
        return false;
      }
    }

    const activeVariants = product.variants;
    if (activeVariants.length === 0) return false;

    const lowestPrice = activeVariants[0].priceCents;
    const totalStock = activeVariants.reduce((sum, v) => sum + v.stock, 0);

    if (filters.inStockOnly && totalStock <= 0) {
      return false;
    }

    if (
      typeof filters.minPriceCents === "number" &&
      lowestPrice < filters.minPriceCents
    ) {
      return false;
    }

    if (
      typeof filters.maxPriceCents === "number" &&
      lowestPrice > filters.maxPriceCents
    ) {
      return false;
    }

    return true;
  });

  const sort = filters.sort ?? "featured";
  return filtered.sort((a, b) => {
    const priceA = a.variants[0]?.priceCents ?? 0;
    const priceB = b.variants[0]?.priceCents ?? 0;

    switch (sort) {
      case "price-asc":
        return priceA - priceB;
      case "price-desc":
        return priceB - priceA;
      case "newest":
        return b.createdAt.getTime() - a.createdAt.getTime();
      case "featured":
      default:
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });
}

/**
 * Cached single product detail with category, ordered images, and active variants.
 */
export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.product(slug));

  return db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.isActive, true)),
    with: {
      category: true,
      images: {
        orderBy: [desc(productImages.isPrimary), asc(productImages.sortOrder)],
      },
      variants: {
        where: eq(productVariants.isActive, true),
        orderBy: [
          desc(productVariants.isDefault),
          asc(productVariants.priceCents),
        ],
      },
    },
  });
}

export type CatalogProduct = Awaited<
  ReturnType<typeof getFeaturedProducts>
>[number];
