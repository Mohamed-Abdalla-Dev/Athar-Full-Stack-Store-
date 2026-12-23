"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import { Check, Minus, Plus, ShoppingBag, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import type { CatalogProduct } from "@/data/catalog";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/components/store/CartProvider";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function ProductDetailInteractive({
  product,
}: {
  product: CatalogProduct;
}) {
  const locale = useLocale() as AppLocale;
  const isAr = locale === "ar";
  const { addItem } = useCart();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<number>(
    product.variants[0]?.id ?? 0,
  );
  const [quantity, setQuantity] = useState(1);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const activeImage =
    product.images[selectedImageIdx]?.url ?? "/images/products/royal-oud.jpg";

  const isOutOfStock = !selectedVariant || selectedVariant.stock <= 0;
  const isLowStock =
    selectedVariant && selectedVariant.stock > 0 && selectedVariant.stock <= 5;

  const handleAddToBag = () => {
    if (!selectedVariant || selectedVariant.stock <= 0) return;

    addItem(
      {
        productId: product.id,
        slug: product.slug,
        variantId: selectedVariant.id,
        sku: selectedVariant.sku,
        nameAr: product.nameAr,
        nameEn: product.nameEn,
        variantLabelAr: selectedVariant.labelAr,
        variantLabelEn: selectedVariant.labelEn,
        priceCents: selectedVariant.priceCents,
        imageUrl: product.images[0]?.url ?? "/images/products/royal-oud.jpg",
        maxStock: selectedVariant.stock,
      },
      quantity,
    );

    toast.success(
      isAr
        ? `تمت إضافة «${product.nameAr}» إلى حقيبة التسوق`
        : `Added "${product.nameEn}" to your bag`,
    );
  };

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
      {/* Gallery Side */}
      <div className="space-y-4">
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-border bg-[#F5F3EF]">
          <Image
            src={activeImage}
            alt={isAr ? product.nameAr : product.nameEn}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 580px"
            className="object-cover"
          />
        </div>

        {product.images.length > 1 && (
          <div className="grid grid-cols-4 gap-3">
            {product.images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                className={`relative aspect-square cursor-pointer overflow-hidden rounded-xl border transition ${
                  idx === selectedImageIdx
                    ? "border-gold ring-2 ring-gold/30"
                    : "border-border opacity-75 hover:opacity-100"
                }`}
              >
                <Image
                  src={img.url}
                  alt={
                    isAr
                      ? img.altAr || product.nameAr
                      : img.altEn || product.nameEn
                  }
                  fill
                  sizes="120px"
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Info & Interactive Variant Controls */}
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            {isAr
              ? product.subtitleAr || product.category?.nameAr || "دار أثر"
              : product.subtitleEn || product.category?.nameEn || "ATHAR"}
          </p>

          <h1 className="mt-2 font-serif text-4xl font-medium text-foreground sm:text-5xl">
            {isAr ? product.nameAr : product.nameEn}
          </h1>

          {selectedVariant && (
            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-foreground">
                {formatPrice(selectedVariant.priceCents, locale)}
              </span>
              {selectedVariant.compareAtPriceCents &&
                selectedVariant.compareAtPriceCents >
                  selectedVariant.priceCents && (
                  <span className="text-base text-muted-foreground line-through">
                    {formatPrice(selectedVariant.compareAtPriceCents, locale)}
                  </span>
                )}
              <span className="font-mono text-xs text-muted-foreground">
                SKU: {selectedVariant.sku}
              </span>
            </div>
          )}
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {isAr ? product.descriptionAr : product.descriptionEn}
        </p>

        {/* Fragrance Pyramid Notes */}
        {product.fragranceNotes && (
          <div className="space-y-2.5 rounded-2xl border border-border bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              <span>{isAr ? "الهرم العطري" : "Fragrance Notes"}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.fragranceNotes.top[locale].length > 0 && (
                <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground">
                  <strong className="text-gold">
                    {isAr ? "القمة: " : "Top: "}
                  </strong>
                  {product.fragranceNotes.top[locale].join(isAr ? "، " : ", ")}
                </span>
              )}
              {product.fragranceNotes.heart[locale].length > 0 && (
                <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground">
                  <strong className="text-gold">
                    {isAr ? "القلب: " : "Heart: "}
                  </strong>
                  {product.fragranceNotes.heart[locale].join(
                    isAr ? "، " : ", ",
                  )}
                </span>
              )}
              {product.fragranceNotes.base[locale].length > 0 && (
                <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground">
                  <strong className="text-gold">
                    {isAr ? "القاعدة: " : "Base: "}
                  </strong>
                  {product.fragranceNotes.base[locale].join(isAr ? "، " : ", ")}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Size / Gift Box Variant Selector */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
            {isAr ? "اختر الحجم / الإصدار" : "Select Size / Edition"}
          </p>
          <div className="flex flex-wrap gap-2.5">
            {product.variants.map((variant) => {
              const isSelected = variant.id === selectedVariant?.id;
              const disabled = variant.stock <= 0;

              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => {
                    setSelectedVariantId(variant.id);
                    setQuantity(1);
                  }}
                  className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : disabled
                        ? "border-border bg-muted text-muted-foreground line-through opacity-60"
                        : "border-border bg-white text-foreground hover:border-gold"
                  }`}
                >
                  {isAr ? variant.labelAr : variant.labelEn}
                </button>
              );
            })}
          </div>

          {/* Live Stock Status */}
          {isOutOfStock ? (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700">
              {isAr ? "هذا الخيار غير متوفر حالياً" : "Currently out of stock"}
            </p>
          ) : isLowStock ? (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              {isAr
                ? `متبقي ${selectedVariant.stock} قطع فقط في المخزون`
                : `Only ${selectedVariant.stock} left in stock`}
            </p>
          ) : (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <Check className="h-3.5 w-3.5" />
              {isAr ? "متوفر للشحن الفوري" : "In stock & ready to ship"}
            </p>
          )}
        </div>

        {/* Quantity + Add to Bag */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="inline-flex h-12 items-center rounded-full border border-border bg-white px-2">
            <button
              type="button"
              disabled={quantity <= 1 || isOutOfStock}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="flex h-8 w-8 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-semibold">
              {quantity}
            </span>
            <button
              type="button"
              disabled={
                isOutOfStock || quantity >= (selectedVariant?.stock ?? 1)
              }
              onClick={() =>
                setQuantity((q) => Math.min(selectedVariant?.stock ?? 1, q + 1))
              }
              aria-label="Increase quantity"
              className="flex h-8 w-8 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <Button
            type="button"
            size="lg"
            disabled={isOutOfStock}
            onClick={handleAddToBag}
            className="h-12 flex-1 rounded-full px-8 text-sm font-semibold"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              {isOutOfStock
                ? isAr
                  ? "نفدت الكمية"
                  : "Out of Stock"
                : isAr
                  ? "أضف إلى الحقيبة"
                  : "Add to Bag"}
            </span>
          </Button>
        </div>

        {/* Details Accordion */}
        <Accordion className="border-t border-border pt-2">
          <AccordionItem value="details">
            <AccordionTrigger className="text-sm font-medium">
              {isAr ? "تفاصيل العطر والجودة" : "Product Details & Craft"}
            </AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
              {isAr
                ? "تم تعتيق الزيوت العطرية بعناية لضمان فوحان متوازن وثبات استثنائي. يأتي العطر في عبوة زجاجية سميكة محكمة الإغلاق مناسبة للإهداء."
                : "Macerated carefully for balanced projection and lasting longevity. Housed in heavy artisanal glass presented in signature ATHAR packaging."}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="shipping">
            <AccordionTrigger className="text-sm font-medium">
              {isAr ? "الشحن وطرق الدفع" : "Shipping & Payment Options"}
            </AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
              {isAr
                ? "يتوفر الدفع نقداً عند الاستلام (COD) أو عبر التحويل البنكي/المحفظة برفع إيصال الدفع. يتم التجهيز خلال 24 ساعة وتصلك رسالة برقم التتبع."
                : "Pay conveniently via Cash on Delivery (COD) or Bank Transfer with receipt verification. Orders are prepared within 24 hours with a live tracking reference."}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
}
