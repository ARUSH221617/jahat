"use client";

import React, { useState, useMemo } from "react";
import {
  Clock,
  History,
  GraduationCap,
  Video,
  FileCode2,
  Calendar,
  AlertTriangle,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";

interface TimeTravelSliderProps {
  onInitiateRestore: (targetTimestamp: string, lsn: string) => void;
}

interface AcademicMarker {
  id: string;
  titleFa: string;
  type: "EXAM" | "VIDEO_ENCODE" | "MIGRATION";
  offsetHours: number; // hours ago
  lsn: string;
}

const ACADEMIC_MARKERS: AcademicMarker[] = [
  {
    id: "m1",
    titleFa: "پایان آزمون جامع زیست‌شناسی (۴,۲۰۰ کارنامه ثبت شد)",
    type: "EXAM",
    offsetHours: 4,
    lsn: "0/195F9E00",
  },
  {
    id: "m2",
    titleFa: "تکمیل انکود HLS ویدیوهای فصل ۳ ریاضی فیزیک (۲۴ درس)",
    type: "VIDEO_ENCODE",
    offsetHours: 18,
    lsn: "0/19225F80",
  },
  {
    id: "m3",
    titleFa: "آزمون مرحله‌ای شیمی کنکور (آغاز ارسال پاسخ‌برگ‌ها)",
    type: "EXAM",
    offsetHours: 42,
    lsn: "0/18E3AC10",
  },
  {
    id: "m4",
    titleFa: "اعمال مایگریشن پایگاه داده Prisma: Schema v2.4 (شاخص pgvector HNSW)",
    type: "MIGRATION",
    offsetHours: 96,
    lsn: "0/18A3BC40",
  },
  {
    id: "m5",
    titleFa: "ثبت‌نام گروهی المپیاد کامپیوتر (تراکنش‌های بالا)",
    type: "EXAM",
    offsetHours: 180,
    lsn: "0/17F01A90",
  },
];

export function TimeTravelSlider({ onInitiateRestore }: TimeTravelSliderProps) {
  // Slider range: 0 to 336 hours (14 days * 24 hours), in seconds (336 * 3600)
  const maxSeconds = 14 * 24 * 3600; // 14 days
  const [offsetSeconds, setOffsetSeconds] = useState(3600 * 2); // default 2 hours ago

  const targetDate = useMemo(() => {
    return new Date(Date.now() - offsetSeconds * 1000);
  }, [offsetSeconds]);

  // Derived LSN
  const targetLsn = useMemo(() => {
    // Generate approximate plausible LSN for display
    const hex = Math.floor(0x195f9e00 - offsetSeconds * 12).toString(16).toUpperCase();
    return `0/${hex.padStart(8, "0")}`;
  }, [offsetSeconds]);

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

  return (
    <div className="rounded-[28px] bg-card border border-border/80 p-6 md:p-8 shadow-xs space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-[16px] bg-[#0381fe]/10 text-[#0381fe]">
              <History className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-extrabold text-foreground">
              تایم‌لاین بازگشت در زمان (PITR Continuous Time-Travel)
            </h2>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            امکان بازگردانی دقیق پایگاه داده تا هر ثانیه‌ای در ۱۴ روز گذشته بر پایه لاگ‌های پیوسته تراکنش (WAL).
          </p>
        </div>

        <button
          onClick={() => onInitiateRestore(targetDate.toISOString(), targetLsn)}
          className="px-6 py-2.5 rounded-[22px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-extrabold transition shadow-xs flex items-center justify-center gap-2 shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>بازیابی پایگاه داده تا این نقطه</span>
        </button>
      </div>

      {/* Target Timestamp Display Card */}
      <div className="rounded-[24px] bg-gradient-to-r from-muted/60 via-card to-muted/60 border border-border/70 p-5 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center md:text-right">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
            نقطه زمانی انتخاب شده برای بازیابی
          </span>
          <div className="text-xl md:text-2xl font-extrabold text-foreground">
            {targetDateFa}
          </div>
          <div className="text-xs font-mono text-muted-foreground ltr:text-left flex items-center gap-3">
            <span>ISO: {targetDateIso}</span>
            <span>•</span>
            <span className="text-[#0381fe]">Target LSN: {targetLsn}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setOffsetSeconds(0)}
            className={`px-3 py-1.5 rounded-[16px] text-xs font-bold transition border ${
              offsetSeconds === 0
                ? "bg-[#00c9a7] text-white border-transparent"
                : "bg-card border-border/70 text-muted-foreground hover:text-foreground"
            }`}
          >
            تا آخرین لحظه (Live)
          </button>
          <button
            onClick={() => setOffsetSeconds(3600)}
            className="px-3 py-1.5 rounded-[16px] bg-card border border-border/70 text-xs font-bold text-foreground hover:bg-muted transition"
          >
            ۱ ساعت قبل
          </button>
          <button
            onClick={() => setOffsetSeconds(3600 * 24)}
            className="px-3 py-1.5 rounded-[16px] bg-card border border-border/70 text-xs font-bold text-foreground hover:bg-muted transition"
          >
            ۲۴ ساعت قبل
          </button>
        </div>
      </div>

      {/* Interactive Timeline Scrubber Slider */}
      <div className="space-y-3 pt-2">
        <div className="relative">
          <input
            type="range"
            min={0}
            max={maxSeconds}
            step={60}
            value={maxSeconds - offsetSeconds}
            onChange={(e) => setOffsetSeconds(maxSeconds - parseInt(e.target.value))}
            className="w-full h-3 bg-muted rounded-lg appearance-none cursor-pointer accent-[#0381fe]"
          />
        </div>

        <div className="flex justify-between text-[11px] text-muted-foreground font-semibold">
          <span>۱۴ روز قبل (آغاز بازه نگهداری WAL)</span>
          <span>۷ روز قبل</span>
          <span>اکنون (Live Head)</span>
        </div>
      </div>

      {/* Academic Event Markers */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-foreground flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#7122fa]" />
            <span>نقاط عطف تحصیلی و آزمون‌های شاخص (کلیک جهت جهش به زمان رویداد)</span>
          </span>
          <span className="text-[11px] text-muted-foreground">جهش سریع به ثانیه قبل از رخداد</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ACADEMIC_MARKERS.map((marker) => {
            const isSelected = Math.abs(offsetSeconds - marker.offsetHours * 3600) < 1800;
            return (
              <div
                key={marker.id}
                onClick={() => setOffsetSeconds(marker.offsetHours * 3600)}
                className={`p-3.5 rounded-[20px] border cursor-pointer transition space-y-1.5 select-none ${
                  isSelected
                    ? "bg-[#0381fe]/10 border-[#0381fe] shadow-xs"
                    : "bg-card border-border/70 hover:border-border hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {marker.type === "EXAM" && (
                      <span className="p-1 rounded-[10px] bg-[#7122fa]/10 text-[#7122fa]">
                        <GraduationCap className="w-3.5 h-3.5" />
                      </span>
                    )}
                    {marker.type === "VIDEO_ENCODE" && (
                      <span className="p-1 rounded-[10px] bg-[#00c9a7]/10 text-[#00c9a7]">
                        <Video className="w-3.5 h-3.5" />
                      </span>
                    )}
                    {marker.type === "MIGRATION" && (
                      <span className="p-1 rounded-[10px] bg-[#ffa100]/10 text-[#ffa100]">
                        <FileCode2 className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <span className="text-xs font-bold text-foreground truncate max-w-[180px]">
                      {marker.titleFa}
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {marker.offsetHours}h قبل
                  </span>
                </div>
                <div className="text-[10px] font-mono text-muted-foreground flex items-center justify-between">
                  <span>LSN: {marker.lsn}</span>
                  <span className="text-[#0381fe] font-bold">جهش به این زمان &larr;</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
