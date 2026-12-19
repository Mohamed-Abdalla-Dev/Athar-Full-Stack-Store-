import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getAdminCoupons } from "@/data/admin";
import { CouponsManager } from "@/components/admin/CouponsManager";
import { Skeleton } from "@/components/ui/skeleton";

async function CouponsContent() {
  const coupons = await getAdminCoupons();
  return <CouponsManager initialCoupons={coupons} />;
}

export default async function AdminCouponsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return (
    <Suspense fallback={<Skeleton className="h-80 w-full rounded-2xl" />}>
      <CouponsContent />
    </Suspense>
  );
}
