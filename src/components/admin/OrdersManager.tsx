"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import { CheckCircle2, Eye, MessageCircle, ReceiptText, X } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { getAdminOrders } from "@/data/admin";
import {
  confirmBankPaymentAction,
  updateOrderStatusAction,
} from "@/actions/admin";
import { formatPrice } from "@/lib/format";
import { getCityLabel } from "@/lib/pricing";
import { buildAdminNotifyWhatsAppUrl } from "@/lib/whatsapp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type AdminOrder = Awaited<ReturnType<typeof getAdminOrders>>[number];
type OrderStatus = AdminOrder["status"];
type PaymentStatus = AdminOrder["paymentStatus"];

const STATUS_OPTIONS: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
];

const STATUS_LABELS: Record<OrderStatus, { ar: string; en: string }> = {
  pending: { ar: "قيد الانتظار", en: "Pending" },
  confirmed: { ar: "مؤكد", en: "Confirmed" },
  processing: { ar: "قيد التجهيز", en: "Processing" },
  shipped: { ar: "تم الشحن", en: "Shipped" },
  delivered: { ar: "تم التسليم", en: "Delivered" },
  cancelled: { ar: "ملغي", en: "Cancelled" },
  refunded: { ar: "مسترد", en: "Refunded" },
};

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { ar: string; en: string; className: string }
> = {
  paid: { ar: "مدفوع", en: "Paid", className: "text-emerald-700" },
  unpaid: { ar: "بانتظار الدفع", en: "Unpaid", className: "text-amber-700" },
  refunded: { ar: "مسترد", en: "Refunded", className: "text-slate-600" },
  failed: { ar: "فشل الدفع", en: "Failed", className: "text-rose-700" },
};

export function OrdersManager({
  initialOrders,
}: {
  initialOrders: AdminOrder[];
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<string>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  // Derive live order from fresh server props so modal updates immediately after actions
  const selectedOrder =
    selectedOrderId !== null
      ? (initialOrders.find((o) => o.id === selectedOrderId) ?? null)
      : null;

  const visibleOrders =
    filter === "all"
      ? initialOrders
      : initialOrders.filter((o) => o.status === filter);

  const handleStatusChange = (orderId: number, status: OrderStatus) => {
    startTransition(async () => {
      const res = await updateOrderStatusAction({ orderId, status });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update order status");
        return;
      }
      toast.success(isAr ? "تم تحديث حالة الطلب" : "Order status updated");
    });
  };

  const handleApproveBankPayment = (orderId: number) => {
    startTransition(async () => {
      const res = await confirmBankPaymentAction(orderId);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to confirm payment");
        return;
      }
      toast.success(
        isAr
          ? "تم تأكيد استلام التحويل البنكي واعتماد الطلب!"
          : "Bank transfer verified and order confirmed!",
      );
      setSelectedOrderId(null);
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {isAr ? "إدارة الطلبات" : "Orders Pipeline"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isAr
            ? "تابع حالة كل طلب، راجع إيصالات التحويل البنكي، وحدّث مرحلة التوصيل"
            : "Track orders, verify bank transfer receipts, and update delivery stages"}
        </p>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            filter === "all"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-white text-muted-foreground hover:text-foreground"
          }`}
        >
          {isAr
            ? `الكل (${initialOrders.length})`
            : `All (${initialOrders.length})`}
        </button>
        {STATUS_OPTIONS.map((st) => {
          const count = initialOrders.filter((o) => o.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                filter === st
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-white text-muted-foreground hover:text-foreground"
              }`}
            >
              {STATUS_LABELS[st][locale]} ({count})
            </button>
          );
        })}
      </div>

      {/* Orders Table */}
      <Card className="rounded-2xl border-slate-200 bg-white">
        <CardContent className="p-0">
          {visibleOrders.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {isAr
                ? "لا توجد طلبات في هذه الحالة."
                : "No orders in this status."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      {isAr ? "الرقم المرجعي" : "Order Ref"}
                    </TableHead>
                    <TableHead>
                      {isAr ? "العميل والمدينة" : "Customer & City"}
                    </TableHead>
                    <TableHead>{isAr ? "الدفع" : "Payment"}</TableHead>
                    <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                    <TableHead>{isAr ? "الإجمالي" : "Total"}</TableHead>
                    <TableHead className="text-end">
                      {isAr ? "التفاصيل" : "Details"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {order.orderNumber}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {getCityLabel(order.shippingCity, locale)} •{" "}
                          <span dir="ltr" className="inline-block">
                            {order.customerPhone}
                          </span>
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant="outline"
                            className="w-fit text-[11px]"
                          >
                            {order.paymentMethod === "cod"
                              ? isAr
                                ? "عند الاستلام"
                                : "COD"
                              : isAr
                                ? "تحويل بنكي"
                                : "Bank Transfer"}
                          </Badge>
                          <span
                            className={`text-[11px] font-medium ${
                              PAYMENT_STATUS_META[order.paymentStatus].className
                            }`}
                          >
                            {PAYMENT_STATUS_META[order.paymentStatus][locale]}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <select
                          disabled={isPending}
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(
                              order.id,
                              e.target.value as OrderStatus,
                            )
                          }
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-medium"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st][locale]}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell className="font-semibold">
                        {formatPrice(order.totalCents, locale)}
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildAdminNotifyWhatsAppUrl(order, locale)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={
                              isAr
                                ? `إرسال إشعار واتساب للعميل ${order.customerName}`
                                : `Notify ${order.customerName} on WhatsApp`
                            }
                            title={
                              isAr
                                ? "إرسال إشعار واتساب للعميل"
                                : "Notify Customer on WhatsApp"
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isAr ? "عرض" : "View"}</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Order Details + Receipt Inspection Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="font-mono text-lg font-bold text-foreground">
                  <span dir="ltr" className="inline-block">
                    {selectedOrder.orderNumber}
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  {selectedOrder.customerName} —{" "}
                  {getCityLabel(selectedOrder.shippingCity, locale)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={buildAdminNotifyWhatsAppUrl(selectedOrder, locale)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>
                    {isAr ? "إشعار العميل عبر واتساب" : "Notify on WhatsApp"}
                  </span>
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSelectedOrderId(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-5">
              {/* Customer & Shipping Info */}
              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isAr ? "الهاتف" : "Phone"}
                  </p>
                  <p className="mt-0.5 font-medium">
                    <span dir="ltr" className="inline-block">
                      {selectedOrder.customerPhone}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isAr ? "البريد الإلكتروني" : "Email"}
                  </p>
                  <p className="mt-0.5 font-medium break-all">
                    <span dir="ltr" className="inline-block">
                      {selectedOrder.customerEmail}
                    </span>
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">
                    {isAr ? "العنوان" : "Shipping Address"}
                  </p>
                  <p className="mt-0.5 font-medium">
                    {isAr && selectedOrder.shippingCountry === "Libya"
                      ? "ليبيا"
                      : selectedOrder.shippingCountry}
                    {isAr ? "، " : ", "}
                    {getCityLabel(selectedOrder.shippingCity, locale)} —{" "}
                    {selectedOrder.shippingAddress}
                  </p>
                </div>
              </div>

              {/* Snapshot Order Items */}
              <div>
                <h3 className="mb-2.5 text-sm font-semibold">
                  {isAr ? "المنتجات المطلوبة" : "Ordered Items"}
                </h3>
                <div className="space-y-2">
                  {selectedOrder.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {isAr ? item.productNameAr : item.productNameEn}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isAr ? item.variantLabelAr : item.variantLabelEn} ×{" "}
                          {item.quantity}
                        </p>
                      </div>
                      <p className="font-semibold">
                        {formatPrice(item.lineTotalCents, locale)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bank Transfer Receipt Verification */}
              {selectedOrder.paymentMethod === "bank_transfer" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                      <ReceiptText className="h-4 w-4" />
                      <span>
                        {isAr
                          ? "إيصال التحويل البنكي"
                          : "Bank Transfer Receipt"}
                      </span>
                    </div>
                    {selectedOrder.paymentStatus !== "paid" &&
                      selectedOrder.status !== "cancelled" &&
                      selectedOrder.status !== "refunded" && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleApproveBankPayment(selectedOrder.id)
                          }
                          className="rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {isAr ? "تأكيد استلام الدفع" : "Approve Payment"}
                          </span>
                        </Button>
                      )}
                  </div>

                  {selectedOrder.paymentReceiptUrl ? (
                    <a
                      href={selectedOrder.paymentReceiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg border border-amber-200 bg-white"
                    >
                      <Image
                        src={selectedOrder.paymentReceiptUrl}
                        alt="Bank receipt"
                        fill
                        unoptimized
                        sizes="600px"
                        className="object-contain"
                      />
                    </a>
                  ) : (
                    <p className="text-xs text-amber-800">
                      {isAr
                        ? "لم يتم إرفاق صورة إيصال لهذا الطلب."
                        : "No receipt image attached to this order."}
                    </p>
                  )}
                </div>
              )}

              {/* Totals */}
              <div className="space-y-1.5 border-t border-border pt-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>{isAr ? "المجموع الفرعي" : "Subtotal"}</span>
                  <span>
                    {formatPrice(selectedOrder.subtotalCents, locale)}
                  </span>
                </div>
                {selectedOrder.discountCents > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      {isAr ? "الخصم" : "Discount"}{" "}
                      {selectedOrder.couponCodeSnapshot
                        ? `(${selectedOrder.couponCodeSnapshot})`
                        : ""}
                    </span>
                    <span>
                      -{formatPrice(selectedOrder.discountCents, locale)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>{isAr ? "الشحن" : "Shipping"}</span>
                  <span>
                    {formatPrice(selectedOrder.shippingCents, locale)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-foreground">
                  <span>{isAr ? "الإجمالي النهائي" : "Total"}</span>
                  <span>{formatPrice(selectedOrder.totalCents, locale)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
