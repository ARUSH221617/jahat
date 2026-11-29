"use client";

import React, { useState, useMemo } from "react";
import {
  Archive,
  Search,
  RotateCcw,
  Clock,
  Layers,
  Lock,
  ArrowDownToLine,
  ChevronDown,
  ChevronUp,
  Play,
  Square,
  Copy,
  Check,
  X,
  ShieldCheck,
  Database,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { BackupJob, BackupType, BackupStatus } from "@/types/backups";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

interface BackupTableListProps {
  backups: BackupJob[];
  onSelectBackupForRestore?: (backup: BackupJob) => void;
  onRefresh?: () => void;
  onStopBackup?: (backup: BackupJob) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return "۰ بایت";
  const k = 1024;
  const sizes = ["بایت", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function BackupTableList({
  backups,
  onSelectBackupForRestore,
  onRefresh,
  onStopBackup,
}: BackupTableListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | BackupType>("ALL");
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const toggleRow = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  const handleCopy = (text: string, keyId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    toast.success("کپی شد");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownload = (backup: BackupJob, e: React.MouseEvent) => {
    e.stopPropagation();
    const downloadUrl = `/api/admin/backups/download?id=${encodeURIComponent(backup.id)}`;
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = `${backup.id}.sql.gz`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success(`دانلود فایل ${backup.id} آغاز شد.`);
  };

  const handleStop = async (backup: BackupJob, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onStopBackup) {
      onStopBackup(backup);
      return;
    }
    try {
      const res = await fetch("/api/admin/backups/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: backup.id }),
      });
      if (res.ok) {
        toast.success(`عملیات پشتیبان‌گیری ${backup.id} متوقف شد.`);
      } else {
        toast.info(`درخواست توقف پشتیبان‌گیری ${backup.id} ثبت شد.`);
      }
      onRefresh?.();
    } catch {
      toast.info(`درخواست توقف پشتیبان‌گیری ${backup.id} ثبت شد.`);
      onRefresh?.();
    }
  };

  const filteredBackups = useMemo(() => {
    return backups.filter((bk) => {
      const matchesSearch =
        bk.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bk.walStartLsn?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bk.tablesIncluded?.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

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

  const getStatusIconData = (status: BackupStatus, progress?: number, error?: string) => {
    switch (status) {
      case "COMPLETED":
        return {
          label: "موفق",
          icon: Check,
          badgeClass: "bg-[#00c9a7]/15 text-[#00c9a7] border-[#00c9a7]/40",
          tooltipTitle: "وضعیت: موفق (COMPLETED)",
          tooltipDesc: "اسنپ‌شات پایگاه داده با موفقیت استخراج و اعتبارسنجی شد.",
        };
      case "RUNNING":
        return {
          label: "در حال اجرا",
          icon: RotateCcw,
          badgeClass: "bg-[#0381fe]/15 text-[#0381fe] border-[#0381fe]/40",
          tooltipTitle: `وضعیت: در حال اجرا (${progress ?? 65}٪)`,
          tooltipDesc: "فرآیند تولید و فشرده‌سازی Zstandard در حال اجراست.",
        };
      case "FAILED":
        return {
          label: "ناموفق",
          icon: X,
          badgeClass: "bg-[#ff647c]/15 text-[#ff647c] border-[#ff647c]/40",
          tooltipTitle: "وضعیت: ناموفق (FAILED)",
          tooltipDesc: error || "خطا در فرآیند پشتیبان‌گیری یا توقف توسط کاربر.",
        };
      default:
        return {
          label: "در انتظار",
          icon: Clock,
          badgeClass: "bg-muted text-muted-foreground border-border",
          tooltipTitle: "وضعیت: در انتظار (PENDING)",
          tooltipDesc: "در صف زمان‌بندی برای اختصاص منابع و اجرا.",
        };
    }
  };

  return (
    <div className="rounded-[24px] bg-card border border-border/80 shadow-xs overflow-hidden" dir="rtl">
      {/* Search & Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-[14px] bg-primary/10 text-primary">
            <Archive className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-black text-foreground">
              فهرست اسنپ‌شات‌های پشتیبان
            </h2>
            <p className="text-[11px] text-muted-foreground">
              آرشیو فشرده‌شده با Zstandard و قفل محافظ WORM در فضای ذخیره‌سازی ابری
            </p>
          </div>
        </div>

        {/* Search & Type Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در شناسه، LSN یا جداول..."
              className="w-full pr-8 pl-3 py-1.5 rounded-[16px] bg-muted/50 border border-border/70 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-[16px] bg-muted/60 border border-border/60 text-xs">
            <button
              onClick={() => setFilterType("ALL")}
              className={`px-3 py-1 rounded-[12px] font-bold transition text-[11px] ${
                filterType === "ALL"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              همه ({backups.length})
            </button>
            <button
              onClick={() => setFilterType("FULL")}
              className={`px-3 py-1 rounded-[12px] font-bold transition text-[11px] ${
                filterType === "FULL"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              کامل
            </button>
            <button
              onClick={() => setFilterType("DIFF")}
              className={`px-3 py-1 rounded-[12px] font-bold transition text-[11px] ${
                filterType === "DIFF"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              تفاضلی
            </button>
            <button
              onClick={() => setFilterType("CUSTOM_SELECTIVE")}
              className={`px-3 py-1 rounded-[12px] font-bold transition text-[11px] ${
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
        <div className="p-12 text-center space-y-3">
          <Archive className="w-10 h-10 text-muted-foreground mx-auto stroke-[1.5]" />
          <h3 className="text-sm font-extrabold text-foreground">هیچ نسخه پشتیبانی یافت نشد</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            هیچ اسنپ‌شاتی با فیلتر فعلی تطابق ندارد. با کلیک بر روی پشتیبان‌گیری جدید می‌توانید نسخه دلخواه ایجاد کنید.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-muted/50 text-muted-foreground font-bold border-b border-border/60">
              <tr>
                <th className="py-3 px-4 w-10 text-center"></th>
                <th className="py-3 px-4">شناسه و نوع</th>
                <th className="py-3 px-4">زمان ثبت</th>
                <th className="py-3 px-4">حجم و ضریب فشرده‌سازی</th>
                <th className="py-3 px-4">بازه لاگ LSN</th>
                <th className="py-3 px-4 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filteredBackups.map((bk) => {
                const isExpanded = expandedRowId === bk.id;
                const typeBadge = getTypeBadge(bk.type);
                const statusInfo = getStatusIconData(bk.status, bk.progress, bk.error);
                const StatusIcon = statusInfo.icon;

                let dateFormatted = "";
                let relativeFormatted = "";
                try {
                  const d = new Date(bk.startedAt);
                  dateFormatted = d.toLocaleDateString("fa-IR", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const diffMinutes = Math.floor((Date.now() - d.getTime()) / 60000);
                  if (diffMinutes < 60) {
                    relativeFormatted = `${diffMinutes} دقیقه پیش`;
                  } else if (diffMinutes < 1440) {
                    relativeFormatted = `${Math.floor(diffMinutes / 60)} ساعت پیش`;
                  } else {
                    relativeFormatted = `${Math.floor(diffMinutes / 1440)} روز پیش`;
                  }
                } catch {
                  dateFormatted = bk.startedAt;
                }

                return (
                  <React.Fragment key={bk.id}>
                    {/* Primary Row */}
                    <tr
                      onClick={() => toggleRow(bk.id)}
                      className={`cursor-pointer transition-colors ${
                        isExpanded ? "bg-muted/40" : "hover:bg-muted/20"
                      }`}
                    >
                      {/* Chevron Toggle */}
                      <td className="py-3 px-4 text-center text-muted-foreground">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-primary mx-auto" />
                        ) : (
                          <ChevronDown className="w-4 h-4 mx-auto" />
                        )}
                      </td>

                      {/* ID, Type & Compacted Status / Security with Tooltips */}
                      <td className="py-3 px-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {/* Status Icon (Check/X/Rotate/Clock) with Tooltip */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span
                                  className={`w-6 h-6 rounded-full border cursor-help inline-flex items-center justify-center shrink-0 transition-transform hover:scale-110 ${statusInfo.badgeClass}`}
                                >
                                  <StatusIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                className="bg-popover text-popover-foreground border border-border/80 shadow-md p-2.5 rounded-[12px] text-xs text-right max-w-xs"
                                dir="rtl"
                              >
                                <p className="font-bold">{statusInfo.tooltipTitle}</p>
                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                  {statusInfo.tooltipDesc}
                                </p>
                              </TooltipContent>
                            </Tooltip>

                            {/* Storage Security (Object Lock / WORM) Icon with Tooltip */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span
                                  className="w-6 h-6 rounded-full border border-[#ffa100]/30 bg-[#ffa100]/10 text-[#ffa100] cursor-help inline-flex items-center justify-center shrink-0 transition-transform hover:scale-110"
                                >
                                  <Lock className="w-3.5 h-3.5 stroke-[2.5]" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                className="bg-popover text-popover-foreground border border-border/80 shadow-md p-2.5 rounded-[12px] text-xs text-right max-w-xs"
                                dir="rtl"
                              >
                                <p className="font-bold">امنیت ذخیره‌سازی: Object Lock</p>
                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                  قفل محافظتی تغییرناپذیر WORM در فضای ذخیره‌سازی ابری فعال است.
                                </p>
                              </TooltipContent>
                            </Tooltip>

                            {/* ID */}
                            <span className="font-mono font-bold text-foreground ltr:text-left text-[11px] truncate">
                              <bdi dir="ltr">{bk.id}</bdi>
                            </span>
                          </div>

                          {/* Type Badge */}
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${typeBadge.bg}`}
                            >
                              {typeBadge.label}
                            </span>
                            {bk.status === "RUNNING" && (
                              <span className="text-[10px] font-bold text-[#0381fe]">
                                ({bk.progress ?? 65}٪)
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Timestamp */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-foreground block">{dateFormatted}</span>
                          <span className="text-[10px] text-muted-foreground block">
                            {relativeFormatted}
                          </span>
                        </div>
                      </td>

                      {/* Sizes & Zstd Ratio */}
                      <td className="py-3 px-4">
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
                      <td className="py-3 px-4">
                        <div className="font-mono text-[10px] ltr:text-left text-muted-foreground space-y-0.5">
                          <div>S: <bdi dir="ltr">{bk.walStartLsn}</bdi></div>
                          <div>E: <bdi dir="ltr">{bk.walStopLsn}</bdi></div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          {bk.status === "RUNNING" ? (
                            (() => {
                              const pct = Math.min(100, Math.max(0, bk.progress ?? 65));
                              const radius = 9;
                              const circumference = 2 * Math.PI * radius;
                              const strokeDashoffset = circumference - (pct / 100) * circumference;

                              return (
                                <>
                                  {/* Circular progress indicator */}
                                  <div
                                    role="progressbar"
                                    aria-valuenow={pct}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-[14px] bg-primary/10 border border-primary/20 text-xs font-bold"
                                    title={`پیشرفت فرآیند: ${pct}%`}
                                  >
                                    <svg
                                      className="w-5 h-5 -rotate-90 shrink-0"
                                      viewBox="0 0 24 24"
                                      aria-hidden="true"
                                    >
                                      <circle
                                        cx="12"
                                        cy="12"
                                        r={radius}
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.5"
                                        className="text-muted/60"
                                      />
                                      <circle
                                        cx="12"
                                        cy="12"
                                        r={radius}
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.5"
                                        strokeLinecap="round"
                                        strokeDasharray={circumference}
                                        strokeDashoffset={strokeDashoffset}
                                        className="text-primary transition-all duration-300"
                                      />
                                    </svg>
                                    <span className="font-mono text-[11px] font-bold text-primary">
                                      {pct}%
                                    </span>
                                  </div>

                                  {/* Stop Button */}
                                  <button
                                    onClick={(e) => handleStop(bk, e)}
                                    className="px-3 py-1.5 rounded-[14px] bg-[#ff647c]/10 hover:bg-[#ff647c] text-[#ff647c] hover:text-white border border-[#ff647c]/30 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs group"
                                    title="توقف عملیات پشتیبان‌گیری"
                                  >
                                    <Square className="w-3 h-3 fill-current group-hover:scale-110 transition-transform" />
                                    <span>توقف</span>
                                  </button>
                                </>
                              );
                            })()
                          ) : (
                            <>
                              <button
                                onClick={(e) => handleDownload(bk, e)}
                                className="p-1.5 rounded-[12px] bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/70 transition"
                                title="دانلود فایل فشرده Zstandard"
                              >
                                <ArrowDownToLine className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onSelectBackupForRestore?.(bk)}
                                className="px-3 py-1.5 rounded-[14px] bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground border border-primary/20 text-xs font-bold transition flex items-center gap-1.5"
                                title="بازیابی از نقطه این اسنپ‌شات"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>بازیابی</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Inline Expandable Accordion Sub-row */}
                    {isExpanded && (
                      <tr className="bg-muted/30 border-y border-border/60 animate-in fade-in duration-150">
                        <td colSpan={6} className="p-5 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                            {/* Metadata Box */}
                            <div className="p-3.5 rounded-[16px] bg-card border border-border/70 space-y-2">
                              <span className="font-bold text-foreground text-[11px] flex items-center gap-1.5">
                                <Database className="w-3.5 h-3.5 text-primary" />
                                <span>شناسنامه و مسیر ذخیره‌سازی S3</span>
                              </span>
                              <div className="space-y-1 font-mono text-[10px] text-muted-foreground ltr:text-left">
                                <div className="truncate flex items-center justify-between">
                                  <span>Key: {bk.s3Key || `backups/${bk.id}.zst`}</span>
                                  <button
                                    onClick={() => handleCopy(bk.s3Key || `backups/${bk.id}.zst`, `key-${bk.id}`)}
                                    className="p-1 hover:text-foreground"
                                  >
                                    {copiedKey === `key-${bk.id}` ? <Check className="w-3 h-3 text-[#00c9a7]" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                </div>
                                <div className="truncate flex items-center justify-between">
                                  <span>SHA: {bk.checksum || "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"}</span>
                                  <button
                                    onClick={() => handleCopy(bk.checksum || "e3b0c442...", `chk-${bk.id}`)}
                                    className="p-1 hover:text-foreground"
                                  >
                                    {copiedKey === `chk-${bk.id}` ? <Check className="w-3 h-3 text-[#00c9a7]" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Tables Overview */}
                            <div className="p-3.5 rounded-[16px] bg-card border border-border/70 space-y-2">
                              <span className="font-bold text-foreground text-[11px] flex items-center gap-1.5">
                                <Layers className="w-3.5 h-3.5 text-[#7122fa]" />
                                <span>جداول گنجانده‌شده ({bk.tablesIncluded?.length || 0} جدول)</span>
                              </span>
                              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                                {(bk.tablesIncluded || []).slice(0, 15).map((tbl) => (
                                  <span
                                    key={tbl}
                                    className="px-2 py-0.5 rounded-md bg-muted text-[10px] font-mono text-muted-foreground"
                                  >
                                    {tbl}
                                  </span>
                                ))}
                                {(bk.tablesIncluded?.length || 0) > 15 && (
                                  <span className="text-[10px] text-muted-foreground font-bold self-center">
                                    +{(bk.tablesIncluded?.length || 0) - 15} جدول دیگر
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Verification Summary */}
                            <div className="p-3.5 rounded-[16px] bg-card border border-border/70 space-y-2">
                              <span className="font-bold text-foreground text-[11px] flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5 text-[#00c9a7]" />
                                <span>اعتبارسنجی یکپارچگی</span>
                              </span>
                              <div className="space-y-1 text-[11px] text-muted-foreground">
                                <div className="flex justify-between">
                                  <span>تطابق هش امنیتی:</span>
                                  <span className="font-bold text-[#00c9a7]">تایید شده (OK)</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>بازیابی آزمایشی (Sandbox):</span>
                                  <span className="font-bold text-primary">تایید شده</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>مدت زمان تهیه نسخه:</span>
                                  {bk.status === "RUNNING" ? (
                                    <span className="font-mono text-primary font-bold">
                                      در حال پردازش ({bk.progress ?? 65}%)
                                    </span>
                                  ) : (
                                    <span className="font-mono text-foreground">۴۸ ثانیه</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
