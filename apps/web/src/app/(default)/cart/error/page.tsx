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
  AlertCircle,
  XCircle,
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
        { label: "خطا" },
      ].map((step, i) => (
        <div key={i} className="flex items-center gap-1 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition-all duration-300 ${
                i === 2
                  ? "bg-linear-to-br from-red-500 to-red-600 text-white shadow-lg shadow-red-500/30 scale-110"
                  : "bg-primary text-white"
              }`}
            >
              {i < 2 ? <CheckCircle className="h-4 w-4" /> : i + 1}
            </div>
            <span
              className={`text-[11px] sm:text-xs font-bold hidden sm:block ${
                i === 2 ? "text-red-600" : "text-primary"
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

/* ─── Error icon animation ─── */
function ErrorIcon() {
  return (
    <div className="relative mb-6">
      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-red-50 flex items-center justify-center">
        <XCircle className="h-12 w-12 sm:h-14 sm:w-14 text-red-500" />
      </div>
      <div className="absolute -top-2 -right-2">
        <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center">
          <AlertCircle className="h-4 w-4 text-red-600" />
        </div>
      </div>
    </div>
  );
}

/* ─── Confetti particles (red theme) ─── */
function ErrorConfetti() {
  const colors = [
    "#ef4444",
    "#dc2626",
    "#b91c1c",
    "#991b1b",
    "#7f1d1d",
    "#dc2626",
  ];

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none -z-5">
      {Array.from({ length: 20 }).map((_, i) => {
        const color = colors[i % colors.length];
        const left = `${Math.random() * 100}%`;
        const delay = `${Math.random() * 2}s`;
        const duration = `${3 + Math.random() * 4}s`;
        const size = 4 + Math.random() * 6;

        return (
          <div
            key={i}
            className="absolute animate-pulse"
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
                opacity: 0.5,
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

function ErrorPageInner() {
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

  const errorCode = searchParams.get("error") || "unknown_error";
  const errorDetails = searchParams.get("code") || "";

  const getErrorMessage = (error: string) => {
    switch (error) {
      case "payment_failed_or_cancelled":
        return "پرداخت شما ناموفق بود یا توسط کاربر لغو شد. لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.";
      case "missing_authority":
        return "اطلاعات ضروری برای پردازش پرداخت (Authority) یافت نشد. لطفاً دوباره تلاش کنید.";
      case "order_not_found":
        return "سفارش مورد نظر یافت نشد. لطفاً از صحیح بودن اطلاعات وارد شده اطمینان حاصل کنید.";
      case "invalid_merchant_id":
        return "اطلاعات فروشگاه پرداخت معتبر نیست. لطفاً با پشتیبانی تماس بگیرید.";
      case "gateway_connection_error":
        return "خطا در برقراری ارتباط با درگاه پرداخت. لطفاً اینترنت خود را بررسی کنید و دوباره تلاش کنید.";
      case "verification_failed":
        return `پرداخت شما با خطا در تایید از سوی درگاه پرداخت انجام شد. ${errorDetails ? `کد خطا: ${errorDetails}` : "لطفاً دوباره تلاش کنید."}`;
      case "gateway_verification_error":
        return "خطا در تایید پرداخت از سوی درگاه. لطفاً با پشتیبانی تماس بگیرید.";
      case "callback_internal_error":
        return "خطای داخلی در پردازش بازگشت از درگاه پرداخت. لطفاً دوباره تلاش کنید.";
      default:
        return "خطای ناشناخته‌ای رخ داده است. لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.";
    }
  };

  useEffect(() => {
    const orderId = searchParams.get("orderId");

    // If orderId is present in URL, fetch dynamic order details from SQLite DB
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

        setTrackingCode(parsed.trackingCode || "");

        clearCart();
        sessionStorage.removeItem("jahat_checkout");
        sessionStorage.removeItem("jahat_coupon");
      }
    } catch (e) {
      console.error("Failed to parse saved order:", e);
    }
  }, [searchParams, router, clearCart]);

  const copyToClipboard = async () => {
    if (trackingCode) {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <main className="min-h-screen pt-28 sm:pt-32 pb-20 bg-linear-to-br from-slate-50 to-slate-100 px-4">
      <div className="max-w-4xl mx-auto">
        <StepIndicator />

        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 border border-slate-200">
          <div className="text-center mb-8">
            <ErrorIcon />
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-2">
              خطا در پرداخت
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-lg mx-auto">
              {getErrorMessage(errorCode)}
            </p>
          </div>

          {loading && (
            <div className="text-center py-4">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
              <p className="mt-2 text-sm text-slate-600">
                در حال بارگذاری اطلاعات سفارش...
              </p>
            </div>
          )}

          {order && !loading && (
            <div className="space-y-6">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h3 className="font-semibold text-red-800 mb-2">
                  جزئیات سفارش
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-red-700 font-medium">نام:</span>{" "}
                    {order.firstName} {order.lastName}
                  </div>
                  <div>
                    <span className="text-red-700 font-medium">تلفن:</span>{" "}
                    {order.phone}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-red-700 font-medium">ایمیل:</span>{" "}
                    {order.email}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-red-700 font-medium">مبلغ کل:</span>{" "}
                    {formatCurrency(order.totalPrice, currency)}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-4">
                <h3 className="font-semibold text-slate-800 mb-3">
                  محصولات سفارش
                </h3>
                <div className="space-y-2">
                  {order.items.map((item) => {
                    const iconInfo = TYPE_ICON[item.type] || TYPE_ICON.product;
                    const Icon = iconInfo.icon;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 p-3 bg-white rounded-lg border border-slate-200"
                      >
                        <div
                          className={`w-10 h-10 ${iconInfo.bg} rounded-lg flex items-center justify-center`}
                        >
                          {" "}
                          <Icon className={`h-5 w-5 ${iconInfo.color}`} />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-slate-800 text-sm sm:text-base">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.quantity > 1 ? `${item.quantity} × ` : ""}
                            {formatCurrency(item.price, currency)}
                          </div>
                        </div>
                        <div className="font-semibold text-slate-800">
                          {formatCurrency(item.price * item.quantity, currency)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {trackingCode && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="font-semibold text-slate-800 mb-2">
                    کد پیگیری
                  </h3>
                  <div className="flex items-center gap-2">
                    <code className="bg-white px-3 py-2 rounded border border-slate-300 font-mono text-sm">
                      {trackingCode}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={copyToClipboard}
                      className="h-8 w-8 p-0"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  {copied && (
                    <p className="text-green-600 text-xs mt-1">کپی شد!</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/cart">
              <Button className="w-full sm:w-auto">
                <ArrowLeft className="h-4 w-4 ml-2" />
                بازگشت به سبد خرید
              </Button>
            </Link>
            <Link href="/">
              <Button variant="outline" className="w-full sm:w-auto">
                <Home className="h-4 w-4 ml-2" />
                بازگشت به صفحه اصلی
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {showConfetti && <ErrorConfetti />}
    </main>
  );
}

export default function ErrorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          در حال بارگذاری...
        </div>
      }
    >
      <ErrorPageInner />
    </Suspense>
  );
}
