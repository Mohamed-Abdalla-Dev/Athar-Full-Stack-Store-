import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  AlertTriangle,
  DollarSign,
  Package,
  Plus,
  ShoppingBag,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getAdminOverviewStats } from "@/data/admin";
import { formatPrice } from "@/lib/format";
import { getCityLabel } from "@/lib/pricing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RevenueChart } from "@/components/admin/RevenueChart";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  confirmed: "bg-sky-100 text-sky-800 border-sky-200",
  processing: "bg-indigo-100 text-indigo-800 border-indigo-200",
  shipped: "bg-purple-100 text-purple-800 border-purple-200",
  delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelled: "bg-rose-100 text-rose-800 border-rose-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
};

const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  pending: { ar: "قيد الانتظار", en: "Pending" },
  confirmed: { ar: "مؤكد", en: "Confirmed" },
  processing: { ar: "قيد التجهيز", en: "Processing" },
  shipped: { ar: "تم الشحن", en: "Shipped" },
  delivered: { ar: "تم التسليم", en: "Delivered" },
  cancelled: { ar: "ملغي", en: "Cancelled" },
  refunded: { ar: "مسترد", en: "Refunded" },
};

async function OverviewContent({ locale }: { locale: AppLocale }) {
  const stats = await getAdminOverviewStats();
  const isAr = locale === "ar";

  const kpis = [
    {
      label: isAr ? "إجمالي المبيعات" : "Total Revenue",
      value: formatPrice(stats.totalRevenueCents, locale),
      icon: DollarSign,
      accent: "text-emerald-700 bg-emerald-50",
    },
    {
      label: isAr ? "الطلبات النشطة" : "Active Orders",
      value: String(stats.activeOrdersCount),
      icon: ShoppingBag,
      accent: "text-sky-700 bg-sky-50",
    },
    {
      label: isAr ? "تنبيهات انخفاض المخزون" : "Low Stock Alerts",
      value: String(stats.lowStockCount),
      icon: AlertTriangle,
      accent: "text-amber-700 bg-amber-50",
    },
    {
      label: isAr ? "العطور النشطة" : "Active Fragrances",
      value: String(stats.activeProductsCount),
      icon: Package,
      accent: "text-slate-700 bg-slate-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.label}
              className="rounded-2xl border-slate-200 bg-white"
            >
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-foreground">
                    {kpi.value}
                  </p>
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${kpi.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Chart + Low Stock Alerts */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="rounded-2xl border-slate-200 bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              {isAr
                ? "الإيرادات الشهرية (آخر 6 أشهر)"
                : "Monthly Revenue (Last 6 Months)"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={stats.monthlyRevenue} />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold">
              {isAr ? "تنبيهات المخزون المنخفض" : "Low Stock Alerts"}
            </CardTitle>
            <Link
              href="/admin/products"
              className="text-xs font-medium text-gold hover:underline"
            >
              {isAr ? "إدارة المخزون" : "Manage"}
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.lowStockVariants.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {isAr
                  ? "جميع الخيارات متوفرة بمخزون كافٍ"
                  : "All variants are well stocked"}
              </p>
            ) : (
              stats.lowStockVariants.map((variant) => {
                const imgUrl = variant.product.images[0]?.url;
                return (
                  <div
                    key={variant.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                        {imgUrl && (
                          <Image
                            src={imgUrl}
                            alt={variant.product.nameEn}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {isAr
                            ? variant.product.nameAr
                            : variant.product.nameEn}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isAr ? variant.labelAr : variant.labelEn}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-amber-300 bg-amber-50 text-amber-800"
                    >
                      {isAr
                        ? `متبقي ${variant.stock}`
                        : `${variant.stock} left`}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-semibold">
            {isAr ? "أحدث الطلبات" : "Recent Orders"}
          </CardTitle>
          <Link
            href="/admin/orders"
            className="text-xs font-medium text-gold hover:underline"
          >
            {isAr ? "عرض كل الطلبات" : "View All Orders"}
          </Link>
        </CardHeader>
        <CardContent>
          {stats.recentOrders.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {isAr
                ? "لا توجد طلبات حتى الآن — ستظهر هنا فور إتمام أول طلب من المتجر."
                : "No orders yet — new orders from the storefront will appear here."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isAr ? "رقم الطلب" : "Order Ref"}</TableHead>
                    <TableHead>{isAr ? "العميل" : "Customer"}</TableHead>
                    <TableHead>{isAr ? "المدينة" : "City"}</TableHead>
                    <TableHead>{isAr ? "طريقة الدفع" : "Payment"}</TableHead>
                    <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                    <TableHead className="text-end">
                      {isAr ? "الإجمالي" : "Total"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.recentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {order.orderNumber}
                      </TableCell>
                      <TableCell>{order.customerName}</TableCell>
                      <TableCell>
                        {getCityLabel(order.shippingCity, locale)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {order.paymentMethod === "cod"
                            ? isAr
                              ? "عند الاستلام"
                              : "Cash on Delivery"
                            : isAr
                              ? "تحويل بنكي"
                              : "Bank Transfer"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={STATUS_BADGE[order.status] ?? ""}
                        >
                          {STATUS_LABELS[order.status]?.[locale] ??
                            order.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-end font-semibold">
                        {formatPrice(order.totalCents, locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default async function AdminOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  const isAr = locale === "ar";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {isAr ? "نظرة عامة على المتجر" : "Store Overview"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAr
              ? "تابع المبيعات، المخزون المنخفض، والطلبات الواردة لحظياً"
              : "Monitor revenue, low-stock variants, and live orders"}
          </p>
        </div>

        <Link href="/admin/products">
          <Button className="rounded-xl">
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إضافة عطر جديد" : "Add Fragrance"}</span>
          </Button>
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
            </div>
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        }
      >
        <OverviewContent locale={locale} />
      </Suspense>
    </div>
  );
}
