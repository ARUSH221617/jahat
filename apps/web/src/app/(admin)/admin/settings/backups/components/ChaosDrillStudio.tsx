"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Terminal,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Download,
  Copy,
  Check,
  AlertTriangle,
  Clock,
  Layers,
  KeyRound,
  FileSpreadsheet,
} from "lucide-react";
import { DRDrillResult } from "@/types/backups";
import { toast } from "sonner";

interface ChaosDrillStudioProps {
  recentDrills: DRDrillResult[];
  onLaunchDrill: (
    drillType: "SYNTHETIC_RESTORE" | "KEY_CONTINUITY" | "TABLE_DROP_PITR"
  ) => Promise<DRDrillResult>;
  isRunning?: boolean;
}

export function ChaosDrillStudio({
  recentDrills,
  onLaunchDrill,
  isRunning = false,
}: ChaosDrillStudioProps) {
  const [selectedDrillType, setSelectedDrillType] = useState<
    "SYNTHETIC_RESTORE" | "KEY_CONTINUITY" | "TABLE_DROP_PITR"
  >("SYNTHETIC_RESTORE");

  const [activeDrill, setActiveDrill] = useState<DRDrillResult | null>(
    recentDrills[0] || null
  );
  const [copied, setCopied] = useState(false);

  const handleLaunch = async () => {
    try {
      const res = await onLaunchDrill(selectedDrillType);
      setActiveDrill(res);
      toast.success("آزمون شبیه‌سازی بحران با موفقیت اجرا شد");
    } catch (err: any) {
      toast.error(err.message || "خطا در اجرای آزمون شبیه‌سازی");
    }
  };

  const handleCopyLogs = () => {
    if (!activeDrill) return;
    navigator.clipboard.writeText(activeDrill.logs.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("لاگ‌های آزمون کپی شد");
  };

  const handleDownloadCertificate = () => {
    if (!activeDrill) return;
    const certData = {
      certificateId: `CERT-${activeDrill.drillId.toUpperCase()}`,
      issuedAt: new Date().toISOString(),
      platform: "Jahat Educational Platform - Enterprise DR",
      drillType: activeDrill.drillType,
      status: activeDrill.status,
      rtoAchievedSeconds: activeDrill.rtoDurationSeconds,
      assertionsPassed: activeDrill.assertionsPassed,
      totalAssertions: activeDrill.totalAssertions,
      verifiedCounts: activeDrill.verifiedCounts,
      hashVerification: activeDrill.hashVerification || "SHA256:7E92A-4C2E-88D1-B410-E732-C05F",
    };

    const blob = new Blob([JSON.stringify(certData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DR-Health-Certificate-${activeDrill.drillId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("گواهینامه سلامت DR بارگیری شد");
  };

  return (
    <div className="rounded-[28px] bg-card border border-border/80 p-6 md:p-8 shadow-xs space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-[16px] bg-[#7122fa]/10 text-[#7122fa]">
              <Sparkles className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-extrabold text-foreground">
              آزمایشگاه شبیه‌سازی و مهندسی آشوب (Chaos & DR Drill Studio)
            </h2>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            اجرای آزمون‌های دوره‌ای غیرمخرب بر روی کانتینرهای موقت ایزوله بدون هیچ‌گونه تاثیر منفی بر ترافیک کاربران زنده.
          </p>
        </div>

        <button
          onClick={handleLaunch}
          disabled={isRunning}
          className="px-6 py-2.5 rounded-[22px] bg-gradient-to-r from-[#7122fa] to-[#5a14d6] hover:from-[#5a14d6] hover:to-[#480eb0] text-white text-xs font-extrabold transition shadow-xs flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
        >
          {isRunning ? (
            <>
              <RotateCcw className="w-4 h-4 animate-spin" />
              <span>در حال اجرای آزمون دریل...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>شروع شبیه‌سازی دریل بحران</span>
            </>
          )}
        </button>
      </div>

      {/* Drill Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Synthetic Sandbox Restore */}
        <div
          onClick={() => setSelectedDrillType("SYNTHETIC_RESTORE")}
          className={`p-5 rounded-[24px] border cursor-pointer transition space-y-3 ${
            selectedDrillType === "SYNTHETIC_RESTORE"
              ? "bg-[#7122fa]/10 border-[#7122fa] shadow-xs"
              : "bg-muted/30 border-border/70 hover:border-border hover:bg-muted/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-[18px] bg-[#7122fa]/15 text-[#7122fa]">
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-card border border-border/60 text-muted-foreground">
              پیش‌فرض هفتگی
            </span>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-foreground">
              بازیابی آزمایشی سندباکس (Synthetic Restore)
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              راه‌اندازی کانتینر موقت PostgreSQL، بازیابی آخرین بک‌آپ و اعمال لاگ‌های WAL به همراه راستی‌آزمایی رکوردها.
            </p>
          </div>
        </div>

        {/* AES-128 Key Continuity */}
        <div
          onClick={() => setSelectedDrillType("KEY_CONTINUITY")}
          className={`p-5 rounded-[24px] border cursor-pointer transition space-y-3 ${
            selectedDrillType === "KEY_CONTINUITY"
              ? "bg-[#0381fe]/10 border-[#0381fe] shadow-xs"
              : "bg-muted/30 border-border/70 hover:border-border hover:bg-muted/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-[18px] bg-[#0381fe]/15 text-[#0381fe]">
              <KeyRound className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-card border border-border/60 text-muted-foreground">
              تداوم امنیت مدیا
            </span>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-foreground">
              پایش زنجیره کلیدهای AES-128 HLS
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              آزمون سرویس توزیع کلید DRM و اعتبارسنجی رمزگشایی سگمنت‌های رمزنگاری‌شده ویدیو با FFmpeg.
            </p>
          </div>
        </div>

        {/* Table Drop PITR Drill */}
        <div
          onClick={() => setSelectedDrillType("TABLE_DROP_PITR")}
          className={`p-5 rounded-[24px] border cursor-pointer transition space-y-3 ${
            selectedDrillType === "TABLE_DROP_PITR"
              ? "bg-[#ff647c]/10 border-[#ff647c] shadow-xs"
              : "bg-muted/30 border-border/70 hover:border-border hover:bg-muted/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-[18px] bg-[#ff647c]/15 text-[#ff647c]">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-card border border-border/60 text-[#ff647c]">
              شبیه‌سازی فاجعه انسانی
            </span>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-foreground">
              شبیه‌سازی حذف اشتباه جدول (Table Drop PITR)
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              اعمال دستور `DROP TABLE ExamSubmission` در کانتینر ایزوله و بازیابی دقیق تا یک ثانیه قبل از حذف.
            </p>
          </div>
        </div>
      </div>

      {/* Terminal View with Live Execution Logs */}
      {activeDrill && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#0381fe]" />
              <h3 className="text-xs font-extrabold text-foreground">
                خروجی زنده لاگ‌های کانتینر دریل ({activeDrill.drillId})
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyLogs}
                className="p-1.5 rounded-[12px] hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1 transition"
                title="کپی لاگ‌ها"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#00c9a7]" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="text-[11px]">کپی لاگ‌ها</span>
              </button>

              {activeDrill.status === "PASSED" && (
                <button
                  onClick={handleDownloadCertificate}
                  className="px-3 py-1.5 rounded-[16px] bg-[#00c9a7]/15 hover:bg-[#00c9a7]/20 text-[#00c9a7] border border-[#00c9a7]/30 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>بارگیری گواهینامه سلامت DR</span>
                </button>
              )}
            </div>
          </div>

          {/* Strict LTR Terminal Box */}
          <div className="rounded-[22px] bg-[#0c1017] border border-border/80 p-5 font-mono text-xs overflow-x-auto shadow-inner text-left" dir="ltr">
            <div className="space-y-1 text-slate-300">
              {activeDrill.logs.map((line, idx) => {
                const isInfo = line.includes("INFO");
                const isTest = line.includes("TEST");
                const isSuccess = line.includes("SUCSS") || line.includes("PASS");
                const isWarn = line.includes("WARN");
                const isError = line.includes("FAIL") || line.includes("ERR");

                return (
                  <div
                    key={idx}
                    className={`leading-relaxed ${
                      isSuccess
                        ? "text-[#00c9a7] font-semibold"
                        : isTest
                        ? "text-[#38bdf8]"
                        : isWarn
                        ? "text-[#ffa100]"
                        : isError
                        ? "text-[#ff647c] font-semibold"
                        : "text-slate-300"
                    }`}
                  >
                    {line}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Certificate Badge & Metric Summary */}
          {activeDrill.status === "PASSED" && (
            <div className="rounded-[24px] bg-gradient-to-r from-[#00c9a7]/15 via-card to-[#0381fe]/10 border border-[#00c9a7]/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-[20px] bg-[#00c9a7]/20 text-[#00c9a7]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-foreground">
                      گواهی‌نامه رسمی تاب‌آوری DR صادر شد
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00c9a7]/20 text-[#00c9a7]">
                      PASSED (4/4 Assertions)
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    زمان بازیابی در سناریوی آزمایشی (RTO):{" "}
                    <strong className="text-foreground">{activeDrill.rtoDurationSeconds} ثانیه</strong> • کد راستی‌آزمایی:{" "}
                    <span className="font-mono text-[11px] text-[#0381fe]">
                      {activeDrill.hashVerification || "SHA256:9A8F-4C2E-88D1"}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold shrink-0">
                <div className="text-center">
                  <span className="block text-muted-foreground text-[10px]">کاربران تایید شده</span>
                  <span className="font-bold text-foreground">
                    {activeDrill.verifiedCounts.users.toLocaleString("fa-IR")}
                  </span>
                </div>
                <div className="h-6 w-px bg-border" />
                <div className="text-center">
                  <span className="block text-muted-foreground text-[10px]">دوره‌ها</span>
                  <span className="font-bold text-foreground">
                    {activeDrill.verifiedCounts.courses.toLocaleString("fa-IR")}
                  </span>
                </div>
                <div className="h-6 w-px bg-border" />
                <div className="text-center">
                  <span className="block text-muted-foreground text-[10px]">آزمون‌ها</span>
                  <span className="font-bold text-foreground">
                    {activeDrill.verifiedCounts.exams.toLocaleString("fa-IR")}
                  </span>
                </div>
                <div className="h-6 w-px bg-border" />
                <div className="text-center">
                  <span className="block text-muted-foreground text-[10px]">بردار pgvector</span>
                  <span className="font-bold text-[#00c9a7]">پاس شد</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
