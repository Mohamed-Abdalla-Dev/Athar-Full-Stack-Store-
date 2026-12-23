export interface ShippingCityOption {
  value: string;
  labelAr: string;
  labelEn: string;
  shippingCents: number;
}

export const SHIPPING_CITIES: ShippingCityOption[] = [
  {
    value: "Benghazi",
    labelAr: "بنغازي",
    labelEn: "Benghazi",
    shippingCents: 500,
  },
  {
    value: "Tripoli",
    labelAr: "طرابلس",
    labelEn: "Tripoli",
    shippingCents: 1000,
  },
  {
    value: "Misrata",
    labelAr: "مصراتة",
    labelEn: "Misrata",
    shippingCents: 1000,
  },
  {
    value: "Al-Bayda",
    labelAr: "البيضاء",
    labelEn: "Al-Bayda",
    shippingCents: 700,
  },
  { value: "Tobruk", labelAr: "طبرق", labelEn: "Tobruk", shippingCents: 900 },
  { value: "Derna", labelAr: "درنة", labelEn: "Derna", shippingCents: 800 },
  {
    value: "Other",
    labelAr: "مدينة أخرى",
    labelEn: "Other City",
    shippingCents: 1200,
  },
];

// Orders above $250 get complimentary free shipping!
export const FREE_SHIPPING_THRESHOLD_CENTS = 25000;

export function getCityLabel(city: string, locale: "ar" | "en"): string {
  const match = SHIPPING_CITIES.find(
    (c) => c.value.toLowerCase() === city.trim().toLowerCase(),
  );
  if (!match) return city;
  return locale === "ar" ? match.labelAr : match.labelEn;
}

export function computeShippingCents(
  city: string,
  subtotalAfterDiscountCents: number,
): number {
  if (subtotalAfterDiscountCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  const match = SHIPPING_CITIES.find(
    (c) => c.value.toLowerCase() === city.trim().toLowerCase(),
  );
  return match ? match.shippingCents : 1200;
}

/**
 * Pure integer-cents discount calculation (never uses floats).
 */
export function computeDiscountCents(params: {
  type: "percentage" | "fixed";
  value: number;
  subtotalCents: number;
  maxDiscountCents: number | null;
}): number {
  let discount =
    params.type === "percentage"
      ? Math.round((params.subtotalCents * params.value) / 100)
      : params.value;

  if (params.maxDiscountCents !== null && discount > params.maxDiscountCents) {
    discount = params.maxDiscountCents;
  }

  return Math.max(0, Math.min(discount, params.subtotalCents));
}
