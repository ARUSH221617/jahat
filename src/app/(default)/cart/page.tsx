"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  ShoppingBag,
  GraduationCap,
  BookOpen,
  Package,
  Headphones,
  CheckCircle,
  Tag,
  Sparkles,
  AlertCircle,
} from "lucide-react";


const TYPE_ICON: Record<string, { icon: any; label: string; color: string; bg: string }> = {
  course: { icon: GraduationCap, label: "دوره آموزشی", color: "text-violet-700", bg: "bg-violet-50" },
  product: { icon: ShoppingBag, label: "محصول", color: "text-emerald-700", bg: "bg-emerald-50" },
};

function formatPrice(price: number, currency: string) {
  if (price === 0) return "رایگان";
  const isIrt = currency === "IRT";
  const display = isIrt ? Math.floor(price / 10) : price;
  const unit = isIrt ? "تومان" : "ریال";
  return `${display.toLocaleString("fa-IR")} ${unit}`;
}

export default function CartPage() {
  const {
    items,
    hydrated,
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
  const discount = couponApplied ? discountPercent / 100 : 0;

  const priceAfterDiscount = totalPrice * (1 - discount);
  const discountAmount = totalPrice * discount;

  const handleApplyCoupon = async () => {
    if (!coupon.trim()) {
      setCouponError("کد تخفیف را وارد کنید");
      setCouponApplied(false);
      setDiscountPercent(0);
      return;
    }
    try {
      const res = await fetch(`/api/coupons/validate?code=${encodeURIComponent(coupon.trim())}`);
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountPercent(data.discountPercent);
        setCouponApplied(true);
        setCouponError("");
      } else {
        setCouponError(data.error || "کد تخفیف معتبر نیست");
        setCouponApplied(false);
        setDiscountPercent(0);
      }
    } catch (err) {
      console.error(err);
      setCouponError("خطا در ارتباط با سرور");
      setCouponApplied(false);
      setDiscountPercent(0);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen pt-32 pb-20 bg-linear-to-br from-blue-50 via-white to-indigo-50">
        <title>سبد خرید | جهت</title>
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-3 mb-8 animate-pulse">
            <div className="w-10 h-10 rounded-2xl bg-slate-200" />
            <div className="w-32 h-8 rounded-xl bg-slate-200" />
          </div>
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="bg-white rounded-3xl border border-slate-100 p-6 animate-pulse">
                  <div className="flex gap-4">
                    <div className="w-24 h-24 rounded-2xl bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-3">
                      <div className="w-3/4 h-5 rounded bg-slate-200" />
                      <div className="w-1/2 h-4 rounded bg-slate-200" />
                      <div className="w-1/4 h-6 rounded bg-slate-200" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-3xl border border-slate-100 p-6 h-80 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-32 pb-20 bg-linear-to-br from-blue-50 via-white to-indigo-50 font-sans" dir="rtl">
      <title>سبد خرید | جهت</title>
      {/* Decorative blobs */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Page header */}
        <div className="flex items-center justify-between mb-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#004e75] flex items-center justify-center shadow-lg shadow-[#004e75]/20">
              <ShoppingCart className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#004e75]">سبد خرید</h1>
              {items.length > 0 && (
                <p className="text-sm text-slate-500 font-medium mt-0.5">
                  {totalItems} آیتم در سبد شما
                </p>
              )}
            </div>
          </div>
          <Link href="/products">
            <Button variant="outline" className="border-2 border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-[#219ebc] hover:text-[#219ebc] rounded-2xl font-bold transition-all">
              <ArrowLeft className="h-4 w-4 ms-2 rtl:rotate-180" />
              ادامه خرید
            </Button>
          </Link>
        </div>

        {items.length === 0 ? (
          /* ─── Empty state ─── */
          <div className="max-w-md mx-auto text-center py-24 space-y-6">
            <div className="w-32 h-32 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
              <ShoppingCart className="h-16 w-16 text-slate-300" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold text-[#004e75]">سبد خرید شما خالی است</h2>
              <p className="text-slate-500 font-medium leading-relaxed">
                هنوز هیچ محصول یا دوره‌ای به سبد خرید اضافه نکرده‌اید. همین حالا کاوش کنید!
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link href="/courses">
                <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold px-8 py-6 rounded-2xl shadow-lg shadow-cyan-500/20 transition-all hover:scale-105">
                  <GraduationCap className="h-5 w-5 me-2" />
                  مشاهده دوره‌ها
                </Button>
              </Link>
              <Link href="/products">
                <Button variant="outline" className="border-2 border-[#004e75] text-[#004e75] hover:bg-blue-50 font-bold px-8 py-6 rounded-2xl transition-all hover:scale-105">
                  <ShoppingBag className="h-5 w-5 me-2" />
                  مشاهده محصولات
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-8 items-start">

            {/* ─── Cart items ─── */}
            <div className="lg:col-span-2 space-y-4">
              {/* Bulk clear */}
              <div className="flex justify-end">
                <button
                  onClick={clearCart}
                  className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors font-bold py-1 px-2 rounded-lg hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  پاک کردن سبد
                </button>
              </div>

              {items.map((item) => {
                const cfg = TYPE_ICON[item.type] || TYPE_ICON.product;
                const TypeIcon = cfg.icon;

                return (
                  <div
                    key={item.id}
                    className="group bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 overflow-hidden"
                  >
                    <div className="flex gap-4 sm:gap-6 p-4 sm:p-6">
                      {/* Thumbnail */}
                      <Link
                        href={item.type === "course" ? `/courses/${item.id}` : `/products/${item.id}`}
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-slate-100 border border-slate-100 shadow-sm">
                          {item.thumbnail ? (
                            <img
                              src={item.thumbnail}
                              alt={item.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className={`w-full h-full flex items-center justify-center ${cfg.bg}`}>
                              <TypeIcon className={`h-8 w-8 ${cfg.color}`} />
                            </div>
                          )}
                        </div>
                      </Link>

                      {/* Info */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                              <TypeIcon className="h-3 w-3" />
                              {cfg.label}
                            </span>
                            {item.meta && (
                              <span className="text-[11px] text-slate-400 font-medium">{item.meta}</span>
                            )}
                          </div>
                          <Link
                            href={item.type === "course" ? `/courses/${item.id}` : `/products/${item.id}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <h3 className="font-extrabold text-[#004e75] text-sm sm:text-base leading-snug hover:text-[#219ebc] transition-colors line-clamp-2">
                              {item.title}
                            </h3>
                          </Link>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {/* Quantity */}
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-sm font-extrabold text-[#004e75]">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-[#219ebc]/10 hover:text-[#219ebc] flex items-center justify-center text-slate-600 transition-colors"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          {/* Price & Remove */}
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="font-extrabold text-[#004e75] text-sm sm:text-base">
                                {formatPrice(item.price * item.quantity, item.currency)}
                              </p>
                              {item.quantity > 1 && (
                                <p className="text-[11px] text-slate-400">
                                  هر واحد: {formatPrice(item.price, item.currency)}
                                </p>
                              )}
                            </div>
                            <button
                              onClick={() => removeItem(item.id)}
                              className="w-8 h-8 rounded-2xl bg-red-50 hover:bg-red-100 text-red-400 hover:text-red-600 flex items-center justify-center transition-colors shrink-0"
                              aria-label="حذف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Suggestions */}
              <div className="bg-white rounded-3xl border border-slate-100 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#219ebc]" />
                  <h3 className="font-extrabold text-[#004e75] text-sm">پیشنهادهای ویژه</h3>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link href="/courses">
                    <div className="flex items-center gap-2 bg-violet-50 border border-violet-100 hover:border-violet-300 rounded-2xl px-4 py-2.5 transition-all cursor-pointer group">
                      <GraduationCap className="h-4 w-4 text-violet-600" />
                      <span className="text-xs font-bold text-violet-700">مشاهده دوره‌ها</span>
                    </div>
                  </Link>
                  <Link href="/products">
                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 hover:border-emerald-300 rounded-2xl px-4 py-2.5 transition-all cursor-pointer">
                      <ShoppingBag className="h-4 w-4 text-emerald-600" />
                      <span className="text-xs font-bold text-emerald-700">محصولات آموزشی</span>
                    </div>
                  </Link>
                  <Link href="/products?type=BOOK">
                    <div className="flex items-center gap-2 bg-amber-50 border border-amber-100 hover:border-amber-300 rounded-2xl px-4 py-2.5 transition-all cursor-pointer">
                      <BookOpen className="h-4 w-4 text-amber-600" />
                      <span className="text-xs font-bold text-amber-700">کتاب‌های آموزشی</span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            {/* ─── Order summary ─── */}
            <div className="sticky top-28">
              <div className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden">
                {/* Header */}
                <div className="bg-linear-to-br from-[#004e75] to-[#219ebc] px-6 py-5 text-white">
                  <h2 className="font-extrabold text-lg">خلاصه سفارش</h2>
                  <p className="text-xs text-cyan-100 mt-0.5">{totalItems} آیتم</p>
                </div>

                <div className="p-6 space-y-5">
                  {/* Price breakdown */}
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm text-slate-600">
                      <span className="font-medium">جمع کل</span>
                      <span className="font-bold text-slate-800">
                        {(totalPrice / 10).toLocaleString("fa-IR")} تومان
                      </span>
                    </div>

                    {couponApplied && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span className="font-medium flex items-center gap-1">
                          <Tag className="h-3.5 w-3.5" />
                          تخفیف کد ({discountPercent.toLocaleString("fa-IR")}٪)
                        </span>
                        <span className="font-bold">
                          −{(discountAmount / 10).toLocaleString("fa-IR")} تومان
                        </span>
                      </div>
                    )}

                    <div className="border-t border-slate-100 pt-3 flex justify-between">
                      <span className="font-extrabold text-[#004e75] text-base">قابل پرداخت</span>
                      <span className="font-extrabold text-[#004e75] text-base">
                        {(priceAfterDiscount / 10).toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  </div>

                  {/* Coupon input */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 flex items-center gap-1">
                      <Tag className="h-3.5 w-3.5 text-[#219ebc]" />
                      کد تخفیف
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={coupon}
                        onChange={(e) => { setCoupon(e.target.value); setCouponError(""); }}
                        placeholder="کد را وارد کنید"
                        className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-1 focus:ring-[#219ebc] transition-all font-medium"
                      />
                      <Button
                        onClick={handleApplyCoupon}
                        size="sm"
                        className="bg-[#004e75] hover:bg-[#219ebc] text-white rounded-xl font-bold transition-colors px-4"
                      >
                        اعمال
                      </Button>
                    </div>
                    {couponApplied && (
                      <p className="text-xs text-green-600 font-bold flex items-center gap-1">
                        <CheckCircle className="h-3.5 w-3.5" />
                        کد تخفیف با موفقیت اعمال شد!
                      </p>
                    )}
                    {couponError && (
                      <p className="text-xs text-red-500 font-bold flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {couponError}
                      </p>
                    )}
                  </div>

                  {/* Checkout button */}
                  <Button className="w-full bg-[#219ebc] hover:bg-[#1a8da9] text-white font-extrabold py-6 rounded-2xl shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02] text-base">
                    پرداخت و تکمیل خرید
                  </Button>

                  {/* Trust badges */}
                  <div className="space-y-2.5 border-t border-slate-100 pt-4">
                    {[
                      { icon: CheckCircle, text: "پرداخت امن و رمزگذاری‌شده" },
                      { icon: CheckCircle, text: "دسترسی فوری بعد از پرداخت" },
                      { icon: CheckCircle, text: "پشتیبانی ۲۴/۷ آنلاین" },
                    ].map((trust, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                        <trust.icon className="h-4 w-4 text-green-500 shrink-0" />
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
