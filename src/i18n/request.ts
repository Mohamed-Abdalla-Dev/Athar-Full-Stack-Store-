import { locale as getRootLocale } from "next/root-params";
import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale: overrideLocale }) => {
  let candidate = overrideLocale;

  if (!candidate) {
    try {
      candidate = await getRootLocale();
    } catch {
      candidate = routing.defaultLocale;
    }
  }

  const locale = hasLocale(routing.locales, candidate)
    ? candidate
    : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
