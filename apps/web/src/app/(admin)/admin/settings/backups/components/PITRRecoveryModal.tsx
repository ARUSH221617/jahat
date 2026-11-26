"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  History,
  ShieldAlert,
  Clock,
  Calendar,
  AlertTriangle,
  Play,
  RotateCcw,
  CheckCircle2,
  KeyRound,
  Lock,
  ArrowRight,
  GraduationCap,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { PITRRecoveryRequest, AcademicMarker, MilestonesResponse } from "@/types/backups";

export type RestoreSecurityPolicy = "SUPER_ADMIN_ONLY" | "MINIMAL" | "STRICT_MULTI_STEP";

interface PITRRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetTimestamp?: string;
  targetLsn?: string;
  initialMarkers?: AcademicMarker[];
  initialLsn?: string;
  onExecuteRestore: (req: PITRRecoveryRequest) => Promise<void>;
  isRestoring?: boolean;
}

export function PITRRecoveryModal({
  isOpen,
  onClose,
  targetTimestamp: initialTimestamp,
  targetLsn: initialLsnProp,
  initialMarkers = [],
  initialLsn = "0/195F9E00",
  onExecuteRestore,
  isRestoring = false,
}: PITRRecoveryModalProps) {
  // Policy mode: Super Admin Only vs Minimal vs Strict Multi-Step
  const [securityPolicy, setSecurityPolicy] = useState<RestoreSecurityPolicy>("STRICT_MULTI_STEP");

  // Multi-step state for STRICT_MULTI_STEP mode (Steps 1 to 4)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Markers & LSN
  const [markers, setMarkers] = useState<AcademicMarker[]>(initialMarkers);
  const [currentLiveLsn, setCurrentLiveLsn] = useState<string>(initialLsn);

  // Offset in seconds from now (default: 1 hour ago)
  const [offsetSeconds, setOffsetSeconds] = useState<number>(3600);

  // Destination environment
  const [targetEnv, setTargetEnv] = useState<"STAGING_SANDBOX" | "PRODUCTION_ROLLBACK">(
    "STAGING_SANDBOX"
  );

  // Form security fields
  const [typedPhrase, setTypedPhrase] = useState("");
  const [dualAdminCode, setDualAdminCode] = useState("");
  const [otpToken, setOtpToken] = useState("");

  // Custom manual date inputs
  const targetDate = useMemo(() => {
    if (initialTimestamp && offsetSeconds === -1) {
      return new Date(initialTimestamp);
    }
    return new Date(Date.now() - offsetSeconds * 1000);
  }, [offsetSeconds, initialTimestamp]);

  // Derived LSN
  const derivedLsn = useMemo(() => {
    if (initialLsnProp && offsetSeconds === -1) return initialLsnProp;
    const match = markers.find(
      (m) => Math.abs(offsetSeconds - m.offsetHours * 3600) < 600
    );
    if (match?.lsn) return match.lsn;
    const baseLsnNum = parseInt(currentLiveLsn.replace(/^0\//, ""), 16) || 0x195f9e00;
    const hex = Math.max(0, Math.floor(baseLsnNum - Math.max(0, offsetSeconds) * 12))
      .toString(16)
      .toUpperCase();
    return `0/${hex.padStart(8, "0")}`;
  }, [currentLiveLsn, offsetSeconds, markers, initialLsnProp]);

  // Shamsi / Jalali representation
  const targetDateFa = useMemo(() => {
    return targetDate.toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }, [targetDate]);

  const targetDateIso = useMemo(() => {
    return targetDate.toISOString().replace("T", " ").replace("Z", " UTC");
  }, [targetDate]);

  // Fetch milestones if empty
  useEffect(() => {
    if (markers.length > 0) return;
    fetch("/api/admin/backups/milestones")
      .then((res) => res.ok ? res.json() : null)
      .then((data: MilestonesResponse | null) => {
        if (data?.markers) {
          setMarkers(data.markers);
          if (data.currentLsn) setCurrentLiveLsn(data.currentLsn);
        }
      })
      .catch(() => {});
  }, [markers.length]);

  // Expected confirmation phrase for backend validation
  const expectedPhrase =
    targetEnv === "PRODUCTION_ROLLBACK"
      ? "CONFIRM-RESTORE-POINT-IN-TIME"
      : "CONFIRM-RESTORE-TO-STAGING";

  // Reset steps on open
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setTypedPhrase("");
      setDualAdminCode("");
      setOtpToken("");
      if (initialTimestamp) {
        setOffsetSeconds(-1);
      }
    }
  }, [isOpen, initialTimestamp]);

  // Validation rules
  const isPhraseValid = typedPhrase.trim() === expectedPhrase;
  const isDualAdminValid = dualAdminCode.trim().length >= 4;
  const isOtpValid = otpToken.trim().length === 6;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRestoring) return;

    // Prepare payload depending on active policy
    const isProd = targetEnv === "PRODUCTION_ROLLBACK";
    const payload: PITRRecoveryRequest = {
      targetTimestamp: targetDate.toISOString(),
      targetLsn: derivedLsn,
      targetEnvironment: targetEnv,
      confirmationPhrase: typedPhrase.trim(),
      dualAdminApprovalCode: dualAdminCode.trim(),
      otpToken: otpToken.trim(),
      policy: isProd ? "STRICT_MULTI_STEP" : securityPolicy,
    };

    try {
      await onExecuteRestore(payload);
      onClose();
    } catch (err: any) {
      toast.error(err.message || "خطا در تایید پروتکل بازیابی");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200" dir="rtl">
      <div className="rounded-[28px] bg-card border-2 border-border p-6 md:p-8 max-w-2xl w-full shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground absolute left-6 top-6 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[16px] bg-primary/10 text-primary">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">
                بازیابی پایگاه داده به نقطه در زمان (PITR)
              </h2>
              <p className="text-xs text-muted-foreground">
                امکان بازگردانی دقیق تا هر ثانیه‌ای در ۱۴ روز گذشته بر پایه لاگ‌های پیوسته تراکنش (WAL).
              </p>
            </div>
          </div>
        </div>

        {/* Policy Selector (RBAC Mode) */}
        <div className="p-2.5 rounded-[18px] bg-muted/40 border border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="font-bold text-muted-foreground text-[11px] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-primary" />
            <span>خط‌مشی امنیتی بازیابی (RBAC Policy):</span>
          </span>
          <div className="flex items-center gap-1 bg-card p-1 rounded-[14px] border border-border/60">
            {targetEnv === "PRODUCTION_ROLLBACK" ? (
              <span className="text-[10px] font-bold text-[#ff647c] px-3 py-1">
                الزام پروتکل سخت‌گیرانه چندمرحله‌ای برای بازنشانی عملیاتی
              </span>
            ) : (
              <>
                <button
                  onClick={() => { setSecurityPolicy("SUPER_ADMIN_ONLY"); setCurrentStep(1); }}
                  className={`px-2.5 py-1 rounded-[10px] text-[10px] font-bold transition ${
                    securityPolicy === "SUPER_ADMIN_ONLY"
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  فقط ادمین کل
                </button>
                <button
                  onClick={() => { setSecurityPolicy("MINIMAL"); setCurrentStep(1); }}
                  className={`px-2.5 py-1 rounded-[10px] text-[10px] font-bold transition ${
                    securityPolicy === "MINIMAL"
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  مینیمال (تست)
                </button>
                <button
                  onClick={() => { setSecurityPolicy("STRICT_MULTI_STEP"); setCurrentStep(1); }}
                  className={`px-2.5 py-1 rounded-[10px] text-[10px] font-bold transition ${
                    securityPolicy === "STRICT_MULTI_STEP"
                      ? "bg-[#ff647c] text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  سخت‌گیرانه چندمرحله‌ای
                </button>
              </>
            )}
          </div>
        </div>

        {/* STEP 1: Date/Time & Target Environment Selection */}
        {currentStep === 1 && (
          <div className="space-y-6">
            {/* Quick Presets Grid */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground block">
                انتخاب سریع نقطه زمانی هدف (Quick Presets):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => setOffsetSeconds(0)}
                  className={`px-3 py-2 rounded-[14px] text-xs font-bold transition border ${
                    offsetSeconds === 0
                      ? "bg-[#00c9a7] text-white border-transparent shadow-xs"
                      : "bg-muted/40 border-border/70 text-foreground hover:bg-muted"
                  }`}
                >
                  اکنون (Live Head)
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetSeconds(900)}
                  className={`px-3 py-2 rounded-[14px] text-xs font-bold transition border ${
                    offsetSeconds === 900
                      ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                      : "bg-muted/40 border-border/70 text-foreground hover:bg-muted"
                  }`}
                >
                  ۱۵ دقیقه قبل
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetSeconds(3600)}
                  className={`px-3 py-2 rounded-[14px] text-xs font-bold transition border ${
                    offsetSeconds === 3600
                      ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                      : "bg-muted/40 border-border/70 text-foreground hover:bg-muted"
                  }`}
                >
                  ۱ ساعت قبل
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetSeconds(3600 * 6)}
                  className={`px-3 py-2 rounded-[14px] text-xs font-bold transition border ${
                    offsetSeconds === 3600 * 6
                      ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                      : "bg-muted/40 border-border/70 text-foreground hover:bg-muted"
                  }`}
                >
                  ۶ ساعت قبل
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetSeconds(86400)}
                  className={`px-3 py-2 rounded-[14px] text-xs font-bold transition border ${
                    offsetSeconds === 86400
                      ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                      : "bg-muted/40 border-border/70 text-foreground hover:bg-muted"
                  }`}
                >
                  ۲۴ ساعت قبل
                </button>
              </div>
            </div>

            {/* Academic Milestones if available */}
            {markers.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-[#7122fa]" />
                  <span>نقاط عطف و رویدادهای شاخص:</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {markers.slice(0, 3).map((marker) => (
                    <button
                      key={marker.id}
                      type="button"
                      onClick={() => setOffsetSeconds(marker.offsetHours * 3600)}
                      className={`px-3 py-1.5 rounded-[12px] text-[11px] font-semibold transition border ${
                        Math.abs(offsetSeconds - marker.offsetHours * 3600) < 600
                          ? "bg-[#7122fa] text-white border-transparent"
                          : "bg-card border-border/70 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {marker.titleFa} ({marker.offsetHours} ساعت قبل)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Target Date/Time Display Card */}
            <div className="p-4 rounded-[20px] bg-muted/50 border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  زمان محاسبه‌شده برای بازنشانی
                </span>
                <div className="text-base sm:text-lg font-black text-foreground">
                  {targetDateFa}
                </div>
                <div className="text-[11px] font-mono text-muted-foreground ltr:text-left flex items-center gap-2">
                  <span>{targetDateIso}</span>
                  <span>•</span>
                  <span className="text-primary font-bold">LSN: {derivedLsn}</span>
                </div>
              </div>
            </div>

            {/* Destination Environment */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground block">
                محیط مقصد بازیابی (Target Environment):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Staging Sandbox - Safe */}
                <div
                  onClick={() => setTargetEnv("STAGING_SANDBOX")}
                  className={`p-4 rounded-[20px] border cursor-pointer transition space-y-1.5 ${
                    targetEnv === "STAGING_SANDBOX"
                      ? "bg-primary/10 border-primary shadow-xs"
                      : "bg-muted/30 border-border/60 hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-primary">
                      سندباکس استیجینگ (Staging)
                    </span>
                    <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-[#00c9a7]/20 text-[#00c9a7]">
                      پیشنهادی (امن)
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    ایجاد دیتابیس مستقل موازی جهت راستی‌آزمایی رکوردها بدون کوچک‌ترین اختلال در کاربران زنده.
                  </p>
                </div>

                {/* Production Rollback - Extreme Danger */}
                <div
                  onClick={() => setTargetEnv("PRODUCTION_ROLLBACK")}
                  className={`p-4 rounded-[20px] border cursor-pointer transition space-y-1.5 ${
                    targetEnv === "PRODUCTION_ROLLBACK"
                      ? "bg-[#ff647c]/15 border-[#ff647c] shadow-xs"
                      : "bg-muted/30 border-border/60 hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#ff647c]">
                      بازنشانی عملیاتی زنده (Production)
                    </span>
                    <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-[#ff647c]/20 text-[#ff647c]">
                      خطر بالا
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    بازگردانی کل پایگاه‌داده اصلی به این ثانیه و ابطال تراکنش‌های بعد از این لحظه.
                  </p>
                </div>
              </div>
            </div>

            {/* Action buttons based on active security policy */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-border/60">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[16px] text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                انصراف
              </button>

              {(securityPolicy === "SUPER_ADMIN_ONLY" || securityPolicy === "MINIMAL") && targetEnv !== "PRODUCTION_ROLLBACK" ? (
                <button
                  type="button"
                  onClick={() => handleSubmit()}
                  disabled={isRestoring}
                  className="px-6 py-2.5 rounded-[18px] text-xs font-black transition flex items-center gap-2 shadow-xs text-white bg-primary hover:bg-primary/90"
                >
                  {isRestoring ? (
                    <>
                      <RotateCcw className="w-4 h-4 animate-spin" />
                      <span>در حال ارسال درخواست بازیابی...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {securityPolicy === "SUPER_ADMIN_ONLY"
                          ? "تایید و اجرای مستقیم ادمین کل"
                          : "تایید و اجرای بازیابی"}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-6 py-2.5 rounded-[18px] bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition flex items-center gap-2 shadow-xs"
                >
                  <span>ورود به مرحله تایید هویت و نظارت</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* STRICT MULTI-STEP: STEP 2 - Confirmation Phrase */}
        {securityPolicy === "STRICT_MULTI_STEP" && currentStep === 2 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="p-4 rounded-[18px] bg-[#ff647c]/10 border border-[#ff647c]/30 flex items-center gap-3 text-xs text-[#ff647c]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <span className="font-black block">گام ۲ از ۴: تاییدیه متنی عملیات بازیابی</span>
                <span>جهت جلوگیری از خطای انسانی، عبارت زیر را دقیقاً در کادر زیر تایپ نمایید.</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground flex items-center justify-between">
                <span>عبارت مورد انتظار:</span>
                <span className="font-mono text-[10px] text-muted-foreground select-all bg-muted px-2 py-0.5 rounded-md">
                  {expectedPhrase}
                </span>
              </label>
              <input
                type="text"
                value={typedPhrase}
                onChange={(e) => setTypedPhrase(e.target.value)}
                placeholder={`عبارت "${expectedPhrase}" را تایپ کنید`}
                className="w-full px-4 py-2.5 rounded-[16px] bg-muted/50 border border-border/80 text-xs font-mono text-foreground focus:outline-none focus:border-primary text-left"
                dir="ltr"
              />
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-border/60">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="px-4 py-2 rounded-[14px] text-xs font-bold text-muted-foreground hover:bg-muted"
              >
                بازگشت به گام قبل
              </button>
              <button
                type="button"
                disabled={!isPhraseValid}
                onClick={() => setCurrentStep(3)}
                className="px-6 py-2.5 rounded-[18px] bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition flex items-center gap-2 disabled:opacity-50 shadow-xs"
              >
                <span>مرحله بعد: تایید ادمین دوم</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </button>
            </div>
          </div>
        )}

        {/* STRICT MULTI-STEP: STEP 3 - Dual-Admin Approval Key */}
        {securityPolicy === "STRICT_MULTI_STEP" && currentStep === 3 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="p-4 rounded-[18px] bg-primary/10 border border-primary/30 flex items-center gap-3 text-xs text-primary">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <div>
                <span className="font-black block">گام ۳ از ۴: امضای دیجیتال ادمین ناظر (Two-Man Rule)</span>
                <span>کد دسترسی یا مجوز تفویض‌شده از طرف ادمین دوم سازمان را وارد کنید.</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                کد مجوز ادمین ناظر (Dual-Admin Approval Code):
              </label>
              <input
                type="password"
                value={dualAdminCode}
                onChange={(e) => setDualAdminCode(e.target.value)}
                placeholder="حداقل ۴ کاراکتر امنیتی"
                className="w-full px-4 py-2.5 rounded-[16px] bg-muted/50 border border-border/80 text-xs font-mono text-foreground focus:outline-none focus:border-primary text-left"
                dir="ltr"
              />
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-border/60">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="px-4 py-2 rounded-[14px] text-xs font-bold text-muted-foreground hover:bg-muted"
              >
                بازگشت
              </button>
              <button
                type="button"
                disabled={!isDualAdminValid}
                onClick={() => setCurrentStep(4)}
                className="px-6 py-2.5 rounded-[18px] bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition flex items-center gap-2 disabled:opacity-50 shadow-xs"
              >
                <span>مرحله بعد: احراز هویت دومرحله‌ای (OTP)</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </button>
            </div>
          </div>
        )}

        {/* STRICT MULTI-STEP: STEP 4 - OTP Token & Final Execution */}
        {securityPolicy === "STRICT_MULTI_STEP" && currentStep === 4 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="p-4 rounded-[18px] bg-[#00c9a7]/10 border border-[#00c9a7]/30 flex items-center gap-3 text-xs text-[#00c9a7]">
              <KeyRound className="w-5 h-5 shrink-0" />
              <div>
                <span className="font-black block">گام ۴ از ۴: رمز یکبارمصرف شش‌رقمی (OTP 2FA)</span>
                <span>کد ۶ رقمی از نرم‌افزار احراز هویت خود (Google Authenticator) را وارد کنید.</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                کد ۶ رقمی احراز هویت:
              </label>
              <input
                type="text"
                maxLength={6}
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full px-4 py-2.5 rounded-[16px] bg-muted/50 border border-border/80 text-center text-lg font-mono tracking-widest text-foreground focus:outline-none focus:border-primary"
                dir="ltr"
              />
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-border/60">
              <button
                type="button"
                onClick={() => setCurrentStep(3)}
                className="px-4 py-2 rounded-[14px] text-xs font-bold text-muted-foreground hover:bg-muted"
              >
                بازگشت
              </button>
              <button
                type="button"
                disabled={!isOtpValid || isRestoring}
                onClick={() => handleSubmit()}
                className={`px-6 py-2.5 rounded-[18px] text-xs font-black transition flex items-center gap-2 disabled:opacity-50 shadow-xs text-white ${
                  targetEnv === "PRODUCTION_ROLLBACK"
                    ? "bg-[#ff647c] hover:bg-[#e05068]"
                    : "bg-primary hover:bg-primary/90"
                }`}
              >
                {isRestoring ? (
                  <>
                    <RotateCcw className="w-4 h-4 animate-spin" />
                    <span>در حال اجرای نهایی بازیابی...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>تایید نهایی و آغاز بازیابی</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
