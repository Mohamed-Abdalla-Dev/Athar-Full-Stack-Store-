"use client";

import { useActionState } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import {
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { validateCouponAction } from "@/actions/cart";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/components/store/CartProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface CouponFormState {
  error?: string;
}

export function CartDrawer() {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";

  const {
    items,
    coupon,
    couponBelowMinOrder,
    isOpen,
    itemCount,
    subtotalCents,
    discountCents,
    totalCents,
    closeCart,
    updateQuantity,
    removeItem,
    applyCoupon,
  } = useCart();

  const [, couponFormAction, isCheckingCoupon] = useActionState(
    async (
      _prev: CouponFormState,
      formData: FormData,
    ): Promise<CouponFormState> => {
      const code = String(formData.get("couponCode") ?? "");
      const res = await validateCouponAction(code, subtotalCents, locale);

      if (!res.ok || !res.coupon) {
        toast.error(res.error ?? "Invalid coupon");
        return { error: res.error };
      }

      applyCoupon({
        code: res.coupon.code,
        type: res.coupon.type,
        value: res.coupon.value,
        minOrderCents: res.coupon.minOrderCents,
        maxDiscountCents: res.coupon.maxDiscountCents,
        discountCents: res.coupon.discountCents,
      });
      toast.success(
        isAr
          ? `تم تطبيق كود الخصم ${res.coupon.code}`
          : `Coupon ${res.coupon.code} applied`,
      );
      return {};
    },
    {},
  );

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeCart()}>
      <SheetContent
        side={isAr ? "left" : "right"}
        className="flex w-full flex-col bg-white p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border ps-6 pe-12 py-5">
          <SheetTitle className="font-serif text-2xl font-medium text-foreground">
            {isAr ? `حقيبة التسوق (${itemCount})` : `Your Bag (${itemCount})`}
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <p className="font-serif text-xl font-medium text-foreground">
              {isAr ? "حقيبة التسوق فارغة" : "Your bag is currently empty"}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {isAr
                ? "استكشف مجموعة عطور «أثر» وصناديق الهدايا الفاخرة"
                : "Discover ATHAR artisanal fragrances and curated gift boxes"}
            </p>
            <Link href="/shop" onClick={closeCart} className="mt-6">
              <Button className="rounded-full px-7">
                {isAr ? "تصفح العطور" : "Explore Collection"}
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* Scrollable Cart Items */}
            <div className="flex-1 divide-y divide-border overflow-y-auto px-6 py-2">
              {items.map((item) => (
                <div key={item.variantId} className="flex gap-4 py-4">
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={closeCart}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted"
                  >
                    <Image
                      src={item.imageUrl}
                      alt={isAr ? item.nameAr : item.nameEn}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeCart}
                          className="block truncate font-medium text-foreground hover:text-gold"
                        >
                          {isAr ? item.nameAr : item.nameEn}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {isAr ? item.variantLabelAr : item.variantLabelEn}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold text-foreground">
                        {formatPrice(item.priceCents * item.quantity, locale)}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-border bg-background">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.variantId, item.quantity - 1)
                          }
                          aria-label={
                            isAr ? "تقليل الكمية" : "Decrease quantity"
                          }
                          className="flex h-7 w-7 cursor-pointer items-center justify-center text-muted-foreground transition hover:text-foreground"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() =>
                            updateQuantity(item.variantId, item.quantity + 1)
                          }
                          aria-label={
                            isAr ? "زيادة الكمية" : "Increase quantity"
                          }
                          className="flex h-7 w-7 cursor-pointer items-center justify-center text-muted-foreground transition hover:text-foreground disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground transition hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isAr ? "إزالة" : "Remove"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer: Coupon Form + Totals + Checkout CTA */}
            <div className="space-y-4 border-t border-border bg-background/70 px-6 py-5">
              {coupon ? (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                    couponBelowMinOrder
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-gold/40 bg-accent/60 text-accent-foreground"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <Tag className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-mono font-semibold">
                      {coupon.code}
                    </span>
                    {couponBelowMinOrder ? (
                      <span>
                        {isAr
                          ? `(الحد الأدنى ${formatPrice(coupon.minOrderCents ?? 0, locale)})`
                          : `(Min. order ${formatPrice(coupon.minOrderCents ?? 0, locale)})`}
                      </span>
                    ) : (
                      <span>(-{formatPrice(discountCents, locale)})</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => applyCoupon(null)}
                    aria-label="Remove coupon"
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <form action={couponFormAction} className="flex gap-2">
                  <Input
                    name="couponCode"
                    dir="ltr"
                    placeholder={
                      isAr
                        ? "كود الخصم (مثال: ATHAR10)"
                        : "Coupon code (e.g. ATHAR10)"
                    }
                    className="h-9 bg-white text-xs uppercase"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={isCheckingCoupon}
                    className="h-9 shrink-0 px-4 text-xs"
                  >
                    {isCheckingCoupon ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isAr ? (
                      "تطبيق"
                    ) : (
                      "Apply"
                    )}
                  </Button>
                </form>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>{isAr ? "المجموع الفرعي" : "Subtotal"}</span>
                  <span>{formatPrice(subtotalCents, locale)}</span>
                </div>
                {discountCents > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{isAr ? "الخصم" : "Discount"}</span>
                    <span>-{formatPrice(discountCents, locale)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2.5 text-base font-bold text-foreground">
                  <span>{isAr ? "الإجمالي التقديري" : "Estimated Total"}</span>
                  <span>{formatPrice(totalCents, locale)}</span>
                </div>
              </div>

              <Link href="/checkout" onClick={closeCart} className="block">
                <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                  {isAr
                    ? "إتمام الطلب (دفع عند الاستلام / تحويل بنكي)"
                    : "Proceed to Checkout (COD / Bank Transfer)"}
                </Button>
              </Link>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
