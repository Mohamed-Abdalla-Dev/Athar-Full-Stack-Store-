import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";
import { hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";
import { StoreNavbar } from "@/components/store/StoreNavbar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { CheckoutClient } from "@/components/store/CheckoutClient";

export default async function CheckoutPage() {
  const rawLocale = await getRootLocale();
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  const isAr = locale === "ar";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StoreNavbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            {isAr ? "إتمام الشراء الآمن" : "SECURE CHECKOUT"}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium text-foreground">
            {isAr ? "إتمام الطلب" : "Checkout"}
          </h1>
        </div>

        <CheckoutClient />
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
