export const CACHE_TAGS = {
  categories: "categories",
  products: "products",
  product: (slug: string) => `product:${slug}`,
} as const;
