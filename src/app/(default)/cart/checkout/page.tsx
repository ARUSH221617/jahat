"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import {
  ShoppingCart,
  ShoppingBag,
  GraduationCap,
  Package,
  CreditCard,
  User,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
  Shield,
  Zap,
  Headphones,
  Lock,
  AlertCircle,
  CheckCircle,
  Tag,
} from "lucide-react";

const TYPE_ICON: Record<string, { icon: any; color: string; bg: string }> = {
  course: { icon: GraduationCap, color: "text-violet-600", bg: "bg-violet-50" },
  product: {
    icon: ShoppingBag,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
};

/* ─── Step indicator ─── */
function StepIndicator({ current }: { current: number }) {
  const steps = [
    { label: "سبد خرید", done: current > 1 },
    { label: "اطلاعات پرداخت", done: current > 2 },
    { label: "تکمیل خرید", done: current > 3 },
  ];

  return (
    <div className="flex items-center justify-center gap-1 sm:gap-2 mb-8 sm:mb-10">
      {steps.map((step, i) => {
        const isActive = i + 1 === current;
        const isDone = step.done;
        return (
          <div key={i} className="flex items-center gap-1 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition-all duration-300 ${
                  isActive
                    ? "bg-linear-to-br from-primary to-primary/70 text-white shadow-lg shadow-primary/30 scale-110"
                    : isDone
                      ? "bg-primary text-white"
                      : "bg-slate-100 text-slate-400"
                }`}
              >
                {isDone ? <CheckCircle className="h-4 w-4" /> : i + 1}
              </div>
              <span
                className={`text-[11px] sm:text-xs font-bold hidden sm:block ${
                  isActive
                    ? "text-primary"
                    : isDone
                      ? "text-primary"
                      : "text-slate-400"
                }`}
              >
                {step.label}
              </span>
            </div>
            {i < 2 && (
              <div className="w-8 sm:w-16 h-0.5 mx-1 rounded-full bg-slate-200 overflow-hidden">
                {(isActive || isDone) && (
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isDone
                        ? "w-full bg-primary"
                        : "w-1/2 bg-linear-to-l from-primary/70 to-primary animate-pulse"
                    }`}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── Form field component ─── */
function FormField({
  id,
  label,
  icon: Icon,
  type = "text",
  placeholder,
  value,
  onChange,
  error,
  required = true,
  dir,
}: {
  id: string;
  label: string;
  icon: any;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  required?: boolean;
  dir?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="text-xs font-bold text-slate-600 flex items-center gap-1.5"
      >
        <Icon className="h-3.5 w-3.5 text-primary" />
        {label}
        {required && <span className="text-red-400">*</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        dir={dir}
        className={`w-full px-4 py-3 text-sm border rounded-xl focus:outline-none focus:ring-2 transition-all duration-200 font-medium bg-slate-50/50 ${
          error
            ? "border-red-300 focus:border-red-400 focus:ring-red-200"
            : "border-slate-200 focus:border-primary focus:ring-primary/20"
        }`}
      />
      {error && (
        <p className="text-[11px] text-red-500 font-bold flex items-center gap-1">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, hydrated, totalItems, totalPrice, clearCart } = useCart();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    address: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-fill user profile details if they checked out before
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("jahat_checkout");
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm({
          firstName: parsed.firstName || "",
          lastName: parsed.lastName || "",
          phone: parsed.phone || "",
          email: parsed.email || "",
          address: parsed.address || "",
        });
        return;
      }
    } catch {}

    // Fallback: load previous order details from DB settings
    fetch("/api/orders")
      .then((res) => {
        if (res.status === 401 || res.status === 403) {
          signOut({ redirect: false }).then(() => {
            router.push("/login?message=auth_required");
          });
          return null; // Silent skip for guests
        }
        if (!res.ok) throw new Error("Failed to fetch orders");
        return res.json();
      })
      .then((orders) => {
        if (orders && Array.isArray(orders) && orders.length > 0) {
          const lastOrder = orders[0];
          setForm({
            firstName: lastOrder.firstName || "",
            lastName: lastOrder.lastName || "",
            phone: lastOrder.phone || "",
            email: lastOrder.email || "",
            address: lastOrder.address || "",
          });
        }
      })
      .catch((err) => {
        console.warn("Could not pre-fill checkout details:", err);
      });
  }, []);

  // Read coupon data from sessionStorage (set by cart page)
  const [discountPercent, setDiscountPercent] = useState(0);
  const [couponCode, setCouponCode] = useState("");
  const [isGatewayActive, setIsGatewayActive] = useState(true);

  // Check if gateway is active
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((settings) => {
        if (settings && settings.zarinpalActive === "false") {
          setIsGatewayActive(false);
        }
      })
      .catch((err) =>
        console.error("Error loading payment gateway status:", err),
      );
  }, []);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("jahat_coupon");
      if (saved) {
        const parsed = JSON.parse(saved);
        setDiscountPercent(parsed.discountPercent || 0);
        setCouponCode(parsed.code || "");
      }
    } catch {}
  }, []);

  const discount = discountPercent / 100;
  const discountAmount = totalPrice * discount;
  const priceAfterDiscount = totalPrice * (1 - discount);

  // Redirect to cart if empty
  useEffect(() => {
    if (hydrated && items.length === 0) {
      router.replace("/cart");
    }
  }, [hydrated, items.length, router]);

  const hasProducts = items.some((i) => i.type === "product");

  const updateField = (field: string) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!form.firstName.trim()) newErrors.firstName = "نام الزامی است";
    if (!form.lastName.trim()) newErrors.lastName = "نام خانوادگی الزامی است";
    if (!form.phone.trim()) {
      newErrors.phone = "شماره تلفن الزامی است";
    } else if (!/^09\d{9}$/.test(form.phone.trim())) {
      newErrors.phone = "شماره تلفن معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)";
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      newErrors.email = "ایمیل معتبر نیست";
    }
    if (hasProducts && !form.address.trim()) {
      newErrors.address = "آدرس برای ارسال محصولات الزامی است";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!isGatewayActive) {
      toast({
        title: "درگاه پرداخت غیرفعال است",
        description:
          "در حال حاضر امکان ثبت سفارش وجود ندارد. لطفاً با پشتیبانی تماس بگیرید.",
        variant: "destructive",
      });
      return;
    }
    if (!validate()) return;

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          email: form.email,
          address: form.address,
          items: items.map((i) => ({
            id: i.id,
            quantity: i.quantity,
            price: i.price,
          })),
          totalPrice,
          discountAmount,
          priceAfterDiscount,
          couponCode,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "خطا در ثبت سفارش");
      }

      const createdOrder = await response.json();

      // Save checkout info for the completion page
      sessionStorage.setItem(
        "jahat_checkout",
        JSON.stringify({
          ...form,
          items: items.map((i) => ({
            id: i.id,
            title: i.title,
            type: i.type,
            quantity: i.quantity,
            price: i.price,
            currency: i.currency,
          })),
          totalPrice,
          discountPercent,
          couponCode,
          priceAfterDiscount,
          orderId: createdOrder.id,
          timestamp: Date.now(),
        }),
      );

      setIsSubmitting(false);

      if (createdOrder.redirectUrl) {
        window.location.href = createdOrder.redirectUrl;
      } else {
        router.push(`/cart/complete?orderId=${createdOrder.id}`);
      }
    } catch (err: any) {
      console.error(err);
      if (err.message === "Unauthorized") {
        signOut({ redirect: false }).then(() => {
          router.push("/login?message=auth_required");
        });
        return;
      }
      toast({
        title: "خطا در ثبت سفارش",
        description:
          err.message || "خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.",
        variant: "destructive",
      });
      setIsSubmitting(false);
    }
  };

  /* ─── Loading / redirecting ─── */
  if (!hydrated || items.length === 0) {
    return (
      <div className="min-h-screen pt-28 sm:pt-32 pb-20 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10">
        <title>اطلاعات پرداخت | جهت</title>
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center justify-center gap-3 mb-10">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-slate-200 animate-pulse" />
                <div className="w-16 h-3 rounded bg-slate-200 animate-pulse hidden sm:block" />
                {i < 3 && <div className="w-16 h-0.5 bg-slate-200 mx-1" />}
              </div>
            ))}
          </div>
          <div className="max-w-2xl mx-auto bg-white/80 rounded-3xl border border-slate-100/80 p-8 animate-pulse">
            <div className="space-y-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="w-24 h-4 rounded bg-slate-200" />
                  <div className="w-full h-12 rounded-xl bg-slate-200" />
                </div>
              ))}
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
      <title>اطلاعات پرداخت | جهت</title>

      {/* Background */}
      <div className="absolute inset-0 bg-linear-to-br from-slate-50 via-primary/5 to-primary/10 -z-20" />
      <div className="absolute top-0 right-0 w-150 h-150 bg-linear-to-br from-primary/[0.07] to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-125 h-125 bg-linear-to-tr from-violet-500/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl relative z-10">
        <StepIndicator current={2} />

        {/* Page header */}
        <div className="flex items-center gap-3 sm:gap-4 mb-8">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-linear-to-br from-primary to-primary/70 flex items-center justify-center shadow-xl shadow-primary/20">
            <CreditCard className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold bg-linear-to-l from-primary to-primary/70 bg-clip-text text-transparent">
              اطلاعات پرداخت
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              لطفاً اطلاعات خود را برای تکمیل خرید وارد کنید
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-5 gap-6 lg:gap-8 items-start">
          {/* ─── Form (3 cols) ─── */}
          <div className="lg:col-span-3 space-y-6">
            {/* Personal info card */}
            <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 sm:p-7 space-y-5">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <User className="h-4.5 w-4.5 text-primary" />
                <h2 className="font-extrabold text-primary text-sm sm:text-base">
                  اطلاعات شخصی
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="firstName"
                  label="نام"
                  icon={User}
                  placeholder="مثال: علی"
                  value={form.firstName}
                  onChange={updateField("firstName")}
                  error={errors.firstName}
                />
                <FormField
                  id="lastName"
                  label="نام خانوادگی"
                  icon={User}
                  placeholder="مثال: رضایی"
                  value={form.lastName}
                  onChange={updateField("lastName")}
                  error={errors.lastName}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="phone"
                  label="شماره موبایل"
                  icon={Phone}
                  type="tel"
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  value={form.phone}
                  onChange={updateField("phone")}
                  error={errors.phone}
                  dir="ltr"
                />
                <FormField
                  id="email"
                  label="ایمیل"
                  icon={Mail}
                  type="email"
                  placeholder="example@gmail.com"
                  value={form.email}
                  onChange={updateField("email")}
                  error={errors.email}
                  required={false}
                  dir="ltr"
                />
              </div>
            </div>

            {/* Address card — only if cart has products */}
            {hasProducts && (
              <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 sm:p-7 space-y-5">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <MapPin className="h-4.5 w-4.5 text-primary" />
                  <h2 className="font-extrabold text-primary text-sm sm:text-base">
                    آدرس ارسال
                  </h2>
                </div>

                <FormField
                  id="address"
                  label="آدرس کامل"
                  icon={MapPin}
                  placeholder="استان، شهر، خیابان، پلاک..."
                  value={form.address}
                  onChange={updateField("address")}
                  error={errors.address}
                />

                <div className="bg-amber-50/80 rounded-xl px-4 py-3 border border-amber-100 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-[11px] sm:text-xs text-amber-700 font-medium leading-relaxed">
                    آدرس فقط برای محصولات فیزیکی نیاز است. دوره‌های آموزشی
                    بلافاصله پس از پرداخت در حساب شما فعال می‌شوند.
                  </p>
                </div>
              </div>
            )}

            {/* Payment method info */}
            <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-100/80 shadow-sm p-5 sm:p-7 space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <CreditCard className="h-4.5 w-4.5 text-primary" />
                <h2 className="font-extrabold text-primary text-sm sm:text-base">
                  روش پرداخت
                </h2>
              </div>

              {/* Payment gateway card */}
              <div className="bg-linear-to-l from-primary/5 to-primary/10 rounded-2xl p-4 border border-primary/10 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-sm border border-slate-100 overflow-hidden p-1.5 relative">
                  <Image
                    src="/images/icons/zarinpal.svg"
                    alt="زرین‌پال"
                    fill
                    className="object-contain p-1.5"
                  />
                </div>
                <div className="flex-1">
                  <p className="font-extrabold text-primary text-sm">
                    درگاه پرداخت زرین‌پال
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    پرداخت امن با تمامی کارت‌های شتابی از طریق زرین‌پال
                  </p>
                </div>
                <div className="w-5 h-5 rounded-full border-2 border-primary flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 font-medium">
                <Lock className="h-3.5 w-3.5" />
                اطلاعات شما با رمزگذاری SSL محافظت می‌شود
              </div>
            </div>
          </div>

          {/* ─── Order summary sidebar (2 cols) ─── */}
          <div className="lg:col-span-2 sticky top-28">
            <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-slate-100/80 shadow-2xl shadow-slate-200/40 overflow-hidden">
              {/* Header */}
              <div className="relative bg-linear-to-bl from-primary via-primary/80 to-primary/60 px-6 py-5 text-white overflow-hidden">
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
                {/* Compact items list */}
                <div className="space-y-3 max-h-52 overflow-y-auto">
                  {items.map((item) => {
                    const cfg = TYPE_ICON[item.type] || TYPE_ICON.product;
                    const TypeIcon = cfg.icon;
                    return (
                      <div key={item.id} className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${cfg.bg}`}
                        >
                          {item.thumbnail ? (
                            <img
                              src={item.thumbnail}
                              alt=""
                              className="w-full h-full object-cover rounded-lg"
                            />
                          ) : (
                            <TypeIcon className={`h-4 w-4 ${cfg.color}`} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-primary truncate">
                            {item.title}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            {item.quantity > 1 ? `${item.quantity} × ` : ""}
                            {(
                              (item.currency === "IRT"
                                ? Math.floor(item.price / 10)
                                : item.price) * item.quantity
                            ).toLocaleString("fa-IR")}{" "}
                            تومان
                          </p>
                        </div>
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

                {/* Price breakdown */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-medium">جمع کل</span>
                    <span className="font-bold text-slate-700 tabular-nums">
                      {(totalPrice / 10).toLocaleString("fa-IR")} تومان
                    </span>
                  </div>

                  {discountPercent > 0 && (
                    <div className="flex justify-between items-center text-sm bg-green-50/80 rounded-xl px-3 py-2 border border-green-100">
                      <span className="font-medium text-green-600 flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5" />
                        تخفیف ({discountPercent}٪)
                      </span>
                      <span className="font-bold text-green-600 tabular-nums">
                        −{(discountAmount / 10).toLocaleString("fa-IR")} تومان
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center bg-linear-to-l from-primary/5 to-primary/10 rounded-2xl px-4 py-3 border border-primary/10">
                    <span className="font-extrabold text-primary text-sm sm:text-base">
                      قابل پرداخت
                    </span>
                    <span className="font-extrabold text-primary text-base sm:text-lg tabular-nums">
                      {(priceAfterDiscount / 10).toLocaleString("fa-IR")} تومان
                    </span>
                  </div>
                </div>
                {/* Submit button / Inactive Notice */}
                {isGatewayActive ? (
                  <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full bg-linear-to-l from-primary to-primary/70 hover:from-primary/90 hover:to-primary/60 text-white font-extrabold py-6 rounded-2xl shadow-xl shadow-primary/20 transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl hover:shadow-primary/30 text-base group disabled:opacity-70 disabled:hover:scale-100"
                  >
                    {isSubmitting ? (
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        در حال انتقال به درگاه...
                      </div>
                    ) : (
                      <>
                        <Lock className="h-5 w-5 me-2 transition-transform group-hover:scale-110" />
                        پرداخت امن
                      </>
                    )}
                  </Button>
                ) : (
                  <div className="space-y-4 bg-red-50/50 p-5 rounded-2xl border border-red-100/70 text-center">
                    <p className="text-xs text-red-600 font-bold leading-relaxed">
                      در حال حاضر درگاه پرداخت غیرفعال است. جهت ثبت‌نام و تکمیل
                      خرید، لطفاً از طریق لینک زیر با پشتیبانی مؤسسه ارتباط حاصل
                      فرمایید.
                    </p>
                    <Link href="/about#contact" className="block w-full">
                      <Button className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-5 rounded-xl text-xs flex items-center justify-center gap-1.5">
                        <Headphones className="h-4.5 w-4.5" />
                        تماس با پشتیبانی مؤسسه
                      </Button>
                    </Link>
                  </div>
                )}

                {/* Back to cart link */}
                <Link
                  href="/cart"
                  className="flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-primary font-bold transition-colors"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  بازگشت به سبد خرید
                </Link>

                {/* Trust badges */}
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  {[
                    {
                      icon: Shield,
                      text: "پرداخت امن و رمزگذاری‌شده",
                      color: "text-primary",
                    },
                    {
                      icon: Zap,
                      text: "دسترسی فوری بعد از پرداخت",
                      color: "text-amber-500",
                    },
                    {
                      icon: Headphones,
                      text: "پشتیبانی ۲۴/۷ آنلاین",
                      color: "text-emerald-500",
                    },
                  ].map((trust, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 text-xs text-slate-500 font-medium"
                    >
                      <trust.icon
                        className={`h-4 w-4 ${trust.color} shrink-0`}
                      />
                      {trust.text}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
