import "./load-env";
import { and, eq } from "drizzle-orm";
import { db } from "./index";
import { auth } from "@/lib/auth";
import {
  account,
  categories,
  coupons,
  productImages,
  products,
  productVariants,
  user,
  type FragranceNotes,
} from "./schema";

interface SeedProduct {
  slug: string;
  categorySlug: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  fragranceNotes: FragranceNotes;
  isFeatured: boolean;
  variants: {
    labelAr: string;
    labelEn: string;
    sku: string;
    volumeMl: number | null;
    priceCents: number;
    compareAtPriceCents: number | null;
    stock: number;
    isDefault: boolean;
  }[];
  images: {
    url: string;
    r2Key: string;
    altAr: string;
    altEn: string;
    sortOrder: number;
    isPrimary: boolean;
  }[];
}

async function seedAdmin() {
  const adminEmail = (
    process.env.ADMIN_EMAIL || "admin@athar.store"
  ).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "AtharAdmin123!";
  const adminName = process.env.ADMIN_NAME || "Mohamed Abdalla";

  const existing = await db
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(eq(user.email, adminEmail))
    .limit(1);

  if (existing.length === 0) {
    // Use Better Auth's own API so password hashing (scrypt) and account rows match 100%
    await auth.api.signUpEmail({
      body: {
        name: adminName,
        email: adminEmail,
        password: adminPassword,
      },
    });
    console.log(`Created admin account: ${adminEmail}`);
  } else {
    // Keep admin password in Neon synced with ADMIN_PASSWORD from .env.local
    const ctx = await auth.$context;
    const hashedPassword = await ctx.password.hash(adminPassword);
    await db
      .update(account)
      .set({ password: hashedPassword })
      .where(
        and(
          eq(account.userId, existing[0].id),
          eq(account.providerId, "credential"),
        ),
      );
    console.log(`Synced admin password for: ${adminEmail}`);
  }

  // Promote role to "admin" directly in DB (blocked from client sign-up via input: false)
  await db
    .update(user)
    .set({ role: "admin", emailVerified: true })
    .where(eq(user.email, adminEmail));

  console.log(`Verified admin role for: ${adminEmail}`);
}

async function seed() {
  console.log("Seeding ATHAR | أثر catalog...");
  await seedAdmin();

  const categorySeed = [
    {
      slug: "oud-collection",
      nameAr: "مجموعة العود الملكي",
      nameEn: "Royal Oud Collection",
      descriptionAr: "توليفات عود نادرة بتركيز عالٍ وثبات يدوم طويلاً.",
      descriptionEn: "Rare artisanal oud blends crafted for enduring depth.",
      sortOrder: 0,
    },
    {
      slug: "oriental-amber",
      nameAr: "العنبر والشرقيات",
      nameEn: "Oriental & Amber",
      descriptionAr: "عطور دافئة تمزج العنبر والزعفران والمسك الفاخر.",
      descriptionEn:
        "Warm, enveloping compositions of amber, saffron, and musk.",
      sortOrder: 1,
    },
    {
      slug: "floral-elegance",
      nameAr: "الأزهار الراقية",
      nameEn: "Floral Elegance",
      descriptionAr: "روائح مخملية ناعمة من الورد الدمشقي والياسمين.",
      descriptionEn:
        "Velvety floral notes anchored in Damask rose and jasmine.",
      sortOrder: 2,
    },
    {
      slug: "luxury-gift-sets",
      nameAr: "صناديق الهدايا الفاخرة",
      nameEn: "Luxury Gift Sets",
      descriptionAr: "هدايا مغلفة بعناية فائقة للمناسبات الخاصة.",
      descriptionEn:
        "Curated presentation boxes crafted for memorable gifting.",
      sortOrder: 3,
    },
  ];

  for (const cat of categorySeed) {
    await db
      .insert(categories)
      .values(cat)
      .onConflictDoNothing({ target: categories.slug });
  }

  const allCategories = await db.select().from(categories);
  const catBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));

  const productSeed: SeedProduct[] = [
    {
      slug: "royal-oud-extrait",
      categorySlug: "oud-collection",
      nameAr: "العود الملكي إكستريت",
      nameEn: "Royal Oud Extrait",
      subtitleAr: "إصدار خاص • تركيز إكستريت",
      subtitleEn: "Collection Privée • Extrait de Parfum",
      descriptionAr:
        "عطر مهيب يجمع بين العود الكمبودي المعتّق والزعفران الفاخر مع قاعدة دافئة من العنبر وخشب الصندل لثبات استثنائي.",
      descriptionEn:
        "An opulent, enigmatic fragrance weaving rare Cambodian oud, spiced saffron, and warm amber for an unforgettable trail.",
      fragranceNotes: {
        top: { ar: ["زعفران", "برغموت"], en: ["Saffron", "Bergamot"] },
        heart: {
          ar: ["عود كمبودي", "ورد دمشقي"],
          en: ["Cambodian Oud", "Damask Rose"],
        },
        base: {
          ar: ["عنبر دافئ", "خشب الصندل"],
          en: ["Warm Amber", "Sandalwood"],
        },
      },
      isFeatured: true,
      variants: [
        {
          labelAr: "50 مل",
          labelEn: "50ml",
          sku: "ATH-ROUD-50",
          volumeMl: 50,
          priceCents: 11500,
          compareAtPriceCents: 13000,
          stock: 14,
          isDefault: false,
        },
        {
          labelAr: "100 مل",
          labelEn: "100ml",
          sku: "ATH-ROUD-100",
          volumeMl: 100,
          priceCents: 19500,
          compareAtPriceCents: 22000,
          stock: 4,
          isDefault: true,
        },
        {
          labelAr: "صندوق هدية فاخر (100 مل + معطر)",
          labelEn: "Luxury Gift Box (100ml + Travel Spray)",
          sku: "ATH-ROUD-GIFT",
          volumeMl: 115,
          priceCents: 24500,
          compareAtPriceCents: null,
          stock: 3,
          isDefault: false,
        },
      ],
      images: [
        {
          url: "/images/products/royal-oud.jpg",
          r2Key: "seed/products/royal-oud.jpg",
          altAr: "زجاجة عطر العود الملكي من أثر",
          altEn: "ATHAR Royal Oud Extrait bottle",
          sortOrder: 0,
          isPrimary: true,
        },
      ],
    },
    {
      slug: "amber-noir",
      categorySlug: "oriental-amber",
      nameAr: "عنبر نوار",
      nameEn: "Amber Noir",
      subtitleAr: "أو دو برفيوم • دافئ وغامض",
      subtitleEn: "Eau de Parfum • Warm & Resinous",
      descriptionAr:
        "توليفة مسائية ساحرة من العنبر الأسود والفانيليا المدخّنة مع لمسة رقيقة من القرفة والباتشولي.",
      descriptionEn:
        "A velvety evening signature blending smoked amber resin, Madagascar vanilla, and soft spiced patchouli.",
      fragranceNotes: {
        top: { ar: ["فلفل وردي", "هيل"], en: ["Pink Pepper", "Cardamom"] },
        heart: { ar: ["عنبر أسود", "لبان"], en: ["Black Amber", "Incense"] },
        base: {
          ar: ["فانيليا مدخنة", "باتشولي"],
          en: ["Smoked Vanilla", "Patchouli"],
        },
      },
      isFeatured: true,
      variants: [
        {
          labelAr: "50 مل",
          labelEn: "50ml",
          sku: "ATH-AMBR-50",
          volumeMl: 50,
          priceCents: 9500,
          compareAtPriceCents: null,
          stock: 2,
          isDefault: false,
        },
        {
          labelAr: "100 مل",
          labelEn: "100ml",
          sku: "ATH-AMBR-100",
          volumeMl: 100,
          priceCents: 17500,
          compareAtPriceCents: 19000,
          stock: 11,
          isDefault: true,
        },
      ],
      images: [
        {
          url: "/images/products/amber-noir.jpg",
          r2Key: "seed/products/amber-noir.jpg",
          altAr: "زجاجة عطر عنبر نوار من أثر",
          altEn: "ATHAR Amber Noir perfume bottle",
          sortOrder: 0,
          isPrimary: true,
        },
      ],
    },
    {
      slug: "velvet-rose",
      categorySlug: "floral-elegance",
      nameAr: "فيلفيت روز",
      nameEn: "Velvet Rose",
      subtitleAr: "أو دو برفيوم • زهري مخملي",
      subtitleEn: "Eau de Parfum • Soft Floral",
      descriptionAr:
        "تناغم رقيق بين بتلات الورد الطائفي والفاوانيا مع المسك الأبيض وخشب الأرز لحضور أنيق طوال اليوم.",
      descriptionEn:
        "A luminous harmony of Taif rose petals and peony resting on crisp white musk and soft cedarwood.",
      fragranceNotes: {
        top: { ar: ["يوسفي", "كمثرى ناعمة"], en: ["Mandarin", "Soft Pear"] },
        heart: { ar: ["ورد طائفي", "فاوانيا"], en: ["Taif Rose", "Peony"] },
        base: {
          ar: ["مسك أبيض", "خشب الأرز"],
          en: ["White Musk", "Cedarwood"],
        },
      },
      isFeatured: true,
      variants: [
        {
          labelAr: "50 مل",
          labelEn: "50ml",
          sku: "ATH-VROS-50",
          volumeMl: 50,
          priceCents: 9000,
          compareAtPriceCents: null,
          stock: 18,
          isDefault: false,
        },
        {
          labelAr: "100 مل",
          labelEn: "100ml",
          sku: "ATH-VROS-100",
          volumeMl: 100,
          priceCents: 16500,
          compareAtPriceCents: null,
          stock: 9,
          isDefault: true,
        },
      ],
      images: [
        {
          url: "/images/products/velvet-rose.jpg",
          r2Key: "seed/products/velvet-rose.jpg",
          altAr: "زجاجة عطر فيلفيت روز من أثر",
          altEn: "ATHAR Velvet Rose perfume bottle",
          sortOrder: 0,
          isPrimary: true,
        },
      ],
    },
    {
      slug: "saffron-musk",
      categorySlug: "luxury-gift-sets",
      nameAr: "مسك الزعفران",
      nameEn: "Saffron Musk",
      subtitleAr: "إصدار محدود • مثالي للإهداء",
      subtitleEn: "Limited Edition • Signature Gift",
      descriptionAr:
        "توقيع عطري نقي يمزج خيوط الزعفران الذهبية مع المسك الملكي ولمسة جلد ناعمة في زجاجة أنيقة.",
      descriptionEn:
        "Golden saffron threads intertwined with clean royal musk and supple suede in a refined artisanal bottle.",
      fragranceNotes: {
        top: {
          ar: ["زعفران ذهبي", "جوزة الطيب"],
          en: ["Golden Saffron", "Nutmeg"],
        },
        heart: { ar: ["مسك ملكي", "ياسمين"], en: ["Royal Musk", "Jasmine"] },
        base: {
          ar: ["جلد ناعم", "خشب الكشمير"],
          en: ["Soft Suede", "Cashmere Wood"],
        },
      },
      isFeatured: true,
      variants: [
        {
          labelAr: "50 مل",
          labelEn: "50ml",
          sku: "ATH-SMUS-50",
          volumeMl: 50,
          priceCents: 10500,
          compareAtPriceCents: null,
          stock: 12,
          isDefault: false,
        },
        {
          labelAr: "100 مل",
          labelEn: "100ml",
          sku: "ATH-SMUS-100",
          volumeMl: 100,
          priceCents: 18500,
          compareAtPriceCents: null,
          stock: 7,
          isDefault: true,
        },
      ],
      images: [
        {
          url: "/images/products/saffron-musk.jpg",
          r2Key: "seed/products/saffron-musk.jpg",
          altAr: "زجاجة عطر مسك الزعفران من أثر",
          altEn: "ATHAR Saffron Musk bottle",
          sortOrder: 0,
          isPrimary: true,
        },
      ],
    },
  ];

  for (const item of productSeed) {
    const existing = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, item.slug))
      .limit(1);

    if (existing.length > 0) continue;

    const categoryId = catBySlug.get(item.categorySlug);
    if (!categoryId) continue;

    const [createdProduct] = await db
      .insert(products)
      .values({
        slug: item.slug,
        categoryId,
        nameAr: item.nameAr,
        nameEn: item.nameEn,
        subtitleAr: item.subtitleAr,
        subtitleEn: item.subtitleEn,
        descriptionAr: item.descriptionAr,
        descriptionEn: item.descriptionEn,
        fragranceNotes: item.fragranceNotes,
        isFeatured: item.isFeatured,
        isActive: true,
      })
      .returning({ id: products.id });

    await db.insert(productVariants).values(
      item.variants.map((v) => ({
        ...v,
        productId: createdProduct.id,
      })),
    );

    await db.insert(productImages).values(
      item.images.map((img) => ({
        ...img,
        productId: createdProduct.id,
      })),
    );
  }

  // Sample launch coupon: ATHAR10 (10% off, capped at $50)
  await db
    .insert(coupons)
    .values({
      code: "ATHAR10",
      type: "percentage",
      value: 10,
      minOrderCents: 5000,
      maxDiscountCents: 5000,
      maxUses: 500,
      isActive: true,
    })
    .onConflictDoNothing({ target: coupons.code });

  console.log("Seed completed successfully.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
