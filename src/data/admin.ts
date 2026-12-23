import { and, asc, desc, eq, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  coupons,
  orders,
  productImages,
  products,
  productVariants,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth-guard";

const LOW_STOCK_THRESHOLD = 5;

/**
 * Live (uncached) overview metrics for /admin.
 * Always called inside a <Suspense> boundary after `requireAdmin()`.
 */
export async function getAdminOverviewStats() {
  await requireAdmin();

  const [allOrders, rawLowStockVariants, productRows] = await Promise.all([
    db.query.orders.findMany({
      orderBy: [desc(orders.createdAt)],
      with: { items: true },
    }),
    db.query.productVariants.findMany({
      where: and(
        eq(productVariants.isActive, true),
        lte(productVariants.stock, LOW_STOCK_THRESHOLD),
      ),
      orderBy: [asc(productVariants.stock)],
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
    }),
    db.select({ id: products.id, isActive: products.isActive }).from(products),
  ]);

  // Only alert on active variants belonging to active products; keep exact total count before slicing!
  const activeLowStockVariants = rawLowStockVariants.filter(
    (variant) => variant.product?.isActive,
  );

  const validOrders = allOrders.filter(
    (o) => o.status !== "cancelled" && o.status !== "refunded",
  );

  const totalRevenueCents = validOrders.reduce(
    (sum, o) => sum + o.totalCents,
    0,
  );

  const activeOrdersCount = allOrders.filter(
    (o) =>
      o.status === "pending" ||
      o.status === "confirmed" ||
      o.status === "processing" ||
      o.status === "shipped",
  ).length;

  // Group last 6 months revenue in exact cents first, then convert to whole dollars
  const now = new Date();
  const monthlyMap = new Map<
    string,
    { month: string; revenueCents: number; orders: number }
  >();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "short" });
    monthlyMap.set(key, { month: label, revenueCents: 0, orders: 0 });
  }

  for (const order of validOrders) {
    const d = new Date(order.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthlyMap.get(key);
    if (bucket) {
      bucket.revenueCents += order.totalCents;
      bucket.orders += 1;
    }
  }

  return {
    totalRevenueCents,
    totalOrdersCount: allOrders.length,
    activeOrdersCount,
    activeProductsCount: productRows.filter((p) => p.isActive).length,
    lowStockCount: activeLowStockVariants.length,
    lowStockVariants: activeLowStockVariants.slice(0, 6),
    recentOrders: allOrders.slice(0, 8),
    monthlyRevenue: Array.from(monthlyMap.values()).map((bucket) => ({
      month: bucket.month,
      revenue: Math.round(bucket.revenueCents / 100),
      orders: bucket.orders,
    })),
  };
}

export async function getAdminProducts() {
  await requireAdmin();

  return db.query.products.findMany({
    orderBy: [desc(products.createdAt)],
    with: {
      category: true,
      images: {
        orderBy: [desc(productImages.isPrimary), asc(productImages.sortOrder)],
      },
      variants: {
        orderBy: [asc(productVariants.priceCents)],
      },
    },
  });
}

export async function getAdminCategories() {
  await requireAdmin();

  return db.query.categories.findMany({
    orderBy: [asc(categories.sortOrder), asc(categories.id)],
    with: {
      products: {
        columns: { id: true },
      },
    },
  });
}

export async function getAdminOrders(statusFilter?: string) {
  await requireAdmin();

  return db.query.orders.findMany({
    where:
      statusFilter && statusFilter !== "all"
        ? eq(
            orders.status,
            statusFilter as (typeof orders.$inferSelect)["status"],
          )
        : ne(orders.id, -1),
    orderBy: [desc(orders.createdAt)],
    with: {
      items: true,
    },
  });
}

export async function getAdminCoupons() {
  await requireAdmin();

  return db.select().from(coupons).orderBy(desc(coupons.createdAt));
}
