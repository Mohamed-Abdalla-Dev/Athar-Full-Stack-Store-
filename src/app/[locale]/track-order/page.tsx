import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";
import { hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";
import { StoreNavbar } from "@/components/store/StoreNavbar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { TrackOrderClient } from "@/components/store/TrackOrderClient";
import { Skeleton } from "@/components/ui/skeleton";

async function TrackOrderContent({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const sp = await searchParams;
  return <TrackOrderClient initialOrderNumber={sp.order ?? ""} />;
}

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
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
        <div className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            {isAr ? "خدمة عملاء أثر" : "ATHAR CONCIERGE"}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium text-foreground">
            {isAr ? "تتبع حالة طلبك" : "Track Your Order"}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {isAr
              ? "أدخل الرقم المرجعي ورقم هاتفك للاطلاع على مرحلة التجهيز والشحن فوراً"
              : "Enter your order reference and phone number for real-time delivery status"}
          </p>
        </div>

        <Suspense
          fallback={
            <Skeleton className="mx-auto h-64 max-w-2xl rounded-3xl" />
          }
        >
          <TrackOrderContent searchParams={searchParams} />
        </Suspense>
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
