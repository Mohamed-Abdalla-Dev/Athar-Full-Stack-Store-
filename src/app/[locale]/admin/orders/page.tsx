import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getAdminOrders } from "@/data/admin";
import { OrdersManager } from "@/components/admin/OrdersManager";
import { Skeleton } from "@/components/ui/skeleton";

async function OrdersContent() {
  const orders = await getAdminOrders();
  return <OrdersManager initialOrders={orders} />;
}

export default async function AdminOrdersPage({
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
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <OrdersContent />
    </Suspense>
  );
}
