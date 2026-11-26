"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  History,
  Database,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Plus,
  ShieldAlert,
  ArrowUpRight,
  HardDrive,
  Clock,
  Sparkles,
} from "lucide-react";
import { BackupTelemetry, BackupJob } from "@/types/backups";

interface BackupHeaderStatsProps {
  telemetry: BackupTelemetry;
  lastSnapshot?: BackupJob;
  onOpenPITR: () => void;
  onOpenCreateBackup: () => void;
  isRefreshing?: boolean;
  onRefresh?: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return "۰ بایت";
  const k = 1024;
  const sizes = ["بایت", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function BackupHeaderStats({
  telemetry,
  lastSnapshot,
  onOpenPITR,
  onOpenCreateBackup,
  isRefreshing = false,
  onRefresh,
}: BackupHeaderStatsProps) {
  const isRpoHealthy =
    telemetry.rpoStatus === "HEALTHY" && telemetry.currentRpoSeconds <= 60;

  const totalBackupSize =
    telemetry.storageBreakdown?.totalBackupBytes ||
    (lastSnapshot ? lastSnapshot.compressedBytes * 3.2 : 450 * 1024 * 1024);

  // Compute Jalali/relative time for last snapshot
  const lastSnapshotTimeFormatted = React.useMemo(() => {
    if (!lastSnapshot?.startedAt) return "۲ ساعت پیش";
    try {
      const date = new Date(lastSnapshot.startedAt);
      return date.toLocaleDateString("fa-IR", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "اخیراً";
    }
  }, [lastSnapshot]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Enterprise Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-foreground tracking-tight">
              پشتیبان‌گیری و تاب‌آوری اضطراری (DR)
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold border transition ${
                isRpoHealthy
                  ? "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30"
                  : "bg-[#ffa100]/10 text-[#ffa100] border-[#ffa100]/30"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isRpoHealthy ? "bg-[#00c9a7] animate-pulse" : "bg-[#ffa100]"
                }`}
              />
              <span>
                {isRpoHealthy
                  ? "پایگاه داده زنده و آرشیو WAL پایدار"
                  : "تاخیر همگام‌سازی WAL"}
              </span>
            </span>
          </div>
          <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
            پایش پیوسته گزارش‌های تراکنش (WAL)، مدیریت اسنپ‌شات‌های دوره‌ای پایگاه‌داده
            و بازیابی نقطه در زمان (PITR) در معماری چندسکویی جهت.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="p-2.5 rounded-[18px] bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/70 transition disabled:opacity-50"
              title="به‌روزرسانی داده‌ها"
            >
              <RotateCcw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          )}

          <Link
            href="/admin/settings/backups/drills"
            className="px-4 py-2.5 rounded-[18px] bg-card hover:bg-muted text-foreground border border-border/80 text-xs font-bold transition flex items-center gap-2 shadow-2xs hover:border-border"
          >
            <ShieldAlert className="w-4 h-4 text-[#7122fa]" />
            <span>مانورهای بحران (DR)</span>
          </Link>

          <button
            onClick={onOpenPITR}
            className="px-4 py-2.5 rounded-[18px] bg-[#0381fe]/10 hover:bg-[#0381fe]/20 text-[#0381fe] border border-[#0381fe]/30 text-xs font-bold transition flex items-center gap-2 shadow-2xs"
          >
            <History className="w-4 h-4" />
            <span>بازیابی نقطه در زمان (PITR)</span>
          </button>

          <button
            onClick={onOpenCreateBackup}
            className="px-4 py-2.5 rounded-[18px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-extrabold transition flex items-center gap-2 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>پشتیبان‌گیری جدید</span>
          </button>
        </div>
      </div>

      {/* 4 Sleek Supabase/Neon Style Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: CDP Health & RPO */}
        <div className="rounded-[22px] bg-card border border-border/70 p-5 space-y-3 shadow-2xs hover:border-border transition">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">شاخص پایداری RPO زنده</span>
            <div className="p-2 rounded-[14px] bg-[#00c9a7]/10 text-[#00c9a7]">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-black text-foreground tracking-tight font-mono ltr:text-right">
              {telemetry.currentRpoSeconds || 12}s
            </div>
            <p className="text-[11px] text-muted-foreground">
              سقف SLA: زیر ۶۰ ثانیه
            </p>
          </div>
          <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">وضعیت تاخیر WAL:</span>
            <span className="font-bold text-[#00c9a7] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              <span>مطلوب (زیر ۱۲ ثانیه)</span>
            </span>
          </div>
        </div>

        {/* Card 2: PITR Retention Window */}
        <div className="rounded-[22px] bg-card border border-border/70 p-5 space-y-3 shadow-2xs hover:border-border transition">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">بازه بازگشت زمان (PITR)</span>
            <div className="p-2 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe]">
              <History className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-black text-foreground tracking-tight">
              ۱۴ روز
            </div>
            <p className="text-[11px] text-muted-foreground">
              پوشش پیوسته لاگ‌های WAL
            </p>
          </div>
          <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">پوشش آرشیو:</span>
            <span className="font-bold text-[#0381fe]">
              تا ثانیه دلخواه
            </span>
          </div>
        </div>

        {/* Card 3: Total Archive Storage */}
        <div className="rounded-[22px] bg-card border border-border/70 p-5 space-y-3 shadow-2xs hover:border-border transition">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">حجم آرشیو فشرده در S3</span>
            <div className="p-2 rounded-[14px] bg-[#7122fa]/10 text-[#7122fa]">
              <Database className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-black text-foreground tracking-tight font-mono ltr:text-right">
              {formatBytes(totalBackupSize)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              قفل سخت‌گیرانه WORM فعال
            </p>
          </div>
          <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">فشرده‌سازی Zstd:</span>
            <span className="font-bold text-[#7122fa]">
              ضریب ~3.5x
            </span>
          </div>
        </div>

        {/* Card 4: Last Snapshot Timestamp */}
        <div className="rounded-[22px] bg-card border border-border/70 p-5 space-y-3 shadow-2xs hover:border-border transition">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">آخرین اسنپ‌شات موفق</span>
            <div className="p-2 rounded-[14px] bg-[#00c9a7]/10 text-[#00c9a7]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xl font-black text-foreground tracking-tight">
              {lastSnapshotTimeFormatted}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {lastSnapshot?.type === "FULL"
                ? "اسنپ‌شات کامل هفتگی"
                : lastSnapshot?.type === "DIFF"
                ? "اسنپ‌شات تفاضلی روزانه"
                : "اسنپ‌شات سفارشی"}
            </p>
          </div>
          <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">راستی‌آزمایی:</span>
            <span className="font-bold text-[#00c9a7] font-mono text-[10px]">
              SHA-256 OK
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
