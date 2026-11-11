"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import {
  ShoppingBag,
  GraduationCap,
  Package,
  CheckCircle,
  Download,
  BookOpen,
  Home,
  Headphones,
  Copy,
  Tag,
  PartyPopper,
  ArrowLeft,
  Clock,
  Shield,
} from "lucide-react";

const TYPE_ICON: Record<
  string,
  { icon: any; color: string; bg: string; label: string }
> = {
  course: {
    icon: GraduationCap,
    color: "text-violet-600",
    bg: "bg-violet-50",
    label: "دوره آموزشی",
  },
  product: {
    icon: ShoppingBag,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    label: "محصول",
  },
};

/* ─── Step indicator ─── */
function StepIndicator() {
  return (
    <div className="flex items-center justify-center gap-1 sm:gap-2 mb-8 sm:mb-10">
      {[
        { label: "سبد خرید" },
        { label: "اطلاعات پرداخت" },
        { label: "تکمیل خرید" },
      ].map((step, i) => (
        <div key={i} className="flex items-center gap-1 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition-all duration-300 ${
                i === 2
                  ? "bg-linear-to-br from-primary to-primary/70 text-white shadow-lg shadow-primary/30 scale-110"
                  : "bg-primary text-white"
              }`}
            >
              {i < 2 ? <CheckCircle className="h-4 w-4" /> : i + 1}
            </div>
            <span
              className={`text-[11px] sm:text-xs font-bold hidden sm:block ${
                i === 2 ? "text-primary" : "text-primary"
              }`}
            >
              {step.label}
            </span>
          </div>
          {i < 2 && (
            <div className="w-8 sm:w-16 h-0.5 mx-1 rounded-full bg-primary overflow-hidden">
              <div className="h-full w-full bg-primary rounded-full" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── Confetti particles ─── */
function Confetti() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const colors = [
    "#2d38c8",
    "#ffcb00",
    "#f59e0b",
    "#8b5cf6",
    "#10b981",
    "#ef4444",
  ];

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none -z-5">
      {Array.from({ length: 30 }).map((_, i) => {
        const color = colors[i % colors.length];
        const left = `${(i * 37) % 100}%`;
        const delay = `${((i * 13) % 20) / 10}s`;
        const duration = `${2 + ((i * 7) % 20) / 10}s`;
        const size = 4 + (i % 6);

        return (
          <div
            key={i}
            className="absolute animate-confetti-fall"
            style={{
              left,
              top: "-10px",
              animationDelay: delay,
              animationDuration: duration,
            }}
          >
            <div
              className="rounded-sm rotate-45"
              style={{
                width: `${size}px`,
                height: `${size}px`,
                backgroundColor: color,
                opacity: 0.7,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

interface OrderData {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  items: {
    id: string;
    title: string;
    type: string;
    quantity: number;
    price: number;
    currency: string;
  }[];
  totalPrice: number;
  discountPercent: number;
  couponCode: string;
  priceAfterDiscount: number;
  timestamp: number;
}

function CompletePageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clearCart } = useCart();

  const [order, setOrder] = useState<OrderData | null>(null);
  const [trackingCode, setTrackingCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [showConfetti, setShowConfetti] = useState(true);
  const [loading, setLoading] = useState(false);
  const [currency, setCurrency] = useState<string>("IRR");

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((settings) => {
        if (settings?.currency) setCurrency(settings.currency);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const orderId = searchParams.get("orderId");
    const refId = searchParams.get("refId");

    // If orderId and refId are present in URL, fetch dynamic order details from SQLite DB
    if (orderId) {
      setLoading(true);
      fetch(`/api/orders/${orderId}`)
        .then((res) => {
          if (!res.ok) throw new Error("Order not found");
          return res.json();
        })
        .then((dbOrder) => {
          const discountPct =
            dbOrder.totalPrice > 0
              ? Math.round((dbOrder.discountAmount / dbOrder.totalPrice) * 100)
              : 0;

          setOrder({
            firstName: dbOrder.firstName,
            lastName: dbOrder.lastName,
            phone: dbOrder.phone,
            email: dbOrder.email || "",
            items:
              dbOrder.items?.map((item: any) => ({
                id: item.productId,
                title: item.product?.title || "محصول جهت",
                type: item.product?.type === "COURSE" ? "course" : "product",
                quantity: item.quantity,
                price: item.price,
                currency: "IRR",
              })) || [],
            totalPrice: dbOrder.totalPrice,
            discountPercent: discountPct,
            couponCode: dbOrder.couponCode || "",
            priceAfterDiscount: dbOrder.priceAfterDiscount,
            timestamp: new Date(dbOrder.createdAt).getTime(),
          });

          setTrackingCode(dbOrder.trackingCode || "");
          clearCart();

          try {
            sessionStorage.removeItem("jahat_checkout");
            sessionStorage.removeItem("jahat_coupon");
          } catch {}
        })
        .catch((err) => {
          console.error(err);
          router.replace("/cart");
        })
        .finally(() => setLoading(false));
      return;
    }

    // Fallback: load from sessionStorage if no URL query params
    try {
      const saved = sessionStorage.getItem("jahat_checkout");
      if (saved) {
        const parsed = JSON.parse(saved);
        setOrder(parsed);

        const code = parsed.trackingCode || "";
        setTrackingCode(code);

        clearCart();
        sessionStorage.removeItem("jahat_checkout");
        sessionStorage.removeItem("jahat_coupon");
      } else {
        router.replace("/cart");
      }
    } catch {
      router.replace("/cart");
    }
  }, [searchParams, router, clearCart]);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(trackingCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (!order) {
    return (
      <div className="min-h-screen pt-28 sm:pt-32 pb-20 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10">
        <title>تکمیل خرید | جهت</title>
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="flex items-center justify-center gap-3 mb-10">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-slate-200 animate-pulse" />
                <div className="w-16 h-3 rounded bg-slate-200 animate-pulse hidden sm:block" />
                {i < 3 && <div className="w-16 h-0.5 bg-slate-200 mx-1" />}
              </div>
            ))}
          </div>
          <div className="max-w-xl mx-auto bg-white/80 rounded-3xl border border-slate-100/80 p-10 animate-pulse text-center">
            <div className="w-20 h-20 rounded-full bg-slate-200 mx-auto mb-6" />
            <div className="w-48 h-6 rounded bg-slate-200 mx-auto mb-3" />
            <div className="w-64 h-4 rounded bg-slate-200 mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  const hasCourses = order.items.some((i) => i.type === "course");
  const hasProducts = order.items.some((i) => i.type === "product");

  return (
    <div
      className="min-h-screen pt-28 sm:pt-32 pb-20 font-sans relative overflow-hidden"
      dir="rtl"
    >
      <title>تکمیل خرید | جهت</title>

      {/* Background */}
      <div className="absolute inset-0 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10 -z-20" />
      <div className="absolute top-0 right-0 w-150 h-150 bg-linear-to-br from-primary/[0.07] to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-125 h-125 bg-linear-to-tr from-emerald-500/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* Confetti */}
      {showConfetti && <Confetti />}

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl relative z-10">
        <StepIndicator />

        {/* ─── Success hero ─── */}
        <div className="text-center mb-8 sm:mb-10">
          {/* Animated success icon */}
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full bg-linear-to-br from-emerald-100 to-green-50 animate-pulse" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-linear-to-br from-emerald-400 to-green-500 flex items-center justify-center shadow-xl shadow-emerald-500/30">
                <CheckCircle className="h-8 w-8 sm:h-10 sm:w-10 text-white" />
              </div>
            </div>
            {/* Floating party icon */}
            <div
              className="absolute -top-1 -right-1 w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shadow-md animate-bounce"
              style={{ animationDuration: "2s" }}
            >
              <PartyPopper className="h-4 w-4 text-amber-500" />
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold bg-linear-to-l from-emerald-600 to-green-500 bg-clip-text text-transparent mb-2">
            خرید شما با موفقیت انجام شد!
          </h1>
          <p className="text-slate-500 font-medium text-sm sm:text-base max-w-md mx-auto leading-relaxed">
            {order.firstName} عزیز، سفارش شما با موفقیت ثبت شد. از اعتماد شما
            سپاسگزاریم.
          </p>
        </div>

        {/* ─── Tracking code card ─── */}
        <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 sm:p-7 mb-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-right">
              <p className="text-xs text-slate-500 font-medium mb-1">
                کد پیگیری سفارش
              </p>
              <p
                className="text-lg sm:text-xl font-extrabold text-primary tracking-wider font-mono"
                dir="ltr"
              >
                {trackingCode}
              </p>
            </div>
            <Button
              onClick={handleCopyCode}
              variant="outline"
              className={`border-2 rounded-xl font-bold transition-all duration-300 ${
                copied
                  ? "border-emerald-300 text-emerald-600 bg-emerald-50"
                  : "border-slate-200 text-slate-600 hover:border-primary hover:text-primary"
              }`}
            >
              {copied ? (
                <>
                  <CheckCircle className="h-4 w-4 me-1.5" />
                  کپی شد!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 me-1.5" />
                  کپی کد
                </>
              )}
            </Button>
          </div>
        </div>

        {/* ─── Order details card ─── */}
        <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm overflow-hidden mb-6">
          <div className="relative bg-linear-to-bl from-primary via-primary/80 to-primary/60 px-6 py-5 text-white overflow-hidden">
            <div className="absolute -top-6 -left-6 w-20 h-20 rounded-full bg-white/10 blur-md" />
            <div className="relative z-10">
              <h2 className="font-extrabold text-base flex items-center gap-2">
                <Package className="h-5 w-5" />
                جزئیات سفارش
              </h2>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {/* Items */}
            <div className="space-y-3">
              {order.items.map((item, idx) => {
                const cfg = TYPE_ICON[item.type] || TYPE_ICON.product;
                const TypeIcon = cfg.icon;

                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 py-2 border-b border-slate-50 last:border-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cfg.bg}`}
                      >
                        <TypeIcon className={`h-4 w-4 ${cfg.color}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-primary truncate">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-slate-400 font-medium">
                          {cfg.label}{" "}
                          {item.quantity > 1 ? `× ${item.quantity}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs sm:text-sm font-extrabold text-primary tabular-nums whitespace-nowrap">
                      {formatCurrency(item.price * item.quantity, currency)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-dashed border-slate-200" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-slate-300 text-[10px]">
                  ●
                </span>
              </div>
            </div>

            {/* Price summary */}
            <div className="space-y-2.5">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500 font-medium">جمع کل</span>
                <span className="font-bold text-slate-700 tabular-nums">
                  {formatCurrency(order.totalPrice, currency)}
                </span>
              </div>

              {order.discountPercent > 0 && (
                <div className="flex justify-between text-sm bg-green-50/80 rounded-xl px-3 py-2 border border-green-100">
                  <span className="font-medium text-green-600 flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" />
                    تخفیف ({order.discountPercent}٪)
                  </span>
                  <span className="font-bold text-green-600 tabular-nums">
                    −
                    {formatCurrency(
                      Math.floor((order.totalPrice * order.discountPercent) / 100),
                      currency
                    )}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center bg-linear-to-l from-emerald-500/5 to-green-500/5 rounded-2xl px-4 py-3 border border-emerald-100/50">
                <span className="font-extrabold text-emerald-700 text-sm sm:text-base">
                  مبلغ پرداخت شده
                </span>
                <span className="font-extrabold text-emerald-700 text-base sm:text-lg tabular-nums">
                  {formatCurrency(order.priceAfterDiscount, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Next steps cards ─── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          {hasCourses && (
            <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-violet-600" />
              </div>
              <h3 className="font-extrabold text-primary text-sm">
                دوره‌های آموزشی
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium leading-relaxed">
                دوره‌های خریداری شده بلافاصله در حساب شما فعال شده‌اند. وارد
                حساب کاربری شوید و شروع به یادگیری کنید.
              </p>
              <Link href="/dashboard/courses">
                <Button
                  size="sm"
                  className="bg-violet-500 hover:bg-violet-600 text-white rounded-xl font-bold text-xs"
                >
                  <BookOpen className="h-3.5 w-3.5 me-1.5" />
                  مشاهده دوره‌ها
                </Button>
              </Link>
            </div>
          )}

          {hasProducts && (
            <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                <Package className="h-5 w-5 text-amber-600" />
              </div>
              <h3 className="font-extrabold text-primary text-sm">
                ارسال محصولات
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium leading-relaxed">
                محصولات فیزیکی طی ۲ تا ۵ روز کاری ارسال خواهند شد. وضعیت ارسال
                از طریق پیامک اطلاع‌رسانی می‌شود.
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-amber-600 font-bold">
                <Clock className="h-3.5 w-3.5" />۲ تا ۵ روز کاری
              </div>
            </div>
          )}

          {!hasCourses && !hasProducts && (
            <>
              <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Download className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-extrabold text-primary text-sm">
                  دانلود محصولات
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium leading-relaxed">
                  محصولات دیجیتال از طریق حساب کاربری قابل دانلود هستند.
                </p>
              </div>
              <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <Shield className="h-5 w-5 text-emerald-600" />
                </div>
                <h3 className="font-extrabold text-primary text-sm">
                  پشتیبانی
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium leading-relaxed">
                  در صورت هرگونه سوال، تیم پشتیبانی ۲۴/۷ در خدمت شماست.
                </p>
              </div>
            </>
          )}
        </div>

        {/* ─── Action buttons ─── */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/">
            <Button className="bg-linear-to-l from-primary to-primary/70 hover:from-primary/90 hover:to-primary/60 text-white font-bold px-8 py-6 rounded-2xl shadow-xl shadow-primary/20 transition-all duration-300 hover:scale-105 group">
              <Home className="h-5 w-5 me-2 transition-transform group-hover:scale-110" />
              بازگشت به صفحه اصلی
            </Button>
          </Link>
          <Link href="/courses">
            <Button
              variant="outline"
              className="border-2 border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/40 font-bold px-8 py-6 rounded-2xl transition-all duration-300 hover:scale-105 group"
            >
              مشاهده سایر دوره‌ها
              <ArrowLeft className="h-4 w-4 ms-2 rtl:rotate-180 transition-transform group-hover:-translate-x-1" />
            </Button>
          </Link>
        </div>

        {/* Support note */}
        <div className="mt-10 text-center">
          <div className="inline-flex items-center gap-2 bg-white/70 backdrop-blur-sm rounded-2xl border border-slate-100/80 px-5 py-3">
            <Headphones className="h-4 w-4 text-primary" />
            <p className="text-xs text-slate-500 font-medium">
              سوالی دارید؟{" "}
              <Link
                href="/about#contact"
                className="text-primary font-bold hover:underline decoration-accent decoration-2 underline-offset-4"
              >
                با پشتیبانی تماس بگیرید
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompletePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen pt-28 sm:pt-32 pb-20 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10 flex items-center justify-center font-sans">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <CompletePageInner />
    </Suspense>
  );
}
