import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

export function StoreFooter({ locale }: { locale: AppLocale }) {
  const isAr = locale === "ar";

  return (
    <footer className="mt-auto border-t border-border bg-[#F4F2EE]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link
              href="/"
              dir="ltr"
              className="inline-flex items-center gap-2 font-serif text-2xl font-semibold tracking-[0.16em] text-foreground"
            >
              <span>ATHAR</span>
              <span className="h-4 w-px bg-gold/60" />
              <span className="font-sans text-lg font-medium tracking-normal text-gold">
                أثر
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {isAr
                ? "دار عطور فاخرة تمزج العود النادر والعنبر الدافئ والورود الشرقية في زجاجات مصممة لتترك أثراً لا يُنسى."
                : "An artisanal fragrance house blending rare oud, warm amber, and velvety florals crafted to leave an enduring trace."}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground">
              {isAr ? "استكشف" : "Explore"}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/shop" className="transition hover:text-foreground">
                  {isAr ? "جميع العطور" : "All Fragrances"}
                </Link>
              </li>
              <li>
                <Link
                  href="/shop?category=luxury-gift-sets"
                  className="transition hover:text-foreground"
                >
                  {isAr ? "صناديق الهدايا" : "Luxury Gift Sets"}
                </Link>
              </li>
              <li>
                <Link
                  href="/track-order"
                  className="transition hover:text-foreground"
                >
                  {isAr ? "تتبع طلبك" : "Track Order"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground">
              {isAr ? "الدفع والإدارة" : "Payments & Console"}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              <li>
                {isAr ? "الدفع عند الاستلام (COD)" : "Cash on Delivery (COD)"}
              </li>
              <li>
                {isAr
                  ? "تحويل بنكي / محفظة مع إيصال"
                  : "Bank Transfer with Receipt"}
              </li>
              <li>
                <Link
                  href="/admin"
                  prefetch={false}
                  className="font-medium text-gold transition hover:underline"
                >
                  {isAr ? "لوحة التاجر" : "Merchant Console"}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border/80 pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>
            &copy; 2026 <span dir="ltr">ATHAR</span> —{" "}
            {isAr ? "جميع الحقوق محفوظة." : "All rights reserved."}
          </p>
          <p>
            {isAr
              ? "مبني بـ Next.js 16 و TypeScript و Drizzle ORM"
              : "Crafted with Next.js 16, TypeScript & Drizzle ORM"}
          </p>
        </div>
      </div>
    </footer>
  );
}
