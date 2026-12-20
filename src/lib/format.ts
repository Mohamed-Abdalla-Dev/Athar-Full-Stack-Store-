import type { AppLocale } from "@/i18n/routing";

/**
 * Formats integer cents cleanly as `$115` or `$108.50`.
 * Uses `en-US` number/currency formatting so `$` never flips awkwardly in RTL bidi text.
 */
export function formatPrice(
  priceCents: number,
  _locale: AppLocale = "ar",
  currency: string = "USD",
): string {
  void _locale;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
  }).format(priceCents / 100);
}
