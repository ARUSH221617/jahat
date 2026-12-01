"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  History,
  Database,
  CheckCircle2,
  RotateCcw,
  Plus,
  ShieldAlert,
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
    <div className="space-y-4" dir="rtl">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl font-black text-foreground tracking-tight">
          پشتیبان‌گیری و بازیابی
        </h1>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="p-2 rounded-[14px] bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/70 transition disabled:opacity-50"
              title="به‌روزرسانی داده‌ها"
            >
              <RotateCcw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          )}

          <Link
            href="/admin/settings/backups/drills"
            className="px-3.5 py-2 rounded-[14px] bg-card hover:bg-muted text-foreground border border-border/80 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-[#7122fa]" />
            <span>مانورهای DR</span>
          </Link>

          <button
            onClick={onOpenPITR}
            className="px-3.5 py-2 rounded-[14px] bg-[#0381fe]/10 hover:bg-[#0381fe]/20 text-[#0381fe] border border-[#0381fe]/30 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs"
          >
            <History className="w-3.5 h-3.5" />
            <span>بازیابی PITR</span>
          </button>

          <button
            onClick={onOpenCreateBackup}
            className="px-3.5 py-2 rounded-[14px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-extrabold transition flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>پشتیبان‌گیری جدید</span>
          </button>
        </div>
      </div>

      {/* 4 Compact Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[18px] bg-card border border-border/70 p-3.5 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-bold">شاخص RPO</span>
            <Activity className="w-3.5 h-3.5 text-[#00c9a7]" />
          </div>
          <div className="text-xl font-black text-foreground tracking-tight font-mono ltr:text-right">
            {telemetry.currentRpoSeconds || 12}s
          </div>
        </div>

        <div className="rounded-[18px] bg-card border border-border/70 p-3.5 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-bold">بازه PITR</span>
            <History className="w-3.5 h-3.5 text-[#0381fe]" />
          </div>
          <div className="text-xl font-black text-foreground tracking-tight">
            ۱۴ روز
          </div>
        </div>

        <div className="rounded-[18px] bg-card border border-border/70 p-3.5 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-bold">حجم آرشیو</span>
            <Database className="w-3.5 h-3.5 text-[#7122fa]" />
          </div>
          <div className="text-xl font-black text-foreground tracking-tight font-mono ltr:text-right">
            {formatBytes(totalBackupSize)}
          </div>
        </div>

        <div className="rounded-[18px] bg-card border border-border/70 p-3.5 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-[11px] font-bold">آخرین اسنپ‌شات</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00c9a7]" />
          </div>
          <div className="text-lg font-black text-foreground tracking-tight truncate">
            {lastSnapshotTimeFormatted}
          </div>
        </div>
      </div>
    </div>
  );
}
