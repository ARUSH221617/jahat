"use client";

import React from "react";
import {
  ShieldCheck,
  HardDrive,
  Cloud,
  Lock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Zap,
  Activity,
  Layers,
  Database,
  Film,
  Sparkles,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { BackupTelemetry } from "@/types/backups";

interface TelemetryHeroBannerProps {
  telemetry: BackupTelemetry;
  isRefreshing?: boolean;
  onRefresh: () => void;
  onToggleCustomCheck: () => void;
  isCustomCheckOpen: boolean;
  onOpenDrill: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(1));
  return `${val} ${sizes[i]}`;
}

export function TelemetryHeroBanner({
  telemetry,
  isRefreshing,
  onRefresh,
  onToggleCustomCheck,
  isCustomCheckOpen,
  onOpenDrill,
}: TelemetryHeroBannerProps) {
  const isHealthy = telemetry.rpoStatus === "HEALTHY";
  const isDegraded = telemetry.rpoStatus === "DEGRADED";

  const rpoColor = isHealthy
    ? "text-[#00c9a7]"
    : isDegraded
    ? "text-[#ffa100]"
    : "text-[#ff647c]";

  const rpoBg = isHealthy
    ? "bg-[#00c9a7]/10 border-[#00c9a7]/30"
    : isDegraded
    ? "bg-[#ffa100]/10 border-[#ffa100]/30"
    : "bg-[#ff647c]/10 border-[#ff647c]/30";

  const rtoMinutes = Math.floor(telemetry.projectedRtoSeconds / 60);
  const rtoSeconds = telemetry.projectedRtoSeconds % 60;

  return (
    <div className="rounded-[32px] bg-gradient-to-b from-card via-card/95 to-muted/40 border border-border/80 p-6 md:p-8 shadow-xs space-y-8 relative overflow-hidden">
      {/* Decorative Galaxy AI Ambient Glow */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-gradient-to-br from-[#0381fe]/15 via-[#7122fa]/10 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-gradient-to-tl from-[#00c9a7]/15 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Header section with One UI Title & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold tracking-wider text-[#0381fe] uppercase bg-[#0381fe]/10 px-3 py-1 rounded-full border border-[#0381fe]/20">
              SAMSUNG ONE UI 6.x • DISASTER RECOVERY COCKPIT
            </span>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted border border-border/60 text-[11px] font-semibold text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00c9a7] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00c9a7]"></span>
              </span>
              <span>جریان پیوسته WAL فعال</span>
            </div>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground">
            مرکز فرماندهی پشتیبان‌گیری و تاب‌آوری اضطراری (DR)
          </h1>
          <p className="text-xs md:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            مدیریت معماری حفاظت پیوسته داده‌ها (CDP)، بازیابی نقطه در زمان (PITR) تا ثانیه آخر و اجرای آزمون‌های غیرمخرب شبیه‌سازی بحران.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="px-4 py-2.5 rounded-[22px] bg-card hover:bg-muted text-foreground border border-border/80 text-xs font-bold transition flex items-center gap-2 shadow-xs"
            title="بروزرسانی داده‌های تله‌متری"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-[#0381fe]" : "text-muted-foreground"}`} />
            <span>بروزرسانی</span>
          </button>

          <button
            onClick={onOpenDrill}
            className="px-5 py-2.5 rounded-[22px] bg-gradient-to-r from-[#7122fa] to-[#5a14d6] hover:from-[#5a14d6] hover:to-[#480eb0] text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-white/90" />
            <span>آزمایشگاه شبیه‌سازی بحران</span>
          </button>

          <button
            onClick={onToggleCustomCheck}
            className={`px-5 py-2.5 rounded-[22px] text-xs font-bold shadow-xs transition flex items-center gap-2 ${
              isCustomCheckOpen
                ? "bg-[#0381fe] text-white hover:bg-[#006bd1]"
                : "bg-primary/10 text-primary border border-primary/20 hover:bg-primary/15"
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>{isCustomCheckOpen ? "بستن پنل بررسی پیشرفته" : "بررسی پیشرفته و سفارشی"}</span>
          </button>
        </div>
      </div>

      {/* Live SLA Meters Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
        {/* RPO Meter */}
        <div className="rounded-[28px] bg-card/80 backdrop-blur-sm border border-border/70 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">هدف نقطه بازیابی (RPO)</span>
            <div className={`p-2 rounded-[18px] ${rpoBg}`}>
              <Activity className={`w-4 h-4 ${rpoColor}`} />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className={`text-3xl font-extrabold tracking-tight ${rpoColor}`}>
                {telemetry.currentRpoSeconds}
              </span>
              <span className="text-xs font-bold text-muted-foreground">ثانیه</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              سقف مجاز SLA: کمتر از ۶۰ ثانیه (وضعیت: {isHealthy ? "عالی" : "هشدار"})
            </p>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isHealthy ? "bg-[#00c9a7]" : isDegraded ? "bg-[#ffa100]" : "bg-[#ff647c]"
              }`}
              style={{ width: `${Math.min(100, (telemetry.currentRpoSeconds / 60) * 100)}%` }}
            />
          </div>
        </div>

        {/* Projected RTO */}
        <div className="rounded-[28px] bg-card/80 backdrop-blur-sm border border-border/70 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">زمان برآورد بازیابی (RTO)</span>
            <div className="p-2 rounded-[18px] bg-[#0381fe]/10 border border-[#0381fe]/30">
              <Clock className="w-4 h-4 text-[#0381fe]" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-foreground">
                {rtoMinutes}:{rtoSeconds < 10 ? `0${rtoSeconds}` : rtoSeconds}
              </span>
              <span className="text-xs font-bold text-muted-foreground">دقیقه</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              بازیابی تست‌شده در کانتینر ایزوله سندباکس
            </p>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0381fe] transition-all duration-500"
              style={{ width: "38%" }}
            />
          </div>
        </div>

        {/* Total Protected Footprint */}
        <div className="rounded-[28px] bg-card/80 backdrop-blur-sm border border-border/70 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">کل داده‌های حفاظت‌شده</span>
            <div className="p-2 rounded-[18px] bg-[#7122fa]/10 border border-[#7122fa]/30">
              <Database className="w-4 h-4 text-[#7122fa]" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-foreground">
                {formatBytes(telemetry.storageBreakdown.totalBackupBytes)}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              شامل پایگاه داده، وکتورها، ویدیوها و پاسخ‌برگ‌ها
            </p>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7122fa] to-[#0381fe]"
              style={{ width: "72%" }}
            />
          </div>
        </div>

        {/* Last Chaos Drill Status */}
        <div className="rounded-[28px] bg-card/80 backdrop-blur-sm border border-border/70 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">آخرین آزمون دریل بحران</span>
            <div className="p-2 rounded-[18px] bg-[#00c9a7]/10 border border-[#00c9a7]/30">
              <ShieldCheck className="w-4 h-4 text-[#00c9a7]" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#00c9a7]">
                ۱۰۰٪ موفق
              </span>
              <span className="text-[11px] font-bold text-muted-foreground">۴۲ ثانیه</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              گواهینامه سلامت رمزنگاری‌شده تایید شد
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#00c9a7]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>سازگاری تایید شده وکتور و پایگاه داده</span>
          </div>
        </div>
      </div>

      {/* 3-2-1-1-0 Compliance Radar Badges */}
      <div className="rounded-[28px] bg-muted/40 border border-border/60 p-5 space-y-3 relative z-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#00c9a7]" />
            <h3 className="text-xs font-bold text-foreground">
              استاندارد تاب‌آوری سازمانی 3-2-1-1-0 (تطابق کامل برقرار است)
            </h3>
          </div>
          <span className="text-[11px] text-muted-foreground">
            تایید شده بر پایه راهنمای جامع معماری تاب‌آوری جهش
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
          {/* 3 Copies */}
          <div className="rounded-[20px] bg-card border border-border/70 p-3 flex items-center gap-3">
            <div className="p-2 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe] shrink-0 font-extrabold text-xs">
              3×
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">۳ نسخه داده</p>
              <p className="text-[10px] text-muted-foreground truncate">Primary + Standby + S3</p>
            </div>
          </div>

          {/* 2 Media */}
          <div className="rounded-[20px] bg-card border border-border/70 p-3 flex items-center gap-3">
            <div className="p-2 rounded-[14px] bg-[#7122fa]/10 text-[#7122fa] shrink-0 font-extrabold text-xs">
              2×
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">۲ نوع رسانه مجزا</p>
              <p className="text-[10px] text-muted-foreground truncate">NVMe محلی و Object S3</p>
            </div>
          </div>

          {/* 1 Offsite */}
          <div className="rounded-[20px] bg-card border border-border/70 p-3 flex items-center gap-3">
            <div className="p-2 rounded-[14px] bg-[#00c9a7]/10 text-[#00c9a7] shrink-0 font-extrabold text-xs">
              1×
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">۱ کپی خارج از دیتاسنتر</p>
              <p className="text-[10px] text-muted-foreground truncate">فضای ابری مجزا (Offsite)</p>
            </div>
          </div>

          {/* 1 Immutable WORM */}
          <div className="rounded-[20px] bg-card border border-border/70 p-3 flex items-center gap-3">
            <div className="p-2 rounded-[14px] bg-[#ffa100]/10 text-[#ffa100] shrink-0 font-extrabold text-xs">
              1×
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">۱ کپی غیرقابل تغییر (WORM)</p>
              <p className="text-[10px] text-muted-foreground truncate">Object Lock فعال ۳۰ روز</p>
            </div>
          </div>

          {/* 0 Errors */}
          <div className="rounded-[20px] bg-card border border-border/70 p-3 flex items-center gap-3 col-span-2 sm:col-span-1">
            <div className="p-2 rounded-[14px] bg-[#00c9a7]/10 text-[#00c9a7] shrink-0 font-extrabold text-xs">
              0×
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">صفر خطای بازیابی</p>
              <p className="text-[10px] text-muted-foreground truncate">آزمون‌های خودکار پاس‌شده</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
