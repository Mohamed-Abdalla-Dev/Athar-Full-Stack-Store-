"use client";

import { Suspense, useState } from "react";
import { useLocale } from "next-intl";
import { Globe, Menu, Search, ShoppingBag, X } from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { useCart } from "@/components/store/CartProvider";

/**
 * Isolated inside <Suspense> because `usePathname()` reads dynamic URL segments
 * (like `[slug]`), which Next.js 16 PPR requires inside a Suspense boundary.
 */
function LocaleSwitcherButton({ onSwitch }: { onSwitch?: () => void }) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const isAr = locale === "ar";
  const nextLocale: AppLocale = isAr ? "en" : "ar";

  const handleSwitchLocale = () => {
    onSwitch?.();
    router.replace(pathname, { locale: nextLocale });
  };

  return (
    <button
      type="button"
      onClick={handleSwitchLocale}
      aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-gold/60 hover:text-gold"
    >
      <Globe className="h-3.5 w-3.5 text-gold" />
      <span>{isAr ? "EN" : "عربي"}</span>
    </button>
  );
}

export function StoreNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const locale = useLocale() as AppLocale;
  const { itemCount, openCart } = useCart();

  const isAr = locale === "ar";

  const links = [
    { href: "/shop", label: isAr ? "المتجر" : "Shop" },
    {
      href: "/shop?category=oud-collection",
      label: isAr ? "مجموعة العود" : "Oud Collection",
    },
    {
      href: "/shop?category=luxury-gift-sets",
      label: isAr ? "صناديق الهدايا" : "Gift Sets",
    },
    { href: "/track-order", label: isAr ? "تتبع طلبك" : "Track Order" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <Link
          href="/"
          dir="ltr"
          className="inline-flex items-center gap-2 font-serif text-2xl font-semibold tracking-[0.16em] text-foreground"
        >
          <span>ATHAR</span>
          <span className="h-4 w-px bg-gold/60" aria-hidden="true" />
          <span className="font-sans text-lg font-medium tracking-normal text-gold">
            أثر
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Storefront navigation"
          className="hidden items-center gap-8 md:flex"
        >
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-foreground/80 transition hover:text-gold"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Suspense
            fallback={
              <span className="inline-block h-7 w-14 rounded-full border border-border bg-white/70" />
            }
          >
            <LocaleSwitcherButton onSwitch={() => setMobileOpen(false)} />
          </Suspense>

          <Link
            href="/shop"
            aria-label={isAr ? "بحث في المتجر" : "Search store"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground/80 transition hover:bg-muted hover:text-foreground"
          >
            <Search className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={openCart}
            aria-label={isAr ? "فتح حقيبة التسوق" : "Open shopping bag"}
            className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-foreground transition hover:bg-muted"
          >
            <ShoppingBag className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="absolute -top-0.5 -end-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-foreground hover:bg-muted md:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-border bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
