"use client";

import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { Category } from "@/db/schema";
import type { ShopSort } from "@/data/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ShopFiltersProps {
  categories: Category[];
  activeCategory?: string;
  initialSearch?: string;
  activeSort: ShopSort;
  inStockOnly: boolean;
}

export function ShopFilters({
  categories,
  activeCategory,
  initialSearch = "",
  activeSort,
  inStockOnly,
}: ShopFiltersProps) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const isAr = locale === "ar";
  const [searchValue, setSearchValue] = useState(initialSearch);

  const pushFilters = (next: {
    category?: string;
    q?: string;
    sort?: ShopSort;
    inStock?: boolean;
  }) => {
    const params = new URLSearchParams();
    if (next.category) params.set("category", next.category);
    if (next.q && next.q.trim()) params.set("q", next.q.trim());
    if (next.sort && next.sort !== "featured") params.set("sort", next.sort);
    if (next.inStock) params.set("inStock", "1");

    const qs = params.toString();
    router.push(qs ? `/shop?${qs}` : "/shop");
  };

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    pushFilters({
      category: activeCategory,
      q: searchValue,
      sort: activeSort,
      inStock: inStockOnly,
    });
  };

  const hasFilters = Boolean(
    activeCategory || initialSearch || activeSort !== "featured" || inStockOnly,
  );

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-white p-5">
      {/* Search + Sort Row */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form onSubmit={handleSearch} className="relative flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={
                isAr
                  ? "ابحث باسم العطر أو النوتة العطرية (عود، عنبر، ورد...)"
                  : "Search by fragrance or note (oud, amber, rose...)"
              }
              className="h-10 rounded-full ps-10"
            />
          </div>
          <Button type="submit" className="h-10 rounded-full px-5">
            {isAr ? "بحث" : "Search"}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) =>
                pushFilters({
                  category: activeCategory,
                  q: searchValue,
                  sort: activeSort,
                  inStock: e.target.checked,
                })
              }
            />
            <span>{isAr ? "المتوفر فقط" : "In Stock Only"}</span>
          </label>

          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
            <select
              aria-label={isAr ? "ترتيب حسب" : "Sort by"}
              value={activeSort}
              onChange={(e) =>
                pushFilters({
                  category: activeCategory,
                  q: searchValue,
                  sort: e.target.value as ShopSort,
                  inStock: inStockOnly,
                })
              }
              className="h-9 rounded-full border border-border bg-background px-3.5 text-xs font-medium outline-none focus:border-gold"
            >
              <option value="featured">
                {isAr ? "المميزة أولاً" : "Featured"}
              </option>
              <option value="newest">
                {isAr ? "الأحدث" : "Newest"}
              </option>
              <option value="price-asc">
                {isAr ? "السعر: من الأقل للأعلى" : "Price: Low to High"}
              </option>
              <option value="price-desc">
                {isAr ? "السعر: من الأعلى للأقل" : "Price: High to Low"}
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            pushFilters({
              category: undefined,
              q: searchValue,
              sort: activeSort,
              inStock: inStockOnly,
            })
          }
          className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition ${
            !activeCategory
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-background text-muted-foreground hover:border-gold hover:text-foreground"
          }`}
        >
          {isAr ? "جميع العطور" : "All Fragrances"}
        </button>

        {categories.map((cat) => {
          const isActive = activeCategory === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                pushFilters({
                  category: cat.slug,
                  q: searchValue,
                  sort: activeSort,
                  inStock: inStockOnly,
                })
              }
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-background text-muted-foreground hover:border-gold hover:text-foreground"
              }`}
            >
              {isAr ? cat.nameAr : cat.nameEn}
            </button>
          );
        })}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchValue("");
              router.push("/shop");
            }}
            className="ms-auto inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive"
          >
            <X className="h-3.5 w-3.5" />
            <span>{isAr ? "مسح الفلاتر" : "Reset"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
