/**
 * ATHAR | أثر — Database Schema (Phase 1: Mentor Mode)
 *
 * مهمتك في المرحلة 1: بناء الجداول والعلاقات هنا بيدك!
 *
 * القواعد التي اتفقنا عليها:
 * 1. كل الأسعار والمبالغ تخزّن كـ integer بأصغر وحدة (priceCents).
 * 2. استخدم pgEnum للحالات الثابتة مثل orderStatus و paymentMethod و userRole.
 * 3. جدول orderItems يحفظ Snapshot لاسم العطر والخيار والسعر وقت الشراء.
 *
 * الجداول المطلوبة:
 * 1. categories        (الفئات: عود، عطور شرقية، صناديق هدايا...)
 * 2. products          (العطر: slug، الاسم والوصف بالعربي والإنجليزي، النوتات العطرية)
 * 3. productImages     (صور العطر المخزنة على Cloudflare R2 + الترتيب + المفتاح r2Key للحذف لاحقاً)
 * 4. productVariants   (الخيارات: 50ml / 100ml / Gift Box، السعر، المخزون، SKU)
 * 5. coupons           (أكواد الخصم: النوع percentage/fixed، القيمة، الحد الأقصى، تاريخ الانتهاء)
 * 6. orders            (الطلب: رقم مرجعي orderNumber، بيانات العميل والمدينة، طريقة الدفع، الحالة)
 * 7. orderItems        (تفاصيل الطلب + Snapshot للسعر والاسم)
 *
 * (ملاحظة: جداول Better Auth مثل user / session / account / verification
 *  يمكن توليدها لاحقاً بأمر `npx @better-auth/cli generate` أو إضافتها هنا.)
 */

import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums — الحالات والقيم الثابتة على مستوى قاعدة البيانات
// ============================================================================

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "bank_transfer",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "paid",
  "failed",
  "refunded",
]);

export const couponTypeEnum = pgEnum("coupon_type", ["percentage", "fixed"]);

// ============================================================================
// Shared Types — أنواع مساعدة لحقول JSONB
// ============================================================================

export type FragranceNotes = {
  top: { ar: string[]; en: string[] };
  heart: { ar: string[]; en: string[] };
  base: { ar: string[]; en: string[] };
};

// ============================================================================
// 1. categories — فئات العطور (عود، عطور شرقية، صناديق هدايا...)
// ============================================================================

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    descriptionAr: text("description_ar"),
    descriptionEn: text("description_en"),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("categories_slug_idx").on(table.slug)],
);

// ============================================================================
// 2. products — العطور والمنتجات
// ============================================================================

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    slug: text("slug").notNull(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    subtitleAr: text("subtitle_ar"),
    subtitleEn: text("subtitle_en"),
    descriptionAr: text("description_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    fragranceNotes: jsonb("fragrance_notes").$type<FragranceNotes>(),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("products_slug_idx").on(table.slug),
    index("products_category_id_idx").on(table.categoryId),
    index("products_is_active_idx").on(table.isActive),
  ],
);

// ============================================================================
// 3. productImages — صور العطر على Cloudflare R2
// ============================================================================

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    r2Key: text("r2_key").notNull(),
    altAr: text("alt_ar"),
    altEn: text("alt_en"),
    sortOrder: integer("sort_order").notNull().default(0),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("product_images_product_id_idx").on(table.productId)],
);

// ============================================================================
// 4. productVariants — خيارات المنتج (50ml / 100ml / Gift Box) والسعر والمخزون
// ============================================================================

export const productVariants = pgTable(
  "product_variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    labelAr: text("label_ar").notNull(),
    labelEn: text("label_en").notNull(),
    volumeMl: integer("volume_ml"),
    priceCents: integer("price_cents").notNull(),
    compareAtPriceCents: integer("compare_at_price_cents"),
    stock: integer("stock").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("product_variants_sku_idx").on(table.sku),
    index("product_variants_product_id_idx").on(table.productId),
  ],
);

// ============================================================================
// 5. coupons — أكواد الخصم
// ============================================================================

export const coupons = pgTable(
  "coupons",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    type: couponTypeEnum("type").notNull(),
    value: integer("value").notNull(),
    minOrderCents: integer("min_order_cents").notNull().default(0),
    maxDiscountCents: integer("max_discount_cents"),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("coupons_code_idx").on(table.code)],
);

// ============================================================================
// 6. orders — الطلبات
// ============================================================================

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    // نصّي (text) ليتوافق مباشرة مع user.id في Better Auth، ويقبل null للشراء كضيف
    userId: text("user_id"),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull(),
    shippingCountry: text("shipping_country").notNull(),
    shippingCity: text("shipping_city").notNull(),
    shippingAddress: text("shipping_address").notNull(),
    shippingNotes: text("shipping_notes"),
    currency: text("currency").notNull().default("SAR"),
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    shippingCents: integer("shipping_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    couponId: integer("coupon_id").references(() => coupons.id, {
      onDelete: "set null",
    }),
    couponCodeSnapshot: text("coupon_code_snapshot"),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    paymentStatus: paymentStatusEnum("payment_status")
      .notNull()
      .default("unpaid"),
    status: orderStatusEnum("status").notNull().default("pending"),
    // صورة إيصال التحويل البنكي / المحفظة (مرفوعة عبر Vercel Blob عند اختيار bank_transfer)
    paymentReceiptUrl: text("payment_receipt_url"),
    paymentReceiptKey: text("payment_receipt_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("orders_order_number_idx").on(table.orderNumber),
    index("orders_user_id_idx").on(table.userId),
    index("orders_status_idx").on(table.status),
    index("orders_created_at_idx").on(table.createdAt),
  ],
);

// ============================================================================
// 7. orderItems — تفاصيل الطلب + Snapshot للبيانات وقت الشراء
// ============================================================================

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    // Snapshot: تُحفظ كما كانت لحظة إتمام الطلب حتى لو تغيّر السعر أو حُذف المنتج لاحقاً
    productNameAr: text("product_name_ar").notNull(),
    productNameEn: text("product_name_en").notNull(),
    variantLabelAr: text("variant_label_ar").notNull(),
    variantLabelEn: text("variant_label_en").notNull(),
    sku: text("sku").notNull(),
    imageUrl: text("image_url"),
    unitPriceCents: integer("unit_price_cents").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotalCents: integer("line_total_cents").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("order_items_order_id_idx").on(table.orderId)],
);

// ============================================================================
// Relations — تعريف العلاقات لاستعلامات Drizzle Relational Queries (db.query.*)
// ============================================================================

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  images: many(productImages),
  variants: many(productVariants),
  orderItems: many(orderItems),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const productVariantsRelations = relations(
  productVariants,
  ({ one, many }) => ({
    product: one(products, {
      fields: [productVariants.productId],
      references: [products.id],
    }),
    orderItems: many(orderItems),
  }),
);

export const couponsRelations = relations(coupons, ({ many }) => ({
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  coupon: one(coupons, {
    fields: [orders.couponId],
    references: [coupons.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
  variant: one(productVariants, {
    fields: [orderItems.variantId],
    references: [productVariants.id],
  }),
}));

// ============================================================================
// Inferred Types — أنواع TypeScript المولّدة تلقائياً من الجداول
// ============================================================================

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;

export type ProductImage = typeof productImages.$inferSelect;
export type NewProductImage = typeof productImages.$inferInsert;

export type ProductVariant = typeof productVariants.$inferSelect;
export type NewProductVariant = typeof productVariants.$inferInsert;

export type Coupon = typeof coupons.$inferSelect;
export type NewCoupon = typeof coupons.$inferInsert;

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;

export * from "./auth-schema";
