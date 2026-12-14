"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Loader2, Lock, Phone, ShieldCheck } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { sanitizeRedirectUrl } from "@/lib/auth/redirect";

const RESEND_COOLDOWN_SECONDS = 60;

function toEnglishDigits(input: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return input.replace(/[۰-۹٠-٩]/g, (char) => {
    const p = persian.indexOf(char);
    if (p !== -1) return String(p);
    return String(arabic.indexOf(char));
  });
}

function normalizeIranMobile(raw: string): string | null {
  let value = toEnglishDigits(raw).trim().replace(/[\s-]/g, "");

  if (value.startsWith("+98")) value = `0${value.slice(3)}`;
  else if (value.startsWith("0098")) value = `0${value.slice(4)}`;
  else if (value.startsWith("98") && value.length === 12)
    value = `0${value.slice(2)}`;
  else if (value.startsWith("9") && value.length === 10) value = `0${value}`;

  return /^09\d{9}$/.test(value) ? value : null;
}

export function LoginClient({ initialFlow = "login" }: { initialFlow?: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const message = searchParams.get("message");
    if (message === "auth_required") {
      toast({
        title: "نیاز به ورود",
        description: "لطفاً برای ادامه ابتدا وارد حساب کاربری خود شوید.",
        variant: "destructive",
      });
    }
  }, [searchParams]);

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");

  const [mobileError, setMobileError] = useState("");
  const [otpError, setOtpError] = useState("");

  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isBusy = isSendingCode || isVerifyingCode || isResending;

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    return () => abortControllerRef.current?.abort();
  }, []);

  const formatCountdown = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }, []);

  const requestOtp = useCallback(async (normalizedMobile: string) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const response = await fetch("/api/auth/send-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobile: normalizedMobile, flow: initialFlow }),
      signal: controller.signal,
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.error || "ارسال کد با خطا مواجه شد. دوباره تلاش کنید.",
      );
    }
  }, [initialFlow]);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMobileError("");

    if (!mobile.trim()) {
      setMobileError("شماره موبایل را وارد کنید");
      return;
    }

    const normalized = normalizeIranMobile(mobile);
    if (!normalized) {
      setMobileError("شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");
      return;
    }

    setIsSendingCode(true);
    try {
      await requestOtp(normalized);

      toast({
        title: "کد ارسال شد",
        description: "کد تایید برای شماره شما پیامک شد.",
      });

      setMobile(normalized);
      setStep("otp");
      setCountdown(RESEND_COOLDOWN_SECONDS);
      setOtp("");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast({
        title: "خطا",
        description: error instanceof Error ? error.message : "خطا در ارسال کد",
        variant: "destructive",
      });
    } finally {
      setIsSendingCode(false);
    }
  };

  const executeOtpVerification = useCallback(
    async (rawOtp: string) => {
      setOtpError("");

      if (rawOtp.length !== 6 || !/^\d{6}$/.test(rawOtp)) {
        setOtpError("کد تایید باید ۶ رقم عددی باشد");
        return;
      }

      setIsVerifyingCode(true);
      try {
        const preVerifyResponse = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mobile, code: rawOtp, preVerify: true }),
        });

        const preVerifyData = await preVerifyResponse.json().catch(() => ({}));

        if (!preVerifyResponse.ok) {
          throw new Error(preVerifyData.error || "کد وارد شده نامعتبر است");
        }

        const rawCallback =
          searchParams.get("redirectUrl") ||
          searchParams.get("callbackUrl") ||
          "/dashboard";
        const safeDestination = sanitizeRedirectUrl(rawCallback, "/dashboard");

        const result = await signIn("otp", {
          mobile,
          code: rawOtp,
          redirect: false,
          callbackUrl: safeDestination,
        });

        if (result?.error) {
          throw new Error("ورود با خطا مواجه شد. لطفا دوباره تلاش کنید.");
        }

        toast({
          title: "خوش آمدید",
          description: "ورود با موفقیت انجام شد.",
        });

        router.replace(safeDestination);
        router.refresh();
      } catch (error) {
        toast({
          title: "خطا",
          description:
            error instanceof Error ? error.message : "خطا در تایید کد",
          variant: "destructive",
        });
        setOtp("");
      } finally {
        setIsVerifyingCode(false);
      }
    },
    [router, mobile, searchParams],
  );

  // WebOTP API support for one-tap SMS autofill on mobile browsers
  useEffect(() => {
    if (step !== "otp") return;
    if (typeof window !== "undefined" && "OTPCredential" in window) {
      const ac = new AbortController();
      (navigator as any).credentials
        ?.get({
          otp: { transport: ["sms"] },
          signal: ac.signal,
        })
        .then((credential: any) => {
          if (credential && credential.code) {
            const cleanCode = toEnglishDigits(credential.code).replace(/\D/g, "");
            if (cleanCode.length === 6) {
              setOtp(cleanCode);
              executeOtpVerification(cleanCode);
            }
          }
        })
        .catch(() => {});

      return () => ac.abort();
    }
  }, [step, executeOtpVerification]);

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeOtpVerification(otp);
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || isBusy) return;
    setIsResending(true);
    setOtpError("");
    try {
      await requestOtp(mobile);

      toast({
        title: "کد ارسال شد",
        description: "کد تایید مجدداً پیامک شد.",
      });

      setCountdown(RESEND_COOLDOWN_SECONDS);
      setOtp("");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast({
        title: "خطا",
        description:
          error instanceof Error ? error.message : "خطا در ارسال مجدد کد",
        variant: "destructive",
      });
    } finally {
      setIsResending(false);
    }
  };

  const handleBackToPhone = () => {
    abortControllerRef.current?.abort();
    setStep("phone");
    setCountdown(0);
    setOtp("");
    setMobileError("");
    setOtpError("");
  };

  const maskedMobile = useMemo(() => {
    if (mobile.length !== 11) return mobile;
    return `${mobile.slice(0, 4)}***${mobile.slice(7)}`;
  }, [mobile]);

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/images/bg-logo-patern.jpg')" }}
    >
      <div className="relative mx-auto w-full max-w-sm rounded-xl border border-border/50 bg-background/80 shadow-xl backdrop-blur-md p-6">
        <div className="pb-4 text-center">
          <div
            className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-500 ${
              step === "otp" ? "rotate-180" : "rotate-0"
            }`}
          >
            {step === "phone" ? (
              <Phone className="h-6 w-6 -rotate-180" aria-hidden />
            ) : (
              <Lock className="h-6 w-6 rotate-180" aria-hidden />
            )}
          </div>

          <div
            className="mx-auto mb-3 flex w-40 items-center gap-2"
            role="progressbar"
            aria-valuenow={step === "phone" ? 1 : 2}
            aria-valuemin={1}
            aria-valuemax={2}
            aria-label="مراحل احراز هویت"
          >
            <span
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                step === "phone" || step === "otp" ? "bg-primary" : "bg-muted"
              }`}
            />
            <span
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                step === "otp" ? "bg-primary" : "bg-muted"
              }`}
            />
          </div>

          <h1 className="text-2xl font-bold text-foreground">
            {step === "phone" ? "ورود / عضویت" : "تایید کد"}
          </h1>
          <p className="text-sm mt-1 text-muted-foreground">
            {step === "phone" ? (
              "شماره موبایل خود را وارد کنید تا کد تایید ارسال شود"
            ) : (
              <>
                کد ۶ رقمی ارسال شده به{" "}
                <span dir="ltr" className="font-medium text-foreground">
                  {maskedMobile}
                </span>{" "}
                را وارد کنید
              </>
            )}
          </p>
        </div>

        <div>
          {step === "phone" ? (
            <form onSubmit={handlePhoneSubmit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <label
                  htmlFor="mobile"
                  className="text-sm font-medium text-foreground flex items-center gap-2"
                >
                  شماره موبایل
                </label>
                <div className="relative">
                  <input
                    id="mobile"
                    type="tel"
                    inputMode="numeric"
                    placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                    dir="ltr"
                    autoComplete="tel"
                    autoFocus
                    maxLength={14}
                    disabled={isSendingCode}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pr-10 text-left"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
                    <Phone className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                {mobileError && (
                  <p className="text-xs font-medium text-destructive mt-1">
                    {mobileError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSendingCode}
                className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full gap-2"
              >
                {isSendingCode ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    در حال ارسال...
                  </>
                ) : (
                  <>ارسال کد تایید</>
                )}
              </button>

              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                با ورود،{" "}
                <Link
                  href="/about#terms"
                  className="font-medium text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                >
                  شرایط استفاده
                </Link>{" "}
                و{" "}
                <Link
                  href="/about#privacy"
                  className="font-medium text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                >
                  حریم خصوصی
                </Link>{" "}
                مؤسسه آموزشی جهت را می‌پذیرید.
              </p>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit} className="space-y-4" noValidate>
              <p className="text-xs text-muted-foreground bg-accent/40 p-2.5 rounded-lg border border-accent/60 leading-relaxed text-right">
                کد تایید برای شما پیامک شد.
              </p>
              <div className="space-y-2">
                <label
                  htmlFor="otp"
                  className="text-sm font-medium text-foreground flex items-center gap-2"
                >
                  کد تایید ۶ رقمی
                </label>
                <div className="relative">
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    placeholder="------"
                    dir="ltr"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    disabled={isVerifyingCode}
                    value={otp}
                    onChange={(e) => {
                      const cleanVal = toEnglishDigits(e.target.value).replace(
                        /\D/g,
                        "",
                      );
                      setOtp(cleanVal);

                      if (cleanVal.length === 6 && !isVerifyingCode) {
                        executeOtpVerification(cleanVal);
                      }
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pr-10 text-center tracking-[0.5em] font-mono text-lg"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
                    <Lock className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                {otpError && (
                  <p className="text-xs font-medium text-destructive mt-1">
                    {otpError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isVerifyingCode || otp.length !== 6}
                className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full gap-2"
              >
                {isVerifyingCode ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    در حال تایید...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" aria-hidden />
                    تایید و ادامه
                  </>
                )}
              </button>

              <div className="text-center text-sm" aria-live="polite">
                {countdown > 0 ? (
                  <span className="text-muted-foreground">
                    ارسال مجدد کد تا{" "}
                    <span dir="ltr" className="font-medium">
                      {formatCountdown(countdown)}
                    </span>{" "}
                    دیگر
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isBusy}
                    className="font-medium text-primary transition-colors hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
                  >
                    {isResending ? "در حال ارسال..." : "ارسال مجدد کد"}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleBackToPhone}
                disabled={isVerifyingCode}
                className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 w-full gap-2 text-muted-foreground"
              >
                تغییر شماره موبایل
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
