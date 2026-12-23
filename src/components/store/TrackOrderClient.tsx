"use client";

import { useActionState } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  Search,
  Truck,
} from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import { trackOrderAction, type TrackOrderState } from "@/actions/checkout";
import { formatPrice } from "@/lib/format";
import { getCityLabel } from "@/lib/pricing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: TrackOrderState = {};

const STEP_INDEX: Record<string, number> = {
  pending: 0,
  confirmed: 1,
  processing: 1,
  shipped: 2,
  delivered: 3,
};

export function TrackOrderClient({
  initialOrderNumber = "",
}: {
  initialOrderNumber?: string;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const [state, formAction, isPending] = useActionState(
    trackOrderAction,
    initialState,
  );

  const steps = [
    {
      label: isAr ? "تم الاستلام" : "Order Received",
      icon: Clock,
    },
    {
      label: isAr ? "تأكيد وتجهيز" : "Confirmed & Preparing",
      icon: Package,
    },
    {
      label: isAr ? "خرج للتوصيل" : "Shipped",
      icon: Truck,
    },
    {
      label: isAr ? "تم التسليم" : "Delivered",
      icon: CheckCircle2,
    },
  ];

  const order = state.order;
  const activeStep = order ? (STEP_INDEX[order.status] ?? -1) : -1;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {/* Lookup Form (React 19 useActionState) */}
      <form
        action={formAction}
        className="space-y-4 rounded-3xl border border-border bg-white p-6 shadow-xs sm:p-8"
      >
        <input type="hidden" name="locale" value={locale} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="track-order-number">
              {isAr ? "الرقم المرجعي للطلب" : "Order Reference Number"}
            </Label>
            <Input
              id="track-order-number"
              name="orderNumber"
              dir="ltr"
              required
              defaultValue={initialOrderNumber}
              placeholder="ATH-123456"
              className="font-mono uppercase"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="track-phone">
              {isAr ? "رقم الهاتف المسجّل في الطلب" : "Phone Number on Order"}
            </Label>
            <Input
              id="track-phone"
              name="phone"
              type="tel"
              dir="ltr"
              required
              placeholder="+218 9X-XXXXXXX"
            />
          </div>
        </div>

        {state.error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={isPending}
          className="h-11 w-full rounded-xl"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isAr ? "جاري البحث..." : "Looking up order..."}</span>
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              <span>{isAr ? "عرض حالة الطلب" : "Track Order"}</span>
            </>
          )}
        </Button>
      </form>

      {/* Order Status Timeline Result */}
      {order && (
        <div className="space-y-6 rounded-3xl border border-border bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="font-mono text-lg font-bold text-foreground">
                {order.orderNumber}
              </p>
              <p className="text-xs text-muted-foreground">
                {order.customerName} •{" "}
                {getCityLabel(order.shippingCity, locale)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {order.paymentMethod === "cod"
                  ? isAr
                    ? "دفع عند الاستلام"
                    : "Cash on Delivery"
                  : isAr
                    ? "تحويل بنكي"
                    : "Bank Transfer"}
              </Badge>
              <Badge
                variant={
                  order.paymentStatus === "paid" ? "default" : "secondary"
                }
              >
                {order.paymentStatus === "paid"
                  ? isAr
                    ? "مدفوع"
                    : "Paid"
                  : order.paymentStatus === "refunded"
                    ? isAr
                      ? "مسترد"
                      : "Refunded"
                    : order.paymentStatus === "failed"
                      ? isAr
                        ? "فشل الدفع"
                        : "Payment Failed"
                      : isAr
                        ? "بانتظار الدفع"
                        : "Pending Payment"}
              </Badge>
            </div>
          </div>

          {order.status === "cancelled" || order.status === "refunded" ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm font-medium text-rose-800">
              {order.status === "cancelled"
                ? isAr
                  ? "تم إلغاء هذا الطلب."
                  : "This order has been cancelled."
                : isAr
                  ? "تم استرداد مبلغ هذا الطلب."
                  : "This order has been refunded."}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {steps.map((step, idx) => {
                const Icon = step.icon;
                const done = idx <= activeStep;
                return (
                  <div
                    key={step.label}
                    className={`flex flex-col items-center rounded-2xl border p-4 text-center ${
                      done
                        ? "border-gold/40 bg-accent/50 text-foreground"
                        : "border-border bg-background/50 text-muted-foreground opacity-60"
                    }`}
                  >
                    <div
                      className={`mb-2 flex h-9 w-9 items-center justify-center rounded-full ${
                        done
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-medium">{step.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Items Snapshot */}
          <div className="space-y-2.5">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {item.imageUrl && (
                      <Image
                        src={item.imageUrl}
                        alt={isAr ? item.productNameAr : item.productNameEn}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div>
                    <p className="font-medium">
                      {isAr ? item.productNameAr : item.productNameEn}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isAr ? item.variantLabelAr : item.variantLabelEn} ×{" "}
                      {item.quantity}
                    </p>
                  </div>
                </div>
                <p className="font-semibold">
                  {formatPrice(item.lineTotalCents, locale)}
                </p>
              </div>
            ))}
          </div>

          <div className="flex justify-between border-t border-border pt-4 text-base font-bold text-foreground">
            <span>{isAr ? "الإجمالي" : "Total"}</span>
            <span>{formatPrice(order.totalCents, locale)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
