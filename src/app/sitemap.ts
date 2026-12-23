import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getShopProducts } from "@/data/catalog";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://athar-full-stack-store.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = ["", "/shop", "/track-order"];
  let productPaths: string[] = [];

  try {
    const products = await getShopProducts();
    productPaths = products.map((p) => `/products/${p.slug}`);
  } catch {
    productPaths = [];
  }

  return [...staticPaths, ...productPaths].flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${SITE_URL}/${locale}${path}`,
      changeFrequency: path === "" ? ("weekly" as const) : ("daily" as const),
      priority: path === "" ? 1 : path === "/shop" ? 0.9 : 0.8,
    })),
  );
}
