"use client";

import { useState } from "react";
import { ShoppingCart, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart, type CartItem } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";

interface AddToCartButtonProps {
  item: Omit<CartItem, "quantity">;
  size?: "sm" | "default" | "lg";
  className?: string;
  showIcon?: boolean;
  label?: string;
}

export function AddToCartButton({
  item,
  size = "default",
  className = "",
  showIcon = true,
  label,
}: AddToCartButtonProps) {
  const { addItem, isInCart } = useCart();
  const { toast } = useToast();
  const [justAdded, setJustAdded] = useState(false);

  const inCart = isInCart(item.id);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(item);
    setJustAdded(true);
    toast({
      title: "به سبد خرید اضافه شد",
      description: item.title,
    });
    setTimeout(() => setJustAdded(false), 2000);
  };

  if (inCart) {
    return (
      <Button
        size={size}
        className={`bg-green-600 hover:bg-green-700 text-white rounded-2xl font-bold transition-all ${className}`}
        asChild
      >
        <a href="/cart" onClick={(e) => e.stopPropagation()}>
          {showIcon && <Check className="h-4 w-4 me-2" />}
          {label ? label : "در سبد خرید"}
        </a>
      </Button>
    );
  }

  return (
    <Button
      size={size}
      onClick={handleClick}
      className={`bg-[#004e75] hover:bg-[#219ebc] text-white rounded-2xl font-bold shadow-md transition-all hover:scale-[1.02] ${justAdded ? "scale-95" : ""} ${className}`}
    >
      {showIcon && <ShoppingCart className={`h-4 w-4 ${label ? "me-2" : ""}`} />}
      {label ?? null}
    </Button>
  );
}
