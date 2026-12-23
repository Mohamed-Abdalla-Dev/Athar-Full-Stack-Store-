import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  ArrowRight,
  Gift,
  Landmark,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { routing, type AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getActiveCategories, getFeaturedProducts } from "@/data/catalog";
import { StoreNavbar } from "@/components/store/StoreNavbar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductCard } from "@/components/store/ProductCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

async function FeaturedGrid({ locale }: { locale: AppLocale }) {
  const featured = await getFeaturedProducts();

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {featured.map((product) => (
        <ProductCard key={product.id} product={product} locale={locale} />
      ))}
    </div>
  );
}

async function CollectionsRow({ locale }: { locale: AppLocale }) {
  const categories = await getActiveCategories();
  const isAr = locale === "ar";

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {categories.map((cat) => (
        <Link
          key={cat.id}
          href={`/shop?category=${cat.slug}`}
          className="group flex flex-col justify-between rounded-2xl border border-border bg-white p-6 transition hover:border-gold/50 hover:shadow-md"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-gold">
              {isAr ? "مجموعة" : "Collection"}
            </p>
            <h3 className="mt-2 font-serif text-2xl font-medium text-foreground transition group-hover:text-gold">
              {isAr ? cat.nameAr : cat.nameEn}
            </h3>
            {(cat.descriptionAr || cat.descriptionEn) && (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {isAr ? cat.descriptionAr : cat.descriptionEn}
              </p>
            )}
          </div>
          <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-foreground/80 transition group-hover:text-gold">
            <span>{isAr ? "تصفح المجموعة" : "Explore"}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
          </span>
        </Link>
      ))}
    </div>
  );
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const isAr = locale === "ar";

  const trustPillars = [
    {
      icon: Sparkles,
      title: isAr ? "تركيز إكستريت فاخر" : "Extrait Concentration",
      desc: isAr ? "ثبات يدوم طوال اليوم" : "Long-lasting artisanal oils",
    },
    {
      icon: Truck,
      title: isAr ? "الدفع عند الاستلام" : "Cash on Delivery",
      desc: isAr ? "توصيل سريع لكل المدن" : "Fast doorstep delivery",
    },
    {
      icon: Landmark,
      title: isAr ? "تحويل بنكي آمن" : "Verified Bank Transfer",
      desc: isAr ? "تأكيد فوري برفع الإيصال" : "Instant receipt verification",
    },
    {
      icon: Gift,
      title: isAr ? "تغليف هدايا ملكي" : "Luxury Gift Wrapping",
      desc: isAr ? "مثالي للمناسبات الخاصة" : "Ready for memorable gifting",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StoreNavbar />

      <main className="flex-1">
        {/* Editorial Quiet-Luxury Hero */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div className="order-2 space-y-6 lg:order-1">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-gold">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? "دار أثر للعطور الفاخرة"
                    : "MAISON ATHAR • COLLECTION PRIVÉE"}
                </span>
              </p>

              <h1 className="font-serif text-4xl font-medium leading-[1.12] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                {isAr
                  ? "عطورٌ صُنعت بعناية لتترك أثراً لا يُنسى"
                  : "Crafted Fragrances That Leave a Trace"}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                {isAr
                  ? "توليفات عود كمبودي نادرة، عنبر دافئ، وصناديق هدايا فاخرة — صُممت لحضور راقٍ يرافقك في كل مناسبة."
                  : "Artisanal oud, rich amber, and curated luxury gift sets crafted to leave an enduring, quiet presence."}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link href="/shop">
                  <Button
                    size="lg"
                    className="h-12 rounded-full px-8 text-sm font-semibold"
                  >
                    {isAr ? "استكشف المجموعة" : "Explore Collection"}
                  </Button>
                </Link>
                <Link href="/shop?category=luxury-gift-sets">
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-12 rounded-full border-foreground/20 bg-white px-7 text-sm font-semibold hover:border-gold hover:text-gold"
                  >
                    {isAr ? "صناديق الهدايا الفاخرة" : "Luxury Gift Boxes"}
                  </Button>
                </Link>
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <div className="relative overflow-hidden rounded-3xl border border-border bg-white p-3 shadow-xl shadow-stone-900/[0.04]">
                <div className="relative aspect-[4/3.6] w-full overflow-hidden rounded-2xl bg-[#F5F3EF]">
                  <Image
                    src="/images/products/royal-oud.jpg"
                    alt={
                      isAr
                        ? "عطر العود الملكي من أثر"
                        : "ATHAR Royal Oud Extrait"
                    }
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Subtle Trust Bar */}
        <section className="border-y border-border/80 bg-white/70">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4 lg:px-8">
            {trustPillars.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-gold">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Featured Fragrances */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                {isAr ? "الأكثر تميزاً" : "Featured Fragrances"}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium text-foreground sm:text-4xl">
                {isAr ? "توقيع دار أثر" : "Signature Editions"}
              </h2>
            </div>

            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground transition hover:text-gold"
            >
              <span>{isAr ? "عرض جميع العطور" : "View All Fragrances"}</span>
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
          </div>

          <Suspense
            fallback={
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-96 rounded-2xl" />
                <Skeleton className="h-96 rounded-2xl" />
                <Skeleton className="h-96 rounded-2xl" />
                <Skeleton className="h-96 rounded-2xl" />
              </div>
            }
          >
            <FeaturedGrid locale={locale} />
          </Suspense>
        </section>

        {/* Shop by Collection */}
        <section className="border-t border-border/80 bg-[#F4F2EE]/70 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                {isAr ? "تصفح حسب العائلة العطرية" : "Curated Families"}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium text-foreground sm:text-4xl">
                {isAr ? "مجموعات أثر" : "Shop by Collection"}
              </h2>
            </div>

            <Suspense
              fallback={
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Skeleton className="h-44 rounded-2xl" />
                  <Skeleton className="h-44 rounded-2xl" />
                  <Skeleton className="h-44 rounded-2xl" />
                  <Skeleton className="h-44 rounded-2xl" />
                </div>
              }
            >
              <CollectionsRow locale={locale} />
            </Suspense>
          </div>
        </section>

        {/* Gifting & Coupon Banner */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#0F172A] px-6 py-12 text-center text-white sm:px-12 sm:py-16">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#D4A853]">
              {isAr ? "هدية ترحيبية لعملاء أثر" : "WELCOME PRIVILEGE"}
            </p>
            <h2 className="mx-auto mt-3 max-w-2xl font-serif text-3xl font-medium sm:text-4xl">
              {isAr
                ? "استمتع بخصم 10% على طلبك الأول باستخدام كود ATHAR10"
                : "Enjoy 10% off your first fragrance order with code ATHAR10"}
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-slate-300">
              {isAr
                ? "ادفع بسهولة عند الاستلام أو عبر التحويل البنكي وتابع حالة طلبك خطوة بخطوة برقم مرجعي فوري."
                : "Checkout effortlessly via Cash on Delivery or Bank Transfer and track your delivery live."}
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/shop">
                <Button
                  size="lg"
                  className="h-11 rounded-full bg-[#D4A853] px-7 text-sm font-semibold text-slate-950 hover:bg-[#c59843]"
                >
                  {isAr ? "ابدأ التسوق الآن" : "Shop Now"}
                </Button>
              </Link>
              <Link href="/track-order">
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11 rounded-full border-white/20 bg-transparent px-7 text-sm font-semibold text-white hover:bg-white/10"
                >
                  {isAr ? "تتبع طلب سابق" : "Track Existing Order"}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <StoreFooter locale={locale} />
    </div>
  );
}
