"use client";

import React, { useState, useMemo } from "react";
import {
  Archive,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Clock,
  Layers,
  Lock,
  ArrowDownToLine,
  FileText,
  Shield,
  Play,
} from "lucide-react";
import { BackupJob, BackupType, BackupStatus } from "@/types/backups";

interface BackupTableListProps {
  backups: BackupJob[];
  onSelectBackupForRestore?: (backup: BackupJob) => void;
  onRefresh?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function BackupTableList({
  backups,
  onSelectBackupForRestore,
  onRefresh,
}: BackupTableListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | BackupType>("ALL");

  const filteredBackups = useMemo(() => {
    return backups.filter((bk) => {
      const matchesSearch =
        bk.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bk.walStartLsn.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bk.tablesIncluded.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesType = filterType === "ALL" || bk.type === filterType;
      return matchesSearch && matchesType;
    });
  }, [backups, searchQuery, filterType]);

  const getTypeBadge = (type: BackupType) => {
    switch (type) {
      case "FULL":
        return {
          label: "کامل (Full)",
          bg: "bg-[#0381fe]/10 text-[#0381fe] border-[#0381fe]/30",
        };
      case "DIFF":
        return {
          label: "تفاضلی (Differential)",
          bg: "bg-[#7122fa]/10 text-[#7122fa] border-[#7122fa]/30",
        };
      case "CUSTOM_SELECTIVE":
        return {
          label: "سفارشی انتخابی",
          bg: "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30",
        };
      default:
        return {
          label: "افزایشی",
          bg: "bg-muted text-foreground border-border",
        };
    }
  };

  const getStatusBadge = (status: BackupStatus) => {
    switch (status) {
      case "COMPLETED":
        return {
          label: "موفق",
          icon: CheckCircle2,
          color: "text-[#00c9a7]",
          bg: "bg-[#00c9a7]/10 border-[#00c9a7]/30",
        };
      case "RUNNING":
        return {
          label: "در حال اجرا",
          icon: RotateCcw,
          color: "text-[#0381fe] animate-spin",
          bg: "bg-[#0381fe]/10 border-[#0381fe]/30",
        };
      case "FAILED":
        return {
          label: "ناموفق",
          icon: AlertCircle,
          color: "text-[#ff647c]",
          bg: "bg-[#ff647c]/10 border-[#ff647c]/30",
        };
      default:
        return {
          label: "در انتظار",
          icon: Clock,
          color: "text-muted-foreground",
          bg: "bg-muted border-border",
        };
    }
  };

  return (
    <div className="rounded-[28px] bg-card border border-border/80 p-6 md:p-8 shadow-xs space-y-6">
      {/* Title & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-[16px] bg-[#0381fe]/10 text-[#0381fe]">
              <Archive className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-extrabold text-foreground">
              فهرست اسنپ‌شات‌های پشتیبان (Backup Inventory & Object Lock)
            </h2>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            آرشیو فشرده‌شده با Zstandard و قفل سخت‌گیرانه WORM در ذخیره‌ساز ابری آف‌سایت.
          </p>
        </div>

        {/* Filter controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در شناسه، LSN یا جداول..."
              className="w-full pr-9 pl-4 py-2 rounded-[20px] bg-muted/50 border border-border/70 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0381fe]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-[20px] bg-muted/60 border border-border/60 text-xs">
            <button
              onClick={() => setFilterType("ALL")}
              className={`px-3 py-1 rounded-[16px] font-bold transition ${
                filterType === "ALL"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              همه ({backups.length})
            </button>
            <button
              onClick={() => setFilterType("FULL")}
              className={`px-3 py-1 rounded-[16px] font-bold transition ${
                filterType === "FULL"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              کامل
            </button>
            <button
              onClick={() => setFilterType("DIFF")}
              className={`px-3 py-1 rounded-[16px] font-bold transition ${
                filterType === "DIFF"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              تفاضلی
            </button>
            <button
              onClick={() => setFilterType("CUSTOM_SELECTIVE")}
              className={`px-3 py-1 rounded-[16px] font-bold transition ${
                filterType === "CUSTOM_SELECTIVE"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              سفارشی
            </button>
          </div>
        </div>
      </div>

      {/* Table Container */}
      {filteredBackups.length === 0 ? (
        <div className="rounded-[24px] bg-muted/30 border border-border/60 p-12 text-center space-y-3">
          <Archive className="w-10 h-10 text-muted-foreground mx-auto" />
          <h3 className="text-sm font-extrabold text-foreground">هیچ نسخه پشتیبانی یافت نشد</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            هیچ اسنپ‌شاتی با فیلتر فعلی تطابق ندارد. با کلیک بر روی بررسی پیشرفته می‌توانید یک نسخه جدید ایجاد نمایید.
          </p>
        </div>
      ) : (
        <div className="rounded-[24px] border border-border/80 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-muted/70 text-muted-foreground font-bold border-b border-border/60">
                <tr>
                  <th className="py-3.5 px-4">شناسه و نوع پشتیبان</th>
                  <th className="py-3.5 px-4">زمان ثبت</th>
                  <th className="py-3.5 px-4">حجم و ضریب فشرده‌سازی Zstd</th>
                  <th className="py-3.5 px-4">بازه لاگ LSN</th>
                  <th className="py-3.5 px-4">قفل داده WORM</th>
                  <th className="py-3.5 px-4">وضعیت</th>
                  <th className="py-3.5 px-4 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredBackups.map((bk) => {
                  const typeBadge = getTypeBadge(bk.type);
                  const statusBadge = getStatusBadge(bk.status);
                  const StatusIcon = statusBadge.icon;

                  const dateFormatted = new Date(bk.startedAt).toLocaleDateString("fa-IR", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <tr key={bk.id} className="hover:bg-muted/30 transition">
                      {/* ID and Type */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span className="font-mono font-bold text-foreground ltr:text-left block text-[11px]">
                            {bk.id}
                          </span>
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${typeBadge.bg}`}
                          >
                            {typeBadge.label}
                          </span>
                        </div>
                      </td>

                      {/* Timestamp */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-foreground block">{dateFormatted}</span>
                          <span className="font-mono text-[10px] text-muted-foreground ltr:text-left block">
                            {bk.startedAt.replace("T", " ").replace("Z", "")}
                          </span>
                        </div>
                      </td>

                      {/* Sizes & Zstd Ratio */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 font-bold text-foreground">
                            <span>{formatBytes(bk.compressedBytes)}</span>
                            <span className="text-[10px] text-muted-foreground font-normal">
                              (خام: {formatBytes(bk.sizeBytes)})
                            </span>
                          </div>
                          <span className="text-[10px] font-extrabold text-[#00c9a7]">
                            ضریب: {bk.compressionRatio}x کاهش حجم
                          </span>
                        </div>
                      </td>

                      {/* LSN */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[11px] ltr:text-left text-slate-400 space-y-0.5">
                          <div>S: {bk.walStartLsn}</div>
                          <div>E: {bk.walStopLsn}</div>
                        </div>
                      </td>

                      {/* WORM Lock */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-xs">
                          <Lock className="w-3.5 h-3.5 text-[#ffa100]" />
                          <span className="text-[11px] font-semibold text-foreground">
                            Object Lock فعال
                          </span>
                        </div>
                        <span className="text-[10px] text-muted-foreground block">
                          غیرقابل بازنویسی ۳۰ روز
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <div
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${statusBadge.bg} ${statusBadge.color}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          <span>{statusBadge.label}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => onSelectBackupForRestore?.(bk)}
                          className="px-3.5 py-1.5 rounded-[16px] bg-[#0381fe]/10 hover:bg-[#0381fe] text-[#0381fe] hover:text-white border border-[#0381fe]/30 text-xs font-bold transition flex items-center gap-1.5 mx-auto"
                          title="بازیابی آزمایشی به محیط استیجینگ"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>بازیابی استیجینگ</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
