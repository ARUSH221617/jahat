"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useCart } from "@/hooks/use-cart";
import { isDigitalProductType } from "@/lib/cart-store";
import { Button } from "@/components/ui/button";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  GraduationCap,
  BookOpen,
  Package,
  CheckCircle,
  Tag,
  Sparkles,
  AlertCircle,
  Shield,
  Zap,
  Headphones,
  ChevronLeft,
  X,
} from "lucide-react";

const TYPE_ICON: Record<string, { icon: any; label: string; color: string; bg: string; gradient: string }> = {
  course: {
    icon: GraduationCap,
    label: "دوره آموزشی",
    color: "text-violet-600",
    bg: "bg-violet-50",
    gradient: "from-violet-500/20 to-purple-500/20",
  },
  product: {
    icon: ShoppingBag,
    label: "محصول",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    gradient: "from-emerald-500/20 to-teal-500/20",
  },
};

function formatPrice(price: number, currency: string) {
  if (price === 0) return "رایگان";
  const isIrt = currency === "IRT";
  const display = isIrt ? Math.floor(price / 10) : price;
  const unit = isIrt ? "تومان" : "ریال";
  return `${display.toLocaleString("fa-IR")} ${unit}`;
}

/* ─── Animated number for order summary ─── */
function AnimatedPrice({ value, currency = "IRR", className }: { value: number; currency?: string; className?: string }) {
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) return;
    prevRef.current = to;

    const duration = 400;
    const start = performance.now();

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setDisplayed(Math.round(from + (to - from) * eased));
      if (progress < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }, [value]);

  const isIRT = (currency || "").toUpperCase() === "IRT";
  const displayVal = isIRT ? Math.floor(displayed / 10) : displayed;
  const unit = isIRT ? "تومان" : "ریال";

  if (value === 0) return <span className={className}>رایگان</span>;
  return <span className={className}>{displayVal.toLocaleString("fa-IR")} {unit}</span>;
}

/* ─── Step indicator ─── */
function StepIndicator() {
  const steps = [
    { label: "سبد خرید", active: true },
    { label: "اطلاعات پرداخت", active: false },
    { label: "تکمیل خرید", active: false },
  ];

  return (
    <div className="flex items-center justify-center gap-1 sm:gap-2 mb-8 sm:mb-10">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-1 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition-all duration-300 ${
                step.active
                  ? "bg-linear-to-br from-primary to-primary/70 text-white shadow-lg shadow-primary/30 scale-110"
                  : "bg-slate-100 text-slate-400"
              }`}
            >
              {i + 1}
            </div>
            <span
              className={`text-[11px] sm:text-xs font-bold hidden sm:block ${
                step.active ? "text-primary" : "text-slate-400"
              }`}
            >
              {step.label}
            </span>
          </div>
          {i < 2 && (
            <div className="w-8 sm:w-16 h-0.5 mx-1 rounded-full bg-slate-200 overflow-hidden">
              {step.active && (
                <div className="h-full w-1/2 bg-linear-to-l from-primary/70 to-primary rounded-full animate-pulse" />
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function CartPage() {
  const {
    items,
    hydrated,
    currency,
    formatPrice,
    removeItem,
    updateQuantity,
    clearCart,
    totalItems,
    totalPrice,
  } = useCart();

  const [coupon, setCoupon] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("jahat_coupon");
      if (saved) {
        const parsed = JSON.parse(saved);
        setCoupon(parsed.code || "");
        setDiscountPercent(parsed.discountPercent || 0);
        setCouponApplied(true);
      }
    } catch {}
  }, []);

  const discount = couponApplied ? discountPercent / 100 : 0;
  const priceAfterDiscount = totalPrice * (1 - discount);
  const discountAmount = totalPrice * discount;

  const handleRemoveItem = (id: string) => {
    setRemovingId(id);
    setTimeout(() => {
      removeItem(id);
      setRemovingId(null);
    }, 300);
  };

  const handleApplyCoupon = async () => {
    if (!coupon.trim()) {
      setCouponError("کد تخفیف را وارد کنید");
      setCouponApplied(false);
      setDiscountPercent(0);
      try {
        sessionStorage.removeItem("jahat_coupon");
      } catch {}
      return;
    }
    setCouponLoading(true);
    try {
      const res = await fetch(`/api/coupons/validate?code=${encodeURIComponent(coupon.trim())}`);
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountPercent(data.discountPercent);
        setCouponApplied(true);
        setCouponError("");
        try {
          sessionStorage.setItem(
            "jahat_coupon",
            JSON.stringify({ code: coupon.trim(), discountPercent: data.discountPercent })
          );
        } catch {}
      } else {
        setCouponError(data.error || "کد تخفیف معتبر نیست");
        setCouponApplied(false);
        setDiscountPercent(0);
        try {
          sessionStorage.removeItem("jahat_coupon");
        } catch {}
      }
    } catch (err) {
      console.error(err);
      setCouponError("خطا در ارتباط با سرور");
      setCouponApplied(false);
      setDiscountPercent(0);
      try {
        sessionStorage.removeItem("jahat_coupon");
      } catch {}
    } finally {
      setCouponLoading(false);
    }
  };

  /* ─── Loading skeleton ─── */
  if (!hydrated) {
    return (
      <div className="min-h-screen pt-28 sm:pt-32 pb-20 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10">
        <title>سبد خرید | جهت</title>
        <div className="container mx-auto px-4 max-w-6xl">
          {/* Skeleton step indicator */}
          <div className="flex items-center justify-center gap-3 mb-10">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-slate-200 animate-pulse" />
                <div className="w-16 h-3 rounded bg-slate-200 animate-pulse hidden sm:block" />
                {i < 3 && <div className="w-16 h-0.5 bg-slate-200 mx-1" />}
              </div>
            ))}
          </div>
          <div className="grid lg:grid-cols-5 gap-6 lg:gap-8">
            <div className="lg:col-span-3 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="bg-white/80 rounded-3xl border border-slate-100/80 p-5 sm:p-6 animate-pulse">
                  <div className="flex gap-4 sm:gap-5">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-3">
                      <div className="w-20 h-5 rounded-full bg-slate-200" />
                      <div className="w-3/4 h-5 rounded-lg bg-slate-200" />
                      <div className="w-1/3 h-6 rounded-lg bg-slate-200" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="lg:col-span-2">
              <div className="bg-white/80 rounded-3xl border border-slate-100/80 p-6 h-96 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen pt-28 sm:pt-32 pb-20 font-sans relative overflow-hidden"
      dir="rtl"
    >
      <title>سبد خرید | جهت</title>

      {/* ─── Animated background ─── */}
      <div className="absolute inset-0 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10 -z-20" />
      <div className="absolute top-0 right-0 w-150 h-150 bg-linear-to-br from-primary/[0.07] to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-125 h-125 bg-linear-to-tr from-violet-500/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />
      <div className="absolute top-1/2 left-1/3 w-75 h-75 bg-linear-to-br from-amber-400/4 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl relative z-10">
        {/* Step indicator */}
        <StepIndicator />

        {/* Page header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-linear-to-br from-primary to-primary/70 flex items-center justify-center shadow-xl shadow-primary/20 transition-transform hover:scale-105">
              <ShoppingCart className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold bg-linear-to-l from-primary to-primary/70 bg-clip-text text-transparent">
                سبد خرید
              </h1>
              {items.length > 0 && (
                <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold me-1">
                    {totalItems.toLocaleString("fa-IR")}
                  </span>
                  آیتم در سبد شما
                </p>
              )}
            </div>
          </div>
          <Link href="/courses">
            <Button
              variant="outline"
              className="border-2 border-slate-200 text-slate-600 hover:bg-primary hover:text-white hover:border-primary rounded-2xl font-bold transition-all duration-300 group"
            >
              <ChevronLeft className="h-4 w-4 ms-1 transition-transform group-hover:-translate-x-0.5" />
              ادامه خرید
            </Button>
          </Link>
        </div>

        {items.length === 0 ? (
          /* ─── Empty state ─── */
          <div className="max-w-lg mx-auto text-center py-16 sm:py-24 animate-fade-in">
            {/* Floating icons animation */}
            <div className="relative w-44 h-44 mx-auto mb-8">
              <div className="absolute inset-0 rounded-full bg-linear-to-br from-slate-100 to-primary/10 animate-pulse" />
              <div className="absolute inset-0 flex items-center justify-center">
                <ShoppingCart className="h-20 w-20 text-slate-300" />
              </div>
              {/* Floating mini icons */}
              <div className="absolute -top-2 -right-2 w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: "0s", animationDuration: "3s" }}>
                <GraduationCap className="h-5 w-5 text-violet-500" />
              </div>
              <div className="absolute -bottom-1 -left-3 w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: "0.5s", animationDuration: "3.5s" }}>
                <ShoppingBag className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="absolute top-1/2 -left-5 w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: "1s", animationDuration: "4s" }}>
                <BookOpen className="h-4 w-4 text-amber-500" />
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-extrabold bg-linear-to-l from-primary to-primary/70 bg-clip-text text-transparent">
                سبد خرید شما خالی است
              </h2>
              <p className="text-slate-500 font-medium leading-relaxed max-w-sm mx-auto">
                هنوز هیچ محصول یا دوره‌ای به سبد خرید اضافه نکرده‌اید. همین حالا شروع کنید!
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-6">
              <Link href="/courses">
                <Button className="bg-linear-to-l from-primary to-primary/70 hover:from-primary/90 hover:to-primary/60 text-white font-bold px-8 py-6 rounded-2xl shadow-xl shadow-primary/20 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-primary/30 group">
                  <GraduationCap className="h-5 w-5 me-2 transition-transform group-hover:scale-110" />
                  مشاهده دوره‌ها و محصولات
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-5 gap-6 lg:gap-8 items-start">
            {/* ─── Cart items (3 cols) ─── */}
            <div className="lg:col-span-3 space-y-4">
              {/* Bulk clear */}
              <div className="flex justify-between items-center">
                <p className="text-xs text-slate-400 font-medium">
                  {items.length.toLocaleString("fa-IR")} محصول در سبد
                </p>
                <button
                  onClick={clearCart}
                  className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-500 transition-all duration-200 font-bold py-1.5 px-3 rounded-xl hover:bg-red-50 group"
                >
                  <Trash2 className="h-3.5 w-3.5 transition-transform group-hover:scale-110" />
                  پاک کردن سبد
                </button>
              </div>

              {/* Cart item cards */}
              {items.map((item, index) => {
                const cfg = TYPE_ICON[item.type] || TYPE_ICON.product;
                const TypeIcon = cfg.icon;
                const isRemoving = removingId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`group relative bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm hover:shadow-xl transition-all duration-500 overflow-hidden ${
                      isRemoving ? "opacity-0 scale-95 -translate-x-4" : "opacity-100 scale-100"
                    }`}
                    style={{
                      animationDelay: `${index * 80}ms`,
                      transitionDelay: isRemoving ? "0ms" : `${index * 40}ms`,
                    }}
                  >
                    {/* Colored top accent line */}
                    <div className={`h-0.75 bg-linear-to-l ${cfg.gradient}`} />

                    <div className="flex gap-4 sm:gap-5 p-4 sm:p-5">
                      {/* Thumbnail */}
                      <Link
                        href={item.type === "course" ? `/courses/${item.slug || item.id}` : `/products/${item.slug || item.id}`}
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 shadow-sm group-hover:shadow-md transition-shadow duration-300 relative">
                          {item.thumbnail ? (
                            <img
                              src={item.thumbnail}
                              alt={item.title}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                            />
                          ) : (
                            <div className={`w-full h-full flex items-center justify-center bg-linear-to-br ${cfg.gradient}`}>
                              <TypeIcon className={`h-8 w-8 ${cfg.color}`} />
                            </div>
                          )}
                        </div>
                      </Link>

                      {/* Info */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 sm:gap-3">
                        <div className="space-y-1.5">
                          {/* Type badge + meta */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full border ${cfg.bg} ${cfg.color} border-current/10`}
                            >
                              <TypeIcon className="h-3 w-3" />
                              {cfg.label}
                            </span>
                            {item.meta && (
                              <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium">{item.meta}</span>
                            )}
                          </div>

                          {/* Title */}
                          <Link
                            href={item.type === "course" ? `/courses/${item.slug || item.id}` : `/products/${item.slug || item.id}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <h3 className="font-extrabold text-primary text-sm sm:text-[15px] leading-snug hover:text-primary/80 transition-colors duration-200 line-clamp-2">
                              {item.title}
                            </h3>
                          </Link>
                        </div>

                        {/* Bottom: quantity + price + remove */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {/* Quantity stepper: locked to 1 for digital products */}
                          {isDigitalProductType(item.type) ? (
                            <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 rounded-xl border border-slate-100 text-xs font-bold text-slate-500">
                              <span>تعداد:</span>
                              <span className="font-extrabold text-primary">۱</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-0 bg-slate-50 rounded-xl border border-slate-100 overflow-hidden">
                              <button
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                                className="w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-red-500 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-500"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-8 text-center text-sm font-extrabold text-primary select-none">
                                {item.quantity.toLocaleString("fa-IR")}
                              </span>
                              <button
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                className="w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-primary/10 hover:text-primary transition-all duration-200"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          )}

                          {/* Price + Remove */}
                          <div className="flex items-center gap-2 sm:gap-3">
                            <div className="text-left">
                              <p className="font-extrabold text-primary text-sm sm:text-base tabular-nums">
                                {formatPrice(item.price * item.quantity, item.currency)}
                              </p>
                              {item.quantity > 1 && (
                                <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium">
                                  هر واحد: {formatPrice(item.price, item.currency)}
                                </p>
                              )}
                            </div>
                            <button
                              onClick={() => handleRemoveItem(item.id)}
                              className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center transition-all duration-200 border border-transparent hover:border-red-100 group/del"
                              aria-label="حذف"
                            >
                              <X className="h-3.5 w-3.5 transition-transform group-hover/del:rotate-90 duration-300" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* ─── Quick links ─── */}
              <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-slate-100/80 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <h3 className="font-extrabold text-primary text-sm">بیشتر کاوش کنید</h3>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Link href="/courses">
                    <div className="flex items-center gap-2 bg-violet-50/80 border border-violet-100 hover:border-violet-300 rounded-2xl px-4 py-2.5 transition-all duration-200 cursor-pointer hover:shadow-sm group">
                      <GraduationCap className="h-4 w-4 text-violet-600 transition-transform group-hover:scale-110" />
                      <span className="text-xs font-bold text-violet-700">دوره‌های آموزشی</span>
                    </div>
                  </Link>
                  <Link href="/courses?type=PRODUCT">
                    <div className="flex items-center gap-2 bg-emerald-50/80 border border-emerald-100 hover:border-emerald-300 rounded-2xl px-4 py-2.5 transition-all duration-200 cursor-pointer hover:shadow-sm group">
                      <ShoppingBag className="h-4 w-4 text-emerald-600 transition-transform group-hover:scale-110" />
                      <span className="text-xs font-bold text-emerald-700">محصولات</span>
                    </div>
                  </Link>
                  <Link href="/courses?type=BOOK">
                    <div className="flex items-center gap-2 bg-amber-50/80 border border-amber-100 hover:border-amber-300 rounded-2xl px-4 py-2.5 transition-all duration-200 cursor-pointer hover:shadow-sm group">
                      <BookOpen className="h-4 w-4 text-amber-600 transition-transform group-hover:scale-110" />
                      <span className="text-xs font-bold text-amber-700">کتاب‌ها</span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            {/* ─── Order summary (2 cols) ─── */}
            <div className="lg:col-span-2 sticky top-28">
              <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-slate-100/80 shadow-2xl shadow-slate-200/40 overflow-hidden">
                {/* Gradient header */}
                <div className="relative bg-linear-to-bl from-primary via-primary/80 to-primary/60 px-6 py-6 text-white overflow-hidden">
                  {/* Decorative circles */}
                  <div className="absolute -top-6 -left-6 w-20 h-20 rounded-full bg-white/10 blur-md" />
                  <div className="absolute -bottom-4 -right-4 w-16 h-16 rounded-full bg-white/5 blur-lg" />
                  <div className="relative z-10">
                    <h2 className="font-extrabold text-lg flex items-center gap-2">
                      <Package className="h-5 w-5" />
                      خلاصه سفارش
                    </h2>
                    <p className="text-xs text-white/75 mt-1 font-medium">
                      {totalItems.toLocaleString("fa-IR")} آیتم
                    </p>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  {/* Price breakdown */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500 font-medium">جمع کل</span>
                      <AnimatedPrice value={totalPrice} currency={currency} className="font-bold text-slate-700 tabular-nums" />
                    </div>

                    {couponApplied && (
                      <div className="flex justify-between items-center text-sm bg-green-50/80 rounded-xl px-3 py-2 border border-green-100">
                        <span className="font-medium text-green-600 flex items-center gap-1.5">
                          <Tag className="h-3.5 w-3.5" />
                          تخفیف ({discountPercent.toLocaleString("fa-IR")}٪)
                        </span>
                        <span className="font-bold text-green-600 tabular-nums">
                          −{formatPrice(discountAmount)}
                        </span>
                      </div>
                    )}

                    {/* Divider */}
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-dashed border-slate-200" />
                      </div>
                      <div className="relative flex justify-center">
                        <span className="bg-white px-3 text-slate-300 text-[10px]">●</span>
                      </div>
                    </div>

                    {/* Total payable */}
                    <div className="flex justify-between items-center bg-linear-to-l from-primary/5 to-primary/10 rounded-2xl px-4 py-3 border border-primary/10">
                      <span className="font-extrabold text-primary text-sm sm:text-base">قابل پرداخت</span>
                      <AnimatedPrice
                        value={priceAfterDiscount}
                        currency={currency}
                        className="font-extrabold text-primary text-base sm:text-lg tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Coupon input */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-primary" />
                      کد تخفیف دارید؟
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={coupon}
                          onChange={(e) => {
                            setCoupon(e.target.value);
                            setCouponError("");
                          }}
                          placeholder="کد را وارد کنید"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 font-medium bg-slate-50/50"
                        />
                        {couponApplied && (
                          <CheckCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-500" />
                        )}
                      </div>
                      <Button
                        onClick={handleApplyCoupon}
                        disabled={couponLoading}
                        size="sm"
                        className="bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all duration-200 px-5 disabled:opacity-60 shadow-sm hover:shadow-md"
                      >
                        {couponLoading ? (
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          "اعمال"
                        )}
                      </Button>
                    </div>
                    {couponApplied && (
                      <p className="text-xs text-green-600 font-bold flex items-center gap-1.5 bg-green-50 rounded-lg px-2.5 py-1.5">
                        <CheckCircle className="h-3.5 w-3.5" />
                        کد تخفیف با موفقیت اعمال شد!
                      </p>
                    )}
                    {couponError && (
                      <p className="text-xs text-red-500 font-bold flex items-center gap-1.5 bg-red-50 rounded-lg px-2.5 py-1.5">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {couponError}
                      </p>
                    )}
                  </div>

                  {/* Checkout button */}
                  <Link href="/cart/checkout" className="w-full block">
                    <Button className="w-full bg-linear-to-l from-primary to-primary/70 hover:from-primary/90 hover:to-primary/60 text-white font-extrabold py-6 rounded-2xl shadow-xl shadow-primary/20 transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl hover:shadow-primary/30 text-base group">
                      <Zap className="h-5 w-5 me-2 transition-transform group-hover:scale-110" />
                      پرداخت و تکمیل خرید
                    </Button>
                  </Link>

                  {/* Trust badges */}
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    {[
                      { icon: Shield, text: "پرداخت امن و رمزگذاری‌شده", color: "text-primary" },
                      { icon: Zap, text: "دسترسی فوری بعد از پرداخت", color: "text-amber-500" },
                      { icon: Headphones, text: "پشتیبانی ۲۴/۷ آنلاین", color: "text-emerald-500" },
                    ].map((trust, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 text-xs text-slate-500 font-medium">
                        <trust.icon className={`h-4 w-4 ${trust.color} shrink-0`} />
                        {trust.text}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
