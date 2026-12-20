"use server";

import { revalidatePath, updateTag } from "next/cache";
import { and, asc, desc, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  coupons,
  orderItems,
  orders,
  productImages,
  productVariants,
  type Order,
} from "@/db/schema";

type OrderStatus = Order["status"];
type PaymentMethod = Order["paymentMethod"];
type PaymentStatus = Order["paymentStatus"];
import { getServerSession } from "@/lib/auth-guard";
import { isVercelBlobUrl } from "@/lib/blob";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { computeDiscountCents, computeShippingCents } from "@/lib/pricing";

// ============================================================================
// 1. Place Order Action (Atomic Stock Deduction + Historical Snapshot)
// ============================================================================

const checkoutItemSchema = z.object({
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(20),
});

const placeOrderSchema = z.object({
  locale: z.enum(["ar", "en"]).default("ar"),
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().email(),
  customerPhone: z.string().trim().min(7).max(30),
  shippingCountry: z.string().trim().min(2).max(60).default("Libya"),
  shippingCity: z.string().trim().min(2).max(80),
  shippingAddress: z.string().trim().min(5).max(300),
  shippingNotes: z.string().trim().max(400).optional(),
  paymentMethod: z.enum(["cod", "bank_transfer"]),
  paymentReceiptUrl: z.string().optional(),
  paymentReceiptKey: z.string().optional(),
  couponCode: z.string().trim().max(32).optional(),
  items: z.array(checkoutItemSchema).min(1),
});

export interface PlaceOrderState {
  ok?: boolean;
  error?: string;
  order?: {
    orderNumber: string;
    totalCents: number;
    paymentMethod: PaymentMethod;
    customerPhone: string;
  };
}

function generateOrderNumber(): string {
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `ATH-${randomPart}`;
}

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export async function placeOrderAction(
  _prevState: PlaceOrderState,
  formData: FormData,
): Promise<PlaceOrderState> {
  const rawLocale = formData.get("locale") === "en" ? "en" : "ar";
  const isAr = rawLocale === "ar";

  let parsedItems: unknown = [];
  try {
    parsedItems = JSON.parse(String(formData.get("itemsJson") ?? "[]"));
  } catch {
    return {
      ok: false,
      error: isAr ? "بيانات السلة غير صالحة" : "Invalid cart data",
    };
  }

  const parsed = placeOrderSchema.safeParse({
    locale: rawLocale,
    customerName: formData.get("customerName"),
    customerEmail: formData.get("customerEmail"),
    customerPhone: formData.get("customerPhone"),
    shippingCountry: formData.get("shippingCountry") || "Libya",
    shippingCity: formData.get("shippingCity"),
    shippingAddress: formData.get("shippingAddress"),
    shippingNotes: formData.get("shippingNotes") || undefined,
    paymentMethod: formData.get("paymentMethod"),
    paymentReceiptUrl: formData.get("paymentReceiptUrl") || undefined,
    paymentReceiptKey: formData.get("paymentReceiptKey") || undefined,
    couponCode: formData.get("couponCode") || undefined,
    items: parsedItems,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: isAr
        ? "يرجى التأكد من ملء جميع الحقول المطلوبة بشكل صحيح"
        : "Please complete all required shipping fields accurately",
    };
  }

  const data = parsed.data;

  // Enforce bank transfer receipt image when customer chooses bank_transfer
  if (data.paymentMethod === "bank_transfer") {
    const validProxyUrl =
      Boolean(data.paymentReceiptUrl) &&
      data.paymentReceiptUrl!.startsWith("/api/blob/receipts/");
    const validBlobKey =
      Boolean(data.paymentReceiptKey) &&
      isVercelBlobUrl(data.paymentReceiptKey!);

    if (!validProxyUrl || !validBlobKey) {
      return {
        ok: false,
        error: isAr
          ? "يرجى رفع صورة إيصال التحويل البنكي لإتمام الطلب"
          : "Please upload your bank transfer receipt screenshot",
      };
    }
  }

  // Optional: attach logged-in userId if customer is signed in (guests stay null)
  let sessionUserId: string | null = null;
  try {
    const session = await getServerSession();
    sessionUserId = session?.user.id ?? null;
  } catch {
    sessionUserId = null;
  }

  try {
    const createdOrder = await db.transaction(async (tx) => {
      let subtotalCents = 0;
      const touchedSlugs = new Set<string>();
      const snapshotItems: {
        productId: number;
        variantId: number;
        productNameAr: string;
        productNameEn: string;
        variantLabelAr: string;
        variantLabelEn: string;
        sku: string;
        imageUrl: string | null;
        unitPriceCents: number;
        quantity: number;
        lineTotalCents: number;
      }[] = [];

      // 1. Atomic stock deduction + authoritative DB price lookup per variant
      for (const item of data.items) {
        const variantRow = await tx.query.productVariants.findFirst({
          where: and(
            eq(productVariants.id, item.variantId),
            eq(productVariants.isActive, true),
          ),
          with: {
            product: {
              with: {
                images: {
                  orderBy: [
                    desc(productImages.isPrimary),
                    asc(productImages.sortOrder),
                  ],
                  limit: 1,
                },
              },
            },
          },
        });

        if (!variantRow || !variantRow.product || !variantRow.product.isActive) {
          throw new Error(
            isAr
              ? "أحد المنتجات المختارة لم يعد متاحاً"
              : "One of the selected fragrances is no longer available",
          );
        }

        // ATOMIC UPDATE: prevents two concurrent buyers from overselling the last bottle!
        const deducted = await tx
          .update(productVariants)
          .set({
            stock: sql`${productVariants.stock} - ${item.quantity}`,
          })
          .where(
            and(
              eq(productVariants.id, item.variantId),
              eq(productVariants.isActive, true),
              gte(productVariants.stock, item.quantity),
            ),
          )
          .returning({ id: productVariants.id });

        if (deducted.length === 0) {
          const title = isAr
            ? `${variantRow.product.nameAr} (${variantRow.labelAr})`
            : `${variantRow.product.nameEn} (${variantRow.labelEn})`;
          throw new Error(
            isAr
              ? `الكمية المطلوبة غير متوفرة حالياً لـ ${title} (المتبقي: ${variantRow.stock})`
              : `Insufficient stock for ${title} (remaining: ${variantRow.stock})`,
          );
        }

        const lineTotalCents = variantRow.priceCents * item.quantity;
        subtotalCents += lineTotalCents;
        touchedSlugs.add(variantRow.product.slug);

        snapshotItems.push({
          productId: variantRow.product.id,
          variantId: variantRow.id,
          productNameAr: variantRow.product.nameAr,
          productNameEn: variantRow.product.nameEn,
          variantLabelAr: variantRow.labelAr,
          variantLabelEn: variantRow.labelEn,
          sku: variantRow.sku,
          imageUrl: variantRow.product.images[0]?.url ?? null,
          unitPriceCents: variantRow.priceCents,
          quantity: item.quantity,
          lineTotalCents,
        });
      }

      // 2. Re-validate coupon strictly inside the transaction + atomic usage increment
      let couponId: number | null = null;
      let couponCodeSnapshot: string | null = null;
      let discountCents = 0;

      if (data.couponCode) {
        const normalizedCode = data.couponCode.trim().toUpperCase();
        const foundCoupon = await tx
          .select()
          .from(coupons)
          .where(eq(coupons.code, normalizedCode))
          .limit(1);

        const c = foundCoupon[0];
        const now = new Date();
        if (
          c &&
          c.isActive &&
          (!c.startsAt || now >= c.startsAt) &&
          (!c.expiresAt || now <= c.expiresAt) &&
          subtotalCents >= c.minOrderCents
        ) {
          const incremented = await tx
            .update(coupons)
            .set({ usedCount: sql`${coupons.usedCount} + 1` })
            .where(
              and(
                eq(coupons.id, c.id),
                or(
                  isNull(coupons.maxUses),
                  lt(coupons.usedCount, coupons.maxUses),
                ),
              ),
            )
            .returning({ id: coupons.id });

          if (incremented.length > 0) {
            couponId = c.id;
            couponCodeSnapshot = c.code;
            discountCents = computeDiscountCents({
              type: c.type,
              value: c.value,
              subtotalCents,
              maxDiscountCents: c.maxDiscountCents,
            });
          }
        }
      }

      // 3. Authoritative shipping & total calculation
      const shippingCents = computeShippingCents(
        data.shippingCity,
        subtotalCents - discountCents,
      );
      const totalCents = Math.max(
        0,
        subtotalCents - discountCents + shippingCents,
      );

      const orderNumber = generateOrderNumber();

      // 4. Insert Order + Snapshot Order Items
      const [insertedOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: sessionUserId,
          customerName: data.customerName,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          shippingCountry: data.shippingCountry,
          shippingCity: data.shippingCity,
          shippingAddress: data.shippingAddress,
          shippingNotes: data.shippingNotes ?? null,
          currency: "USD",
          subtotalCents,
          discountCents,
          shippingCents,
          totalCents,
          couponId,
          couponCodeSnapshot,
          paymentMethod: data.paymentMethod,
          paymentStatus: "unpaid",
          status: "pending",
          paymentReceiptUrl:
            data.paymentMethod === "bank_transfer"
              ? (data.paymentReceiptUrl ?? null)
              : null,
          paymentReceiptKey:
            data.paymentMethod === "bank_transfer"
              ? (data.paymentReceiptKey ?? null)
              : null,
        })
        .returning({
          id: orders.id,
          orderNumber: orders.orderNumber,
          totalCents: orders.totalCents,
          paymentMethod: orders.paymentMethod,
          customerPhone: orders.customerPhone,
        });

      await tx.insert(orderItems).values(
        snapshotItems.map((item) => ({
          ...item,
          orderId: insertedOrder.id,
        })),
      );

      return {
        order: insertedOrder,
        touchedSlugs: Array.from(touchedSlugs),
      };
    });

    // Immediately invalidate cached catalog stock so other shoppers see exact stock!
    updateTag(CACHE_TAGS.products);
    for (const slug of createdOrder.touchedSlugs) {
      updateTag(CACHE_TAGS.product(slug));
    }
    revalidatePath("/ar/admin");
    revalidatePath("/en/admin");
    revalidatePath("/ar/admin/orders");
    revalidatePath("/en/admin/orders");

    return {
      ok: true,
      order: {
        orderNumber: createdOrder.order.orderNumber,
        totalCents: createdOrder.order.totalCents,
        paymentMethod: createdOrder.order.paymentMethod,
        customerPhone: createdOrder.order.customerPhone,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : isAr
            ? "تعذّر إتمام الطلب. يرجى المحاولة مجدداً."
            : "Failed to place order. Please try again.",
    };
  }
}

// ============================================================================
// 2. Track Order Action (Verified by Order Number + Customer Phone)
// ============================================================================

export interface TrackedOrderResult {
  orderNumber: string;
  customerName: string;
  shippingCity: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  couponCodeSnapshot: string | null;
  createdAt: string;
  items: {
    id: number;
    productNameAr: string;
    productNameEn: string;
    variantLabelAr: string;
    variantLabelEn: string;
    imageUrl: string | null;
    quantity: number;
    lineTotalCents: number;
  }[];
}

export interface TrackOrderState {
  error?: string;
  order?: TrackedOrderResult;
}

export async function trackOrderAction(
  _prevState: TrackOrderState,
  formData: FormData,
): Promise<TrackOrderState> {
  const isAr = formData.get("locale") !== "en";
  const orderNumber = String(formData.get("orderNumber") ?? "")
    .trim()
    .toUpperCase();
  const phoneInput = String(formData.get("phone") ?? "").trim();

  if (!orderNumber || !phoneInput) {
    return {
      error: isAr
        ? "يرجى إدخال رقم الطلب المرجعي ورقم الهاتف"
        : "Please enter both order reference number and phone number",
    };
  }

  const found = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, orderNumber),
    with: {
      items: true,
    },
  });

  if (!found) {
    return {
      error: isAr
        ? "لم نجد طلباً بهذا الرقم المرجعي"
        : "No order found with this reference number",
    };
  }

  // Privacy guard: verify last 7 digits of phone match to prevent order snooping
  const savedDigits = normalizePhone(found.customerPhone);
  const inputDigits = normalizePhone(phoneInput);
  const matches =
    inputDigits.length >= 7 &&
    savedDigits.endsWith(inputDigits.slice(-7));

  if (!matches) {
    return {
      error: isAr
        ? "رقم الهاتف لا يطابق بيانات هذا الطلب"
        : "Phone number does not match this order",
    };
  }

  return {
    order: {
      orderNumber: found.orderNumber,
      customerName: found.customerName,
      shippingCity: found.shippingCity,
      paymentMethod: found.paymentMethod,
      paymentStatus: found.paymentStatus,
      status: found.status,
      subtotalCents: found.subtotalCents,
      discountCents: found.discountCents,
      shippingCents: found.shippingCents,
      totalCents: found.totalCents,
      couponCodeSnapshot: found.couponCodeSnapshot,
      createdAt: found.createdAt.toISOString(),
      items: found.items.map((item) => ({
        id: item.id,
        productNameAr: item.productNameAr,
        productNameEn: item.productNameEn,
        variantLabelAr: item.variantLabelAr,
        variantLabelEn: item.variantLabelEn,
        imageUrl: item.imageUrl,
        quantity: item.quantity,
        lineTotalCents: item.lineTotalCents,
      })),
    },
  };
}
