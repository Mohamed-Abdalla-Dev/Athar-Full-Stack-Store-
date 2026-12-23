"use client";

import { useActionState, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Landmark,
  Loader2,
  MessageCircle,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { placeOrderAction, type PlaceOrderState } from "@/actions/checkout";
import {
  computeShippingCents,
  FREE_SHIPPING_THRESHOLD_CENTS,
  SHIPPING_CITIES,
} from "@/lib/pricing";
import { formatPrice } from "@/lib/format";
import { buildCustomerConfirmWhatsAppUrl } from "@/lib/whatsapp";
import { useCart } from "@/components/store/CartProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: PlaceOrderState = {};

export function CheckoutClient() {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const {
    items,
    coupon,
    couponBelowMinOrder,
    subtotalCents,
    discountCents,
    clearCart,
  } = useCart();

  const [city, setCity] = useState(SHIPPING_CITIES[0].value);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bank_transfer">(
    "cod",
  );
  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptKey, setReceiptKey] = useState("");
  const [receiptDeleteToken, setReceiptDeleteToken] = useState("");
  const [receiptPreview, setReceiptPreview] = useState("");
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clear local cart directly inside the React 19 action handler — ZERO useEffect needed!
  const [state, formAction, isPending] = useActionState(
    async (
      prevState: PlaceOrderState,
      formData: FormData,
    ): Promise<PlaceOrderState> => {
      const result = await placeOrderAction(prevState, formData);
      if (result.ok && result.order) {
        clearCart();
      }
      return result;
    },
    initialState,
  );

  const afterDiscount = Math.max(0, subtotalCents - discountCents);
  const shippingCents =
    items.length > 0 ? computeShippingCents(city, afterDiscount) : 0;
  const finalTotalCents = afterDiscount + shippingCents;

  const handleReceiptUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      toast.error(
        isAr
          ? "حجم صورة الإيصال يجب ألا يتجاوز 3MB"
          : "Receipt must be under 3MB",
      );
      e.target.value = "";
      return;
    }

    setIsUploadingReceipt(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      // If replacing an existing receipt, pass previousKey + HMAC token so the server deletes the old blob!
      if (receiptKey && receiptDeleteToken) {
        formData.append("previousKey", receiptKey);
        formData.append("previousDeleteToken", receiptDeleteToken);
      }

      const res = await fetch("/api/upload-receipt", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Receipt upload failed");
      }

      const uploaded = (await res.json()) as {
        url: string;
        key: string;
        deleteToken: string;
      };

      if (receiptPreview) {
        URL.revokeObjectURL(receiptPreview);
      }

      setReceiptUrl(uploaded.url);
      setReceiptKey(uploaded.key);
      setReceiptDeleteToken(uploaded.deleteToken);
      setReceiptPreview(URL.createObjectURL(file));

      toast.success(
        receiptKey
          ? isAr
            ? "تم استبدال الإيصال وحذف الصورة القديمة من السحابة"
            : "Receipt replaced & previous file cleaned up"
          : isAr
            ? "تم رفع صورة الإيصال بنجاح"
            : "Receipt uploaded successfully",
      );
    } catch {
      toast.error(
        isAr ? "فشل رفع الإيصال. حاول مرة أخرى." : "Receipt upload failed.",
      );
    } finally {
      setIsUploadingReceipt(false);
      e.target.value = "";
    }
  };

  const handleRemoveReceipt = async () => {
    if (!receiptKey || !receiptDeleteToken) return;
    setIsUploadingReceipt(true);
    try {
      await fetch("/api/upload-receipt", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: receiptKey,
          deleteToken: receiptDeleteToken,
        }),
      });
      if (receiptPreview) {
        URL.revokeObjectURL(receiptPreview);
      }
      setReceiptUrl("");
      setReceiptKey("");
      setReceiptDeleteToken("");
      setReceiptPreview("");
      toast.success(isAr ? "تم حذف صورة الإيصال" : "Receipt removed");
    } catch {
      toast.error(isAr ? "تعذّر حذف الإيصال" : "Could not remove receipt");
    } finally {
      setIsUploadingReceipt(false);
    }
  };

  const handleCopyOrderNumber = async (orderNumber: string) => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  // Order Success Receipt Screen
  if (state.ok && state.order) {
    const order = state.order;
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-border bg-white p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-9 w-9" />
        </div>

        <h1 className="mt-5 font-serif text-3xl font-medium text-foreground">
          {isAr ? "تم استلام طلبك بنجاح!" : "Thank You! Your Order is Placed"}
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          {order.paymentMethod === "cod"
            ? isAr
              ? "سيتواصل معك فريق أثر قريباً لتأكيد موعد التوصيل والدفع عند الاستلام."
              : "Our team will confirm your delivery window shortly for Cash on Delivery."
            : isAr
              ? "تم استلام إيصال التحويل البنكي وجارٍ مراجعته وتأكيد طلبك خلال ساعات."
              : "We received your bank transfer receipt and will verify it shortly."}
        </p>

        <div className="mt-6 rounded-2xl border border-gold/30 bg-accent/40 p-5">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            {isAr ? "الرقم المرجعي للطلب" : "Order Reference Number"}
          </p>
          <div className="mt-2 flex items-center justify-center gap-3">
            <span
              dir="ltr"
              className="font-mono text-2xl font-bold tracking-wider text-foreground"
            >
              {order.orderNumber}
            </span>
            <button
              type="button"
              onClick={() => handleCopyOrderNumber(order.orderNumber)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium hover:border-gold"
            >
              {copiedOrder ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{isAr ? "تم النسخ" : "Copied"}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{isAr ? "نسخ" : "Copy"}</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground">
            {isAr ? "الإجمالي: " : "Total: "}
            {formatPrice(order.totalCents, locale)}
          </p>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={`/track-order?order=${order.orderNumber}`}>
            <Button className="h-11 rounded-full px-7">
              {isAr ? "تتبع حالة طلبك" : "Track Your Order"}
            </Button>
          </Link>
          <a
            href={buildCustomerConfirmWhatsAppUrl({
              orderNumber: order.orderNumber,
              totalCents: order.totalCents,
              paymentMethod: order.paymentMethod,
              locale,
            })}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full border-emerald-300 bg-emerald-50 px-6 text-emerald-800 hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              <span>
                {isAr ? "تأكيد عبر واتساب المتجر" : "Confirm on WhatsApp"}
              </span>
            </Button>
          </a>
          <Link href="/shop">
            <Button variant="outline" className="h-11 rounded-full px-7">
              {isAr ? "متابعة التسوق" : "Continue Shopping"}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Empty Cart Guard
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-border bg-white p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h2 className="font-serif text-2xl font-medium">
          {isAr ? "حقيبة التسوق فارغة" : "Your Bag is Empty"}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {isAr
            ? "أضف عطراً واحداً على الأقل للمتابعة إلى إتمام الطلب."
            : "Add at least one fragrance before proceeding to checkout."}
        </p>
        <Link href="/shop" className="mt-6 inline-block">
          <Button className="rounded-full px-8">
            {isAr ? "الذهاب إلى المتجر" : "Go to Shop"}
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-10">
      {/* Left: Shipping + Payment Form (React 19 useActionState) */}
      <form
        action={formAction}
        className="space-y-6 rounded-3xl border border-border bg-white p-6 sm:p-8"
      >
        <input type="hidden" name="locale" value={locale} />
        <input
          type="hidden"
          name="itemsJson"
          value={JSON.stringify(
            items.map((i) => ({
              variantId: i.variantId,
              quantity: i.quantity,
            })),
          )}
        />
        <input
          type="hidden"
          name="couponCode"
          value={!couponBelowMinOrder && coupon ? coupon.code : ""}
        />
        <input type="hidden" name="paymentMethod" value={paymentMethod} />
        <input type="hidden" name="paymentReceiptUrl" value={receiptUrl} />
        <input type="hidden" name="paymentReceiptKey" value={receiptKey} />

        <div>
          <h2 className="font-serif text-2xl font-medium text-foreground">
            {isAr ? "بيانات التوصيل" : "Shipping Information"}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAr
              ? "لا يشترط إنشاء حساب — يمكنك الطلب مباشرة كضيف"
              : "No account required — checkout smoothly as a guest"}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="co-name">
              {isAr ? "الاسم الكامل" : "Full Name"}
            </Label>
            <Input
              id="co-name"
              name="customerName"
              required
              placeholder={isAr ? "الاسم الثلاثي" : "Your full name"}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-phone">
              {isAr ? "رقم الهاتف (واتساب)" : "Phone / WhatsApp"}
            </Label>
            <Input
              id="co-phone"
              name="customerPhone"
              type="tel"
              dir="ltr"
              required
              placeholder="+218 9X-XXXXXXX"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-email">
              {isAr ? "البريد الإلكتروني" : "Email Address"}
            </Label>
            <Input
              id="co-email"
              name="customerEmail"
              type="email"
              dir="ltr"
              required
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-city">{isAr ? "المدينة" : "City"}</Label>
            <select
              id="co-city"
              name="shippingCity"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            >
              {SHIPPING_CITIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {isAr ? c.labelAr : c.labelEn} (
                  {formatPrice(c.shippingCents, locale)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <input type="hidden" name="shippingCountry" value="Libya" />

        <div className="space-y-1.5">
          <Label htmlFor="co-address">
            {isAr ? "العنوان التفصيلي" : "Delivery Address"}
          </Label>
          <Input
            id="co-address"
            name="shippingAddress"
            required
            placeholder={
              isAr
                ? "المنطقة، الشارع، أقرب نقطة دالة..."
                : "District, street, nearest landmark..."
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="co-notes">
            {isAr
              ? "ملاحظات إضافية (اختياري)"
              : "Order / Gift Notes (Optional)"}
          </Label>
          <Input
            id="co-notes"
            name="shippingNotes"
            placeholder={
              isAr
                ? "مثال: أضف بطاقة إهداء باسم..."
                : "e.g. Include a gift card message..."
            }
          />
        </div>

        {/* Payment Method Selection */}
        <div className="space-y-3 border-t border-border pt-6">
          <h2 className="font-serif text-2xl font-medium text-foreground">
            {isAr ? "طريقة الدفع" : "Payment Method"}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod("cod")}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-start transition ${
                paymentMethod === "cod"
                  ? "border-primary bg-primary/[0.03] ring-1 ring-primary"
                  : "border-border hover:border-gold/50"
              }`}
            >
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {isAr ? "الدفع عند الاستلام (COD)" : "Cash on Delivery"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {isAr
                    ? "ادفع نقداً للمندوب عند استلام العطر"
                    : "Pay cash in person upon delivery"}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod("bank_transfer")}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-start transition ${
                paymentMethod === "bank_transfer"
                  ? "border-primary bg-primary/[0.03] ring-1 ring-primary"
                  : "border-border hover:border-gold/50"
              }`}
            >
              <Landmark className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {isAr ? "تحويل بنكي / محفظة" : "Bank Transfer / Wallet"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {isAr
                    ? "حوّل المبلغ وارفع صورة الإيصال للتأكيد"
                    : "Transfer & attach receipt screenshot"}
                </p>
              </div>
            </button>
          </div>

          {/* Bank Transfer Details & Direct Vercel Blob Receipt Upload */}
          {paymentMethod === "bank_transfer" && (
            <div className="space-y-4 rounded-2xl border border-gold/30 bg-accent/40 p-4">
              <div className="text-xs leading-relaxed text-foreground">
                <p className="font-semibold">
                  {isAr
                    ? "بيانات الحساب للتحويل:"
                    : "Transfer Account Details:"}
                </p>
                <p className="mt-1 text-muted-foreground">
                  {isAr
                    ? "مصرف الجمهورية / سداد / موبي كاش — اسم الحساب: دار أثر للعطور — رقم الحساب: 0123-456789-001"
                    : "Bank / Local Wallet — Account Name: Maison ATHAR — Ref: 0123-456789-001"}
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleReceiptUpload}
                className="hidden"
              />

              {receiptUrl ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg border border-border">
                      <Image
                        src={receiptPreview || receiptUrl}
                        alt="Receipt preview"
                        fill
                        unoptimized
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-emerald-700">
                        {isAr ? "تم إرفاق إيصال التحويل" : "Receipt Attached"}
                      </p>
                      <p className="text-muted-foreground">
                        {isAr
                          ? "جاهز للمراجعة من التاجر"
                          : "Ready for verification"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUploadingReceipt}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {isAr ? "تغيير" : "Replace"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isUploadingReceipt}
                      onClick={handleRemoveReceipt}
                      aria-label={isAr ? "حذف الإيصال" : "Remove receipt"}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUploadingReceipt}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-14 w-full border-dashed bg-white"
                >
                  {isUploadingReceipt ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-gold" />
                      <span>
                        {isAr ? "جاري رفع الإيصال..." : "Uploading receipt..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 text-gold" />
                      <span>
                        {isAr
                          ? "رفع صورة إيصال التحويل (حتى 3MB)"
                          : "Upload Transfer Receipt Screenshot (max 3MB)"}
                      </span>
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>

        {state.error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={isPending || isUploadingReceipt}
          className="h-12 w-full rounded-xl text-sm font-semibold"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isAr ? "جاري تأكيد الطلب..." : "Placing Order..."}</span>
            </>
          ) : (
            <span>
              {isAr
                ? `تأكيد الطلب — ${formatPrice(finalTotalCents, locale)}`
                : `Confirm Order — ${formatPrice(finalTotalCents, locale)}`}
            </span>
          )}
        </Button>
      </form>

      {/* Right: Sticky Order Summary */}
      <aside className="rounded-3xl border border-border bg-white p-6 lg:sticky lg:top-24">
        <h2 className="font-serif text-xl font-medium text-foreground">
          {isAr ? "ملخص الطلب" : "Order Summary"}
        </h2>

        <div className="mt-4 divide-y divide-border">
          {items.map((item) => (
            <div key={item.variantId} className="flex items-center gap-3 py-3">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                <Image
                  src={item.imageUrl}
                  alt={isAr ? item.nameAr : item.nameEn}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {isAr ? item.nameAr : item.nameEn}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isAr ? item.variantLabelAr : item.variantLabelEn} ×{" "}
                  {item.quantity}
                </p>
              </div>
              <p className="text-sm font-semibold">
                {formatPrice(item.priceCents * item.quantity, locale)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>{isAr ? "المجموع الفرعي" : "Subtotal"}</span>
            <span>{formatPrice(subtotalCents, locale)}</span>
          </div>

          {discountCents > 0 ? (
            <div className="flex justify-between text-emerald-700">
              <span>
                {isAr ? "الخصم" : "Discount"} ({coupon?.code})
              </span>
              <span>-{formatPrice(discountCents, locale)}</span>
            </div>
          ) : coupon && couponBelowMinOrder ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {isAr
                ? `الكوبون (${coupon.code}) يتطلب حداً أدنى ${formatPrice(coupon.minOrderCents ?? 0, locale)} لتفعيله`
                : `Coupon (${coupon.code}) requires a minimum order of ${formatPrice(coupon.minOrderCents ?? 0, locale)}`}
            </p>
          ) : null}

          <div className="flex justify-between text-muted-foreground">
            <span>{isAr ? "التوصيل" : "Shipping"}</span>
            <span>
              {shippingCents === 0
                ? isAr
                  ? "مجاني"
                  : "Complimentary"
                : formatPrice(shippingCents, locale)}
            </span>
          </div>

          {afterDiscount < FREE_SHIPPING_THRESHOLD_CENTS && (
            <p className="rounded-lg bg-accent/60 px-3 py-2 text-[11px] text-accent-foreground">
              {isAr
                ? `التوصيل مجاني للطلبات فوق ${formatPrice(FREE_SHIPPING_THRESHOLD_CENTS, locale)}`
                : `Complimentary shipping on orders over ${formatPrice(FREE_SHIPPING_THRESHOLD_CENTS, locale)}`}
            </p>
          )}

          <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-foreground">
            <span>{isAr ? "الإجمالي النهائي" : "Total"}</span>
            <span>{formatPrice(finalTotalCents, locale)}</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
