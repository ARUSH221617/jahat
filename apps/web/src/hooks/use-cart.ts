"use client";

import { useState, useEffect, useCallback } from "react";
import { isDigitalProductType, enforceItemQuantity, type CartStoreItem } from "@/lib/cart-store";

export type CartItem = CartStoreItem;

const STORAGE_KEY = "jahat_cart";

function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [currency, setCurrency] = useState<string>("IRR");

  // Read from localStorage after mount (avoids SSR mismatch) and fetch site currency
  useEffect(() => {
    setItems(readCart());
    setHydrated(true);

    fetch("/api/settings")
      .then((res) => res.json())
      .then((settings) => {
        if (settings?.currency) {
          setCurrency(settings.currency);
        }
      })
      .catch(() => {});
  }, []);

  const save = useCallback((next: CartItem[]) => {
    setItems(next);
    writeCart(next);
    // Dispatch a custom event so other components (navbar badge) can react
    window.dispatchEvent(new Event("cart-updated"));
  }, []);

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">) => {
      const current = readCart();
      const existing = current.find((i) => i.id === item.id);
      const isDigital = isDigitalProductType(item.type);
      const next = existing
        ? current.map((i) =>
            i.id === item.id ? { ...i, quantity: isDigital ? 1 : i.quantity + 1 } : i
          )
        : [...current, { ...item, quantity: 1 }];
      setItems(next);
      writeCart(next);
      window.dispatchEvent(new Event("cart-updated"));
    },
    []
  );

  const removeItem = useCallback(
    (id: string) => {
      const current = readCart();
      const next = current.filter((i) => i.id !== id);
      setItems(next);
      writeCart(next);
      window.dispatchEvent(new Event("cart-updated"));
    },
    []
  );

  const updateQuantity = useCallback(
    (id: string, quantity: number) => {
      if (quantity < 1) return;
      const current = readCart();
      const target = current.find((i) => i.id === id);
      const finalQuantity = enforceItemQuantity(target?.type, quantity);

      const next = current.map((i) =>
        i.id === id ? { ...i, quantity: finalQuantity } : i
      );
      setItems(next);
      writeCart(next);
      window.dispatchEvent(new Event("cart-updated"));
    },
    []
  );

  const clearCart = useCallback(() => {
    save([]);
  }, [save]);

  const isInCart = useCallback(
    (id: string) => items.some((i) => i.id === id),
    [items]
  );

  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);

  /** Returns the total price in IRR (rial), as stored in database */
  const totalPrice = items.reduce((acc, item) => {
    return acc + (item.price || 0) * item.quantity;
  }, 0);

  /** Formats any price stored in IRR using the current site currency */
  const formatPrice = useCallback(
    (priceInIRR: number, itemCurrency?: string) => {
      const cur = itemCurrency || currency;
      const isIRT = (cur || "").toUpperCase() === "IRT";
      if (!priceInIRR || priceInIRR === 0) return "رایگان";
      const displayValue = isIRT ? Math.floor(priceInIRR / 10) : priceInIRR;
      const unit = isIRT ? "تومان" : "ریال";
      return `${displayValue.toLocaleString("fa-IR")} ${unit}`;
    },
    [currency]
  );

  return {
    items,
    hydrated,
    currency,
    formatPrice,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    isInCart,
    totalItems,
    totalPrice,
  };
}
