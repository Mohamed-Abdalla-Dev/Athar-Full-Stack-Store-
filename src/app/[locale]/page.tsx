import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Button } from "@/components/ui/button";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "Brand" });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">
        ATHAR | أثر
      </p>
      <h1 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
        {t("name")}
      </h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground sm:text-base">
        {t("tagline")}
      </p>
      <div className="mt-8">
        <Button size="lg" className="rounded-full px-8">
          {locale === "ar" ? "المشروع جاهز للمرحلة 1" : "Ready for Phase 1"}
        </Button>
      </div>
    </main>
  );
}
