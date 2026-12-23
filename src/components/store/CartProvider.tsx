"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { computeDiscountCents } from "@/lib/pricing";

export interface CartItem {
  productId: number;
  slug: string;
  variantId: number;
  sku: string;
  nameAr: string;
  nameEn: string;
  variantLabelAr: string;
  variantLabelEn: string;
  priceCents: number;
  imageUrl: string;
  maxStock: number;
  quantity: number;
}

export interface AppliedCoupon {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrderCents?: number;
  maxDiscountCents?: number | null;
  discountCents: number;
}

interface CartContextValue {
  items: CartItem[];
  coupon: AppliedCoupon | null;
  couponBelowMinOrder: boolean;
  isOpen: boolean;
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  updateQuantity: (variantId: number, quantity: number) => void;
  removeItem: (variantId: number) => void;
  applyCoupon: (coupon: AppliedCoupon | null) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);
const STORAGE_KEY = "athar-cart-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate persisted guest cart once on client mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          items?: CartItem[];
          coupon?: AppliedCoupon | null;
        };
        if (Array.isArray(parsed.items)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setItems(parsed.items);
        }
        if (parsed.coupon) {
          setCoupon(parsed.coupon);
        }
      }
    } catch {
      // Ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, coupon }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [items, coupon, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback(
    (incoming: Omit<CartItem, "quantity">, quantity = 1) => {
      setItems((prev) => {
        const existing = prev.find((i) => i.variantId === incoming.variantId);
        if (existing) {
          const nextQty = Math.min(
            incoming.maxStock,
            existing.quantity + quantity,
          );
          return prev.map((i) =>
            i.variantId === incoming.variantId
              ? { ...i, ...incoming, quantity: nextQty }
              : i,
          );
        }
        return [
          ...prev,
          {
            ...incoming,
            quantity: Math.min(incoming.maxStock, Math.max(1, quantity)),
          },
        ];
      });
      setIsOpen(true);
    },
    [],
  );

  const updateQuantity = useCallback((variantId: number, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.variantId !== variantId);
      }
      return prev.map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.min(i.maxStock, quantity) }
          : i,
      );
    });
  }, []);

  const removeItem = useCallback((variantId: number) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const applyCoupon = useCallback((next: AppliedCoupon | null) => {
    setCoupon(next);
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setCoupon(null);
  }, []);

  const subtotalCents = useMemo(
    () => items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    [items],
  );

  const couponBelowMinOrder = useMemo(() => {
    if (!coupon || subtotalCents === 0) return false;
    return subtotalCents < (coupon.minOrderCents ?? 0);
  }, [coupon, subtotalCents]);

  const discountCents = useMemo(() => {
    if (!coupon || subtotalCents === 0 || couponBelowMinOrder) return 0;
    return computeDiscountCents({
      type: coupon.type,
      value: coupon.value,
      subtotalCents,
      maxDiscountCents: coupon.maxDiscountCents ?? null,
    });
  }, [coupon, subtotalCents, couponBelowMinOrder]);

  const totalCents = Math.max(0, subtotalCents - discountCents);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        coupon,
        couponBelowMinOrder,
        isOpen,
        itemCount,
        subtotalCents,
        discountCents,
        totalCents,
        openCart,
        closeCart,
        addItem,
        updateQuantity,
        removeItem,
        applyCoupon,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
