"use client";

import React, { useState, useEffect } from "react";
import { Bot, ShieldCheck, CheckCircle2, XCircle, ArrowRight, Loader2, Key, Terminal } from "lucide-react";
import Link from "next/link";

interface AuthorizeClientProps {
  callbackUrl: string;
  cancelUrl: string;
  clientId: string;
  redirectUri: string;
  codeChallengeMethod: string;
}

export function AuthorizeClient({
  callbackUrl,
  cancelUrl,
  clientId,
  redirectUri,
  codeChallengeMethod,
}: AuthorizeClientProps) {
  const [countdown, setCountdown] = useState(2);
  const [isAuthorizing, setIsAuthorizing] = useState(false);

  useEffect(() => {
    if (countdown <= 0) {
      handleAuthorize();
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  const handleAuthorize = () => {
    setIsAuthorizing(true);
    window.location.href = callbackUrl;
  };

  const handleCancel = () => {
    window.location.href = cancelUrl;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/20 font-sans text-right" dir="rtl">
      <div className="w-full max-w-lg rounded-[32px] bg-card border border-border/80 p-6 sm:p-8 shadow-xl space-y-6 animate-in fade-in-50 duration-200">
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-border/60 pb-6">
          <div className="w-14 h-14 rounded-[22px] bg-[#7122fa]/10 text-[#7122fa] flex items-center justify-center shrink-0 border border-[#7122fa]/20 shadow-xs">
            <Bot className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#7122fa] tracking-wider uppercase">
              <span>Model Context Protocol</span>
              <span>•</span>
              <span>احراز هویت کلاینت</span>
            </div>
            <h1 className="text-xl font-black text-foreground mt-0.5">
              مجوز اتصال VS Code به سرور MCP
            </h1>
          </div>
        </div>

        {/* Details Card */}
        <div className="space-y-4 text-xs">
          <p className="text-muted-foreground leading-relaxed">
            کلاینت <strong>VS Code</strong> درخواست اتصال به سرور MCP سامانه جهات را ارسال نموده است. این اتصال تحت نقش سیستمی <code className="font-mono text-[#7122fa] bg-[#7122fa]/10 px-1.5 py-0.5 rounded">AGENT</code> برقرار شده و محدود به مجوزهای اعطا شده در ماتریس دسترسی‌ها (RBAC) خواهد بود.
          </p>

          <div className="rounded-[20px] bg-muted/40 border border-border/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">شناسه کلاینت (Client ID):</span>
              <span className="font-mono font-bold text-foreground text-[11px] truncate max-w-[240px] ltr text-left">
                {clientId || "VS Code MCP Client"}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">آدرس بازگشت (Redirect URI):</span>
              <span className="font-mono font-bold text-[#0381fe] text-[11px] ltr text-left">
                {redirectUri}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">روش احراز هویت PKCE:</span>
              <span className="font-mono font-bold text-[#00c9a7] text-[11px]">
                {codeChallengeMethod} (RFC 7636)
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-border/40">
              <span className="text-muted-foreground">نقش دسترسی در سامانه:</span>
              <div className="flex items-center gap-1.5 text-[#7122fa] font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>نقش AGENT (محدود به RBAC)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={handleAuthorize}
            disabled={isAuthorizing}
            className="w-full py-3.5 px-4 rounded-[22px] bg-[#7122fa] hover:bg-[#5e17d6] text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2"
          >
            {isAuthorizing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>در حال انتقال به VS Code...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  تایید اتصال و بازگشت به VS Code ({countdown > 0 ? `اتصال خودکار تا ${countdown} ثانیه` : "آماده اتصال"})
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCancel}
            disabled={isAuthorizing}
            className="w-full py-2.5 px-4 rounded-[20px] bg-transparent hover:bg-muted text-muted-foreground text-xs font-semibold transition"
          >
            انصراف و لغو اتصال
          </button>
        </div>

        <div className="text-center">
          <Link
            href="/admin/settings/mcp"
            className="text-[11px] text-muted-foreground hover:text-foreground transition underline"
          >
            بازگشت به پنل مدیریت MCP در جهات
          </Link>
        </div>
      </div>
    </div>
  );
}
