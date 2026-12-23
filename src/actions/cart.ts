"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { computeDiscountCents } from "@/lib/pricing";

export interface CouponValidationResult {
  ok: boolean;
  error?: string;
  coupon?: {
    id: number;
    code: string;
    type: "percentage" | "fixed";
    value: number;
    minOrderCents: number;
    maxDiscountCents: number | null;
    discountCents: number;
  };
}

export async function validateCouponAction(
  rawCode: string,
  subtotalCents: number,
  locale: "ar" | "en" = "ar",
): Promise<CouponValidationResult> {
  const isAr = locale === "ar";
  const code = rawCode.trim().toUpperCase();

  if (!code) {
    return {
      ok: false,
      error: isAr ? "يرجى إدخال كود الخصم" : "Please enter a coupon code",
    };
  }

  const found = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, code))
    .limit(1);

  const coupon = found[0];
  if (!coupon || !coupon.isActive) {
    return {
      ok: false,
      error: isAr ? "كود الخصم غير صحيح أو غير مفعّل" : "Invalid or inactive coupon",
    };
  }

  const now = new Date();
  if (coupon.startsAt && now < coupon.startsAt) {
    return {
      ok: false,
      error: isAr ? "هذا الكوبون لم يبدأ بعد" : "This coupon is not active yet",
    };
  }

  if (coupon.expiresAt && now > coupon.expiresAt) {
    return {
      ok: false,
      error: isAr ? "انتهت صلاحية كود الخصم" : "This coupon has expired",
    };
  }

  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return {
      ok: false,
      error: isAr
        ? "تم استنفاد الحد الأقصى لاستخدام هذا الكوبون"
        : "This coupon has reached its usage limit",
    };
  }

  if (subtotalCents < coupon.minOrderCents) {
    const minDollars = (coupon.minOrderCents / 100).toFixed(0);
    return {
      ok: false,
      error: isAr
        ? `الحد الأدنى لتفعيل الكوبون هو $${minDollars}`
        : `Minimum order of $${minDollars} required for this coupon`,
    };
  }

  const discountCents = computeDiscountCents({
    type: coupon.type,
    value: coupon.value,
    subtotalCents,
    maxDiscountCents: coupon.maxDiscountCents,
  });

  return {
    ok: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      minOrderCents: coupon.minOrderCents,
      maxDiscountCents: coupon.maxDiscountCents,
      discountCents,
    },
  };
}
