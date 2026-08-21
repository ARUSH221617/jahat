"use client";

import { useState, useEffect, useCallback } from "react";

export interface CartItem {
  id: string;
  productId?: string;
  slug?: string;
  title: string;
  price: number;
  currency: string; // "IRR" | "IRT"
  thumbnail: string;
  type: "course" | "product";
  quantity: number;
  /** extra display metadata */
  meta?: string;
}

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

  // Read from localStorage after mount (avoids SSR mismatch)
  useEffect(() => {
    setItems(readCart());
    setHydrated(true);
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
      const next = existing
        ? current.map((i) =>
            i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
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
      const next = current.map((i) => (i.id === id ? { ...i, quantity } : i));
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

  /** Returns the total price in IRR (rial) */
  const totalPrice = items.reduce((acc, item) => {
    const price =
      item.currency === "IRT" ? item.price * 10 : item.price;
    return acc + price * item.quantity;
  }, 0);

  return {
    items,
    hydrated,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    isInCart,
    totalItems,
    totalPrice,
  };
}
