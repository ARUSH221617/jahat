"use client";

import React, { useState } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  Lock,
  KeyRound,
  CheckCircle2,
  X,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PITRRecoveryRequest } from "@/types/backups";

interface SafetyShieldModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetTimestamp: string;
  targetLsn?: string;
  onExecuteRestore: (req: PITRRecoveryRequest) => Promise<void>;
  isRestoring?: boolean;
}

export function SafetyShieldModal({
  isOpen,
  onClose,
  targetTimestamp,
  targetLsn,
  onExecuteRestore,
  isRestoring = false,
}: SafetyShieldModalProps) {
  const [targetEnv, setTargetEnv] = useState<"STAGING_SANDBOX" | "PRODUCTION_ROLLBACK">(
    "STAGING_SANDBOX"
  );
  const [typedPhrase, setTypedPhrase] = useState("");
  const [dualAdminCode, setDualAdminCode] = useState("");
  const [otpToken, setOtpToken] = useState("");

  const expectedPhrase =
    targetEnv === "PRODUCTION_ROLLBACK"
      ? "CONFIRM-RESTORE-POINT-IN-TIME"
      : "CONFIRM-RESTORE-TO-STAGING";

  const isPhraseValid = typedPhrase.trim() === expectedPhrase;
  const isDualAdminValid = dualAdminCode.trim().length >= 4;
  const isOtpValid = otpToken.trim().length === 6;

  const canSubmit = isPhraseValid && isDualAdminValid && isOtpValid && !isRestoring;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    try {
      await onExecuteRestore({
        targetTimestamp,
        targetLsn,
        targetEnvironment: targetEnv,
        confirmationPhrase: typedPhrase.trim(),
        dualAdminApprovalCode: dualAdminCode.trim(),
        otpToken: otpToken.trim(),
      });
      toast.success(
        targetEnv === "STAGING_SANDBOX"
          ? "فرآیند بازیابی به محیط ایزوله استیجینگ آغاز شد"
          : "هشدار: فرآیند بازنشانی نسخه عملیاتی در حال اجرا است"
      );
      onClose();
    } catch (err: any) {
      toast.error(err.message || "خطا در تایید مجوز بازیابی");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="rounded-[32px] bg-card border-2 border-border p-6 md:p-8 max-w-xl w-full shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground absolute left-6 top-6 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-[20px] bg-[#ff647c]/15 text-[#ff647c]">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold tracking-wider text-[#ff647c] uppercase">
                TWO-MAN RULE • DUAL ADMIN SAFETY SHIELD
              </span>
              <h2 className="text-xl font-extrabold text-foreground">
                سپر امنیتی بازیابی اضطراری (PITR Guard)
              </h2>
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            بازگردانی داده‌های پایگاه داده یک عملیات حساس است و مطابق با سیاست‌های نظارتی سامانه، نیازمند تایید دومین ادمین ارشد و احراز هویت دومرحله‌ای است.
          </p>
        </div>

        {/* Target Details Card */}
        <div className="rounded-[22px] bg-muted/50 border border-border/80 p-4 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">نقطه زمانی هدف:</span>
            <span className="font-mono font-bold text-foreground ltr:text-left">
              {targetTimestamp}
            </span>
          </div>
          {targetLsn && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">شماره ترتیب لاگ تراکنش (LSN):</span>
              <span className="font-mono font-bold text-[#0381fe] ltr:text-left">
                {targetLsn}
              </span>
            </div>
          )}
        </div>

        {/* Target Environment Choice */}
        <div className="space-y-3">
          <label className="text-xs font-bold text-foreground block">
            انتخاب محیط مقصد بازیابی (Target Environment):
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Staging Sandbox - Recommended */}
            <div
              onClick={() => setTargetEnv("STAGING_SANDBOX")}
              className={`p-4 rounded-[22px] border cursor-pointer transition space-y-1.5 ${
                targetEnv === "STAGING_SANDBOX"
                  ? "bg-[#0381fe]/10 border-[#0381fe] shadow-xs"
                  : "bg-muted/20 border-border/60 hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0381fe]">
                  سندباکس استیجینگ (Staging)
                </span>
                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-[#00c9a7]/20 text-[#00c9a7]">
                  پیشنهادی (امن)
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                ایجاد نمونه مستقل در پورت موازی جهت بررسی داده‌ها بدون کوچک‌ترین اختلال در کاربران زنده.
              </p>
            </div>

            {/* Production Rollback - Extreme Warning */}
            <div
              onClick={() => setTargetEnv("PRODUCTION_ROLLBACK")}
              className={`p-4 rounded-[22px] border cursor-pointer transition space-y-1.5 ${
                targetEnv === "PRODUCTION_ROLLBACK"
                  ? "bg-[#ff647c]/15 border-[#ff647c] shadow-xs"
                  : "bg-muted/20 border-border/60 hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#ff647c]">
                  بازنشانی زنده عملیات (Live Prod)
                </span>
                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-[#ff647c]/20 text-[#ff647c]">
                  خطر بالا
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                قطع موقت دسترسی کاربران و بازگردانی دیتابیس اصلی به این ثانیه.
              </p>
            </div>
          </div>
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Step 1: Confirmation Phrase */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground flex items-center justify-between">
              <span>گام ۱: تایپ عبارت تاییدیه امنیتی</span>
              <span className="font-mono text-[10px] text-muted-foreground select-all bg-muted px-2 py-0.5 rounded-md">
                {expectedPhrase}
              </span>
            </label>
            <input
              type="text"
              value={typedPhrase}
              onChange={(e) => setTypedPhrase(e.target.value)}
              placeholder={`دقیقاً عبارت "${expectedPhrase}" را تایپ کنید`}
              className="w-full px-4 py-2.5 rounded-[18px] bg-muted/50 border border-border/80 text-xs font-mono text-foreground focus:outline-none focus:border-[#0381fe] text-left"
              dir="ltr"
            />
          </div>

          {/* Step 2: Dual-Admin Approval Key & OTP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#7122fa]" />
                <span>کد تایید ادمین دوم (Dual Admin)</span>
              </label>
              <input
                type="text"
                value={dualAdminCode}
                onChange={(e) => setDualAdminCode(e.target.value)}
                placeholder="کلید امنیتی ادمین همکار"
                className="w-full px-4 py-2.5 rounded-[18px] bg-muted/50 border border-border/80 text-xs font-mono text-foreground focus:outline-none focus:border-[#7122fa] text-center"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#0381fe]" />
                <span>کد ۶ رقمی OTP پیامک/اپلیکیشن</span>
              </label>
              <input
                type="text"
                maxLength={6}
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value)}
                placeholder="123456"
                className="w-full px-4 py-2.5 rounded-[18px] bg-muted/50 border border-border/80 text-xs font-mono text-foreground tracking-widest focus:outline-none focus:border-[#0381fe] text-center"
                dir="ltr"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/60">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-[22px] bg-card hover:bg-muted text-foreground border border-border/80 text-xs font-bold transition"
            >
              انصراف
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className={`px-6 py-2.5 rounded-[22px] text-xs font-extrabold text-white transition flex items-center gap-2 shadow-xs disabled:opacity-40 disabled:cursor-not-allowed ${
                targetEnv === "PRODUCTION_ROLLBACK"
                  ? "bg-[#ff647c] hover:bg-[#e05068]"
                  : "bg-[#0381fe] hover:bg-[#006bd1]"
              }`}
            >
              {isRestoring ? (
                <>
                  <RotateCcw className="w-4 h-4 animate-spin" />
                  <span>در حال اعتبارسنجی و آغاز بازیابی...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {targetEnv === "PRODUCTION_ROLLBACK"
                      ? "تایید نهایی بازنشانی زنده"
                      : "آغاز بازیابی در سندباکس"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
