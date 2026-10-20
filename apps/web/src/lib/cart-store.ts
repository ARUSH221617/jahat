// Client cart store helpers and digital product quantity enforcement

export interface CartStoreItem {
  id: string;
  productId?: string;
  slug?: string;
  title: string;
  price: number;
  currency: string;
  thumbnail: string;
  type: "course" | "product" | "bundle" | "book" | "podcast" | string;
  quantity: number;
  meta?: string;
}

export function isDigitalProductType(type?: string): boolean {
  if (!type) return true;
  const normalized = type.toLowerCase().trim();
  return ["course", "product", "bundle", "book", "podcast"].includes(normalized);
}

/**
 * Enforces quantity limits: for all digital products, quantity is strictly capped at 1.
 */
export function enforceItemQuantity(type: string | undefined, requestedQuantity: number): number {
  if (isDigitalProductType(type)) {
    return 1;
  }
  return Math.max(1, requestedQuantity);
}
