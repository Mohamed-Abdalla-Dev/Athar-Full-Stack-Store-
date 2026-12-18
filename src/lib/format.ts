import type { AppLocale } from "@/i18n/routing";

export function formatPrice(
  priceCents: number,
  locale: AppLocale = "ar",
  currency: string = "USD",
): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-LY" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
  }).format(priceCents / 100);
}
