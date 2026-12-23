"use server";

import { revalidatePath, updateTag } from "next/cache";
import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  categories,
  coupons,
  orders,
  productImages,
  products,
  productVariants,
  type FragranceNotes,
} from "@/db/schema";
import { AuthError, requireAdmin } from "@/lib/auth-guard";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { deleteBlobImage } from "@/lib/blob";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function handleActionError(error: unknown): ActionResult<never> {
  if (error instanceof AuthError || error instanceof BusinessRuleError) {
    return { ok: false, error: error.message };
  }
  if (error instanceof z.ZodError) {
    return {
      ok: false,
      error: error.issues[0]?.message ?? "Invalid input data",
    };
  }
  console.error("[Admin Action Error]", error);
  return { ok: false, error: "Unexpected server error. Please try again." };
}

// ============================================================================
// 1. Categories CRUD
// ============================================================================

const categorySchema = z.object({
  id: z.number().int().positive().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  nameAr: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100),
  descriptionAr: z.string().trim().max(500).optional().nullable(),
  descriptionEn: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export async function upsertCategoryAction(
  input: z.input<typeof categorySchema>,
): Promise<ActionResult<{ id: number }>> {
  try {
    await requireAdmin();
    const data = categorySchema.parse(input);

    let categoryId: number;
    if (data.id) {
      const [updated] = await db
        .update(categories)
        .set({
          slug: data.slug,
          nameAr: data.nameAr,
          nameEn: data.nameEn,
          descriptionAr: data.descriptionAr ?? null,
          descriptionEn: data.descriptionEn ?? null,
          sortOrder: data.sortOrder,
          isActive: data.isActive,
        })
        .where(eq(categories.id, data.id))
        .returning({ id: categories.id });
      categoryId = updated.id;
    } else {
      const [created] = await db
        .insert(categories)
        .values({
          slug: data.slug,
          nameAr: data.nameAr,
          nameEn: data.nameEn,
          descriptionAr: data.descriptionAr ?? null,
          descriptionEn: data.descriptionEn ?? null,
          sortOrder: data.sortOrder,
          isActive: data.isActive,
        })
        .returning({ id: categories.id });
      categoryId = created.id;
    }

    // Immediate read-your-own-writes cache invalidation + client router cache refresh
    updateTag(CACHE_TAGS.categories);
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/ar/shop");
    revalidatePath("/en/shop");
    revalidatePath("/ar/admin/categories");
    revalidatePath("/en/admin/categories");

    return { ok: true, data: { id: categoryId } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteCategoryAction(
  categoryId: number,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    await db.delete(categories).where(eq(categories.id, categoryId));

    updateTag(CACHE_TAGS.categories);
    updateTag(CACHE_TAGS.products);
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/ar/shop");
    revalidatePath("/en/shop");
    revalidatePath("/ar/admin/categories");
    revalidatePath("/en/admin/categories");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 2. Products + Variants + Vercel Blob Images CRUD (Transactional!)
// ============================================================================

const variantInputSchema = z.object({
  id: z.number().int().positive().optional(),
  sku: z.string().trim().min(2).max(60),
  labelAr: z.string().trim().min(1).max(80),
  labelEn: z.string().trim().min(1).max(80),
  volumeMl: z.number().int().positive().nullable().optional(),
  priceCents: z.number().int().positive(),
  compareAtPriceCents: z.number().int().positive().nullable().optional(),
  stock: z.number().int().min(0),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const imageInputSchema = z.object({
  url: z.string().min(1),
  r2Key: z.string().min(1),
  altAr: z.string().optional(),
  altEn: z.string().optional(),
  isPrimary: z.boolean().default(false),
});

const productUpsertSchema = z.object({
  id: z.number().int().positive().optional(),
  categoryId: z.number().int().positive().nullable(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  subtitleAr: z.string().trim().max(160).optional().nullable(),
  subtitleEn: z.string().trim().max(160).optional().nullable(),
  descriptionAr: z.string().trim().min(10).max(3000),
  descriptionEn: z.string().trim().min(10).max(3000),
  fragranceNotes: z
    .object({
      top: z.object({ ar: z.array(z.string()), en: z.array(z.string()) }),
      heart: z.object({ ar: z.array(z.string()), en: z.array(z.string()) }),
      base: z.object({ ar: z.array(z.string()), en: z.array(z.string()) }),
    })
    .nullable()
    .optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  images: z.array(imageInputSchema).min(1, "Add at least one product image"),
  variants: z.array(variantInputSchema).min(1, "Add at least one variant"),
});

export type ProductUpsertInput = z.input<typeof productUpsertSchema>;

export async function upsertProductAction(
  input: ProductUpsertInput,
): Promise<ActionResult<{ id: number; slug: string }>> {
  try {
    await requireAdmin();
    const data = productUpsertSchema.parse(input);

    // Ensure exactly one primary image & one default variant
    const normalizedImages = data.images.map((img, index) => ({
      ...img,
      sortOrder: index,
      isPrimary:
        data.images.some((i) => i.isPrimary) ? img.isPrimary : index === 0,
    }));

    const normalizedVariants = data.variants.map((v, index) => ({
      ...v,
      isDefault:
        data.variants.some((item) => item.isDefault)
          ? v.isDefault
          : index === 0,
    }));

    const result = await db.transaction(async (tx) => {
      let productId: number;
      let oldSlug: string | null = null;

      if (data.id) {
        const existing = await tx
          .select({ slug: products.slug })
          .from(products)
          .where(eq(products.id, data.id))
          .limit(1);
        oldSlug = existing[0]?.slug ?? null;

        const [updated] = await tx
          .update(products)
          .set({
            categoryId: data.categoryId,
            slug: data.slug,
            nameAr: data.nameAr,
            nameEn: data.nameEn,
            subtitleAr: data.subtitleAr ?? null,
            subtitleEn: data.subtitleEn ?? null,
            descriptionAr: data.descriptionAr,
            descriptionEn: data.descriptionEn,
            fragranceNotes: (data.fragranceNotes ?? null) as FragranceNotes | null,
            isFeatured: data.isFeatured,
            isActive: data.isActive,
          })
          .where(eq(products.id, data.id))
          .returning({ id: products.id });

        if (!updated) {
          throw new BusinessRuleError("Product not found");
        }

        productId = updated.id;

        // Replace images list
        await tx
          .delete(productImages)
          .where(eq(productImages.productId, productId));

        // Update existing variants in place (preserving order_items FK links) or insert new ones
        const existingVariants = await tx
          .select({ id: productVariants.id })
          .from(productVariants)
          .where(eq(productVariants.productId, productId));

        const keptIds = new Set(
          normalizedVariants.map((v) => v.id).filter(Boolean) as number[],
        );

        for (const existingVar of existingVariants) {
          if (!keptIds.has(existingVar.id)) {
            await tx
              .delete(productVariants)
              .where(eq(productVariants.id, existingVar.id));
          }
        }

        for (const variant of normalizedVariants) {
          if (variant.id) {
            await tx
              .update(productVariants)
              .set({
                sku: variant.sku,
                labelAr: variant.labelAr,
                labelEn: variant.labelEn,
                volumeMl: variant.volumeMl ?? null,
                priceCents: variant.priceCents,
                compareAtPriceCents: variant.compareAtPriceCents ?? null,
                stock: variant.stock,
                isDefault: variant.isDefault,
                isActive: variant.isActive,
              })
              .where(eq(productVariants.id, variant.id));
          } else {
            await tx.insert(productVariants).values({
              productId,
              sku: variant.sku,
              labelAr: variant.labelAr,
              labelEn: variant.labelEn,
              volumeMl: variant.volumeMl ?? null,
              priceCents: variant.priceCents,
              compareAtPriceCents: variant.compareAtPriceCents ?? null,
              stock: variant.stock,
              isDefault: variant.isDefault,
              isActive: variant.isActive,
            });
          }
        }
      } else {
        const [created] = await tx
          .insert(products)
          .values({
            categoryId: data.categoryId,
            slug: data.slug,
            nameAr: data.nameAr,
            nameEn: data.nameEn,
            subtitleAr: data.subtitleAr ?? null,
            subtitleEn: data.subtitleEn ?? null,
            descriptionAr: data.descriptionAr,
            descriptionEn: data.descriptionEn,
            fragranceNotes: (data.fragranceNotes ?? null) as FragranceNotes | null,
            isFeatured: data.isFeatured,
            isActive: data.isActive,
          })
          .returning({ id: products.id });

        productId = created.id;

        await tx.insert(productVariants).values(
          normalizedVariants.map((variant) => ({
            productId,
            sku: variant.sku,
            labelAr: variant.labelAr,
            labelEn: variant.labelEn,
            volumeMl: variant.volumeMl ?? null,
            priceCents: variant.priceCents,
            compareAtPriceCents: variant.compareAtPriceCents ?? null,
            stock: variant.stock,
            isDefault: variant.isDefault,
            isActive: variant.isActive,
          })),
        );
      }

      await tx.insert(productImages).values(
        normalizedImages.map((img) => ({
          productId,
          url: img.url,
          r2Key: img.r2Key,
          altAr: img.altAr ?? data.nameAr,
          altEn: img.altEn ?? data.nameEn,
          sortOrder: img.sortOrder,
          isPrimary: img.isPrimary,
        })),
      );

      return { id: productId, slug: data.slug, oldSlug };
    });

    updateTag(CACHE_TAGS.products);
    updateTag(CACHE_TAGS.product(result.slug));
    if (result.oldSlug && result.oldSlug !== result.slug) {
      updateTag(CACHE_TAGS.product(result.oldSlug));
    }
    // Invalidate storefront + admin routes so Next.js Client Router Cache refreshes immediately
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/ar/shop");
    revalidatePath("/en/shop");
    revalidatePath("/ar/admin");
    revalidatePath("/en/admin");
    revalidatePath("/ar/admin/products");
    revalidatePath("/en/admin/products");

    return { ok: true, data: { id: result.id, slug: result.slug } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteProductAction(
  productId: number,
): Promise<ActionResult> {
  try {
    await requireAdmin();

    const target = await db.query.products.findFirst({
      where: eq(products.id, productId),
      with: { images: true },
    });

    if (!target) {
      return { ok: false, error: "Product not found" };
    }

    await db.delete(products).where(eq(products.id, productId));

    // Clean up real Vercel Blob images in best-effort mode (r2Key holds private Blob URL)
    await Promise.allSettled(
      target.images.map((img) =>
        deleteBlobImage(
          img.r2Key.startsWith("https://") ? img.r2Key : img.url,
        ),
      ),
    );

    updateTag(CACHE_TAGS.products);
    updateTag(CACHE_TAGS.product(target.slug));
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/ar/shop");
    revalidatePath("/en/shop");
    revalidatePath("/ar/admin");
    revalidatePath("/en/admin");
    revalidatePath("/ar/admin/products");
    revalidatePath("/en/admin/products");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 3. Coupons CRUD
// ============================================================================

const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .transform((v) => v.toUpperCase()),
  type: z.enum(["percentage", "fixed"]),
  value: z.number().int().positive(),
  minOrderCents: z.number().int().min(0).default(0),
  maxDiscountCents: z.number().int().positive().nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export async function createCouponAction(
  input: z.input<typeof createCouponSchema>,
): Promise<ActionResult<{ id: number }>> {
  try {
    await requireAdmin();
    const data = createCouponSchema.parse(input);

    if (data.type === "percentage" && data.value > 100) {
      return { ok: false, error: "Percentage discount cannot exceed 100%" };
    }

    const [created] = await db
      .insert(coupons)
      .values({
        code: data.code,
        type: data.type,
        value: data.value,
        minOrderCents: data.minOrderCents,
        maxDiscountCents: data.maxDiscountCents ?? null,
        maxUses: data.maxUses ?? null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        isActive: true,
      })
      .returning({ id: coupons.id });

    revalidatePath("/ar/admin/coupons");
    revalidatePath("/en/admin/coupons");

    return { ok: true, data: { id: created.id } };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function toggleCouponAction(
  couponId: number,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    await db
      .update(coupons)
      .set({ isActive })
      .where(eq(coupons.id, couponId));

    revalidatePath("/ar/admin/coupons");
    revalidatePath("/en/admin/coupons");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deleteCouponAction(
  couponId: number,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    await db.delete(coupons).where(eq(coupons.id, couponId));

    revalidatePath("/ar/admin/coupons");
    revalidatePath("/en/admin/coupons");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

// ============================================================================
// 4. Orders Status Pipeline Action
// ============================================================================

const updateOrderStatusSchema = z.object({
  orderId: z.number().int().positive(),
  status: z.enum([
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "refunded",
  ]),
});

const TERMINAL_ORDER_STATUSES = new Set(["cancelled", "refunded"]);

export async function updateOrderStatusAction(
  input: z.input<typeof updateOrderStatusSchema>,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    const { orderId, status } = updateOrderStatusSchema.parse(input);

    const outcome = await db.transaction(async (tx) => {
      const existing = await tx.query.orders.findFirst({
        where: eq(orders.id, orderId),
        with: {
          items: true,
        },
      });

      if (!existing) {
        throw new BusinessRuleError("Order not found");
      }

      const wasTerminal = TERMINAL_ORDER_STATUSES.has(existing.status);
      const willBeTerminal = TERMINAL_ORDER_STATUSES.has(status);
      let stockChanged = false;
      let couponChanged = false;

      if (!wasTerminal && willBeTerminal) {
        // Active -> Cancelled/Refunded: restore inventory & release coupon usage
        for (const item of existing.items) {
          if (item.variantId !== null) {
            await tx
              .update(productVariants)
              .set({
                stock: sql`${productVariants.stock} + ${item.quantity}`,
              })
              .where(eq(productVariants.id, item.variantId));
            stockChanged = true;
          }
        }

        if (existing.couponId !== null) {
          await tx
            .update(coupons)
            .set({
              usedCount: sql`GREATEST(0, ${coupons.usedCount} - 1)`,
            })
            .where(eq(coupons.id, existing.couponId));
          couponChanged = true;
        }
      } else if (wasTerminal && !willBeTerminal) {
        // Cancelled/Refunded -> Re-activated: re-deduct inventory atomically
        for (const item of existing.items) {
          if (item.variantId !== null) {
            const deducted = await tx
              .update(productVariants)
              .set({
                stock: sql`${productVariants.stock} - ${item.quantity}`,
              })
              .where(
                and(
                  eq(productVariants.id, item.variantId),
                  gte(productVariants.stock, item.quantity),
                ),
              )
              .returning({ id: productVariants.id });

            if (deducted.length === 0) {
              throw new BusinessRuleError(
                `Insufficient stock to reactivate order (${item.productNameEn} — ${item.variantLabelEn})`,
              );
            }
            stockChanged = true;
          }
        }

        if (existing.couponId !== null) {
          await tx
            .update(coupons)
            .set({
              usedCount: sql`${coupons.usedCount} + 1`,
            })
            .where(eq(coupons.id, existing.couponId));
          couponChanged = true;
        }
      }

      // Business rule: When a Cash-on-Delivery order is marked Delivered, mark it Paid automatically!
      const nextPaymentStatus =
        existing.paymentMethod === "cod" && status === "delivered"
          ? "paid"
          : status === "refunded"
            ? "refunded"
            : existing.paymentStatus;

      await tx
        .update(orders)
        .set({
          status,
          paymentStatus: nextPaymentStatus,
        })
        .where(eq(orders.id, orderId));

      return { stockChanged, couponChanged };
    });

    if (outcome.stockChanged) {
      updateTag(CACHE_TAGS.products);
      revalidatePath("/ar");
      revalidatePath("/en");
      revalidatePath("/ar/shop");
      revalidatePath("/en/shop");
      revalidatePath("/ar/admin/products");
      revalidatePath("/en/admin/products");
    }

    if (outcome.couponChanged) {
      revalidatePath("/ar/admin/coupons");
      revalidatePath("/en/admin/coupons");
    }

    revalidatePath("/ar/admin");
    revalidatePath("/en/admin");
    revalidatePath("/ar/admin/orders");
    revalidatePath("/en/admin/orders");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function confirmBankPaymentAction(
  orderId: number,
): Promise<ActionResult> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({
        id: orders.id,
        status: orders.status,
      })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!existing) {
      return { ok: false, error: "Order not found" };
    }

    if (TERMINAL_ORDER_STATUSES.has(existing.status)) {
      return {
        ok: false,
        error: "Cannot confirm payment for a cancelled or refunded order",
      };
    }

    // Only advance pending -> confirmed; never downgrade processing/shipped/delivered orders!
    const nextStatus =
      existing.status === "pending" ? "confirmed" : existing.status;

    await db
      .update(orders)
      .set({
        paymentStatus: "paid",
        status: nextStatus,
      })
      .where(eq(orders.id, orderId));

    revalidatePath("/ar/admin");
    revalidatePath("/en/admin");
    revalidatePath("/ar/admin/orders");
    revalidatePath("/en/admin/orders");

    return { ok: true };
  } catch (error) {
    return handleActionError(error);
  }
}
