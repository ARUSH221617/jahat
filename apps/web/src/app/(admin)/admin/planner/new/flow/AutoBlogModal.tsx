"use client";

import React, { useState } from "react";
import {
  CalendarDays,
  Clock3,
  Globe,
  Loader2,
  Play,
  Rocket,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FlowPostNode, ScheduleFlowOptions } from "./types";
import { insertFlowToAutoBlogAction } from "./actions";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/admin/switch";

interface InsertToAutoBlogModalProps {
  isOpen: boolean;
  onClose: () => void;
  nodes: FlowPostNode[];
  onSuccess?: () => void;
}

export function AutoBlogModal({
  isOpen,
  onClose,
  nodes,
  onSuccess,
}: InsertToAutoBlogModalProps) {
  const router = useRouter();
  const [startDate, setStartDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("09:00");
  const [intervalDays, setIntervalDays] = useState(2);
  const [startImmediately, setStartImmediately] = useState(true);
  const [enableSearch, setEnableSearch] = useState(true);
  const [humanTouchReview, setHumanTouchReview] = useState(true);
  const [customDirectives, setCustomDirectives] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nodes.length === 0) {
      toast.error("هیچ مقاله‌ای در جریان وجود ندارد.");
      return;
    }

    setIsSubmitting(true);
    try {
      const options: ScheduleFlowOptions = {
        startDate: startDate ? new Date().toISOString() : new Date().toISOString(),
        scheduleTime,
        intervalDays,
        startImmediately,
        enableSearch,
        humanTouchReview,
        customDirectives,
      };

      const result = await insertFlowToAutoBlogAction({
        flowNodes: nodes,
        options,
      });

      if (result.success) {
        toast.success(result.message);
        if (onSuccess) onSuccess();
        onClose();

        if (result.firstRunId) {
          router.push(`/admin/ai/runs/${result.firstRunId}`);
        } else {
          router.push("/admin/planner");
        }
        router.refresh();
      } else {
        toast.error(result.message || "خطا در ثبت جریان در تقویم محتوایی");
      }
    } catch (err: any) {
      toast.error(err?.message || "خطای غیرمنتظره‌ای رخ داد");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in-50">
      <div
        className="w-full max-w-xl rounded-[28px] bg-card border border-border/80 shadow-2xl p-6 sm:p-8 space-y-6 text-right font-sans max-h-[90vh] overflow-y-auto"
        dir="rtl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-[18px] bg-gradient-to-tr from-[#7122fa] to-[#0381fe] text-white shadow-md">
              <Rocket className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                ارسال زنجیره محتوا به سیستم تولید خودکار وبلاگ
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                تبدیل {nodes.length} مقاله متصل به برنامه‌های زمان‌بندی‌شده تقویم
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Immediate vs Calendar Start */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStartImmediately(true)}
              className={`flex items-center gap-3 p-3.5 rounded-[18px] border text-right transition ${
                startImmediately
                  ? "border-[#7122fa] bg-[#7122fa]/10 ring-1 ring-[#7122fa]/30"
                  : "border-border/70 bg-card hover:bg-muted/40"
              }`}
            >
              <div className={`p-2 rounded-[12px] ${startImmediately ? "bg-[#7122fa]/20 text-[#7122fa]" : "bg-muted text-muted-foreground"}`}>
                <Play className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-foreground block">شروع و نگارش آنی</span>
                <span className="text-[10px] text-muted-foreground">مقاله اول فوراً وارد تولید می‌شود</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStartImmediately(false)}
              className={`flex items-center gap-3 p-3.5 rounded-[18px] border text-right transition ${
                !startImmediately
                  ? "border-[#7122fa] bg-[#7122fa]/10 ring-1 ring-[#7122fa]/30"
                  : "border-border/70 bg-card hover:bg-muted/40"
              }`}
            >
              <div className={`p-2 rounded-[12px] ${!startImmediately ? "bg-[#7122fa]/20 text-[#7122fa]" : "bg-muted text-muted-foreground"}`}>
                <CalendarDays className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-foreground block">ثبت تقویمی در صف</span>
                <span className="text-[10px] text-muted-foreground">طبق فاصله زمانی منتشر می‌شوند</span>
              </div>
            </button>
          </div>

          {/* Time and Interval */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">فاصله بین هر انتشار (روز)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={intervalDays}
                onChange={(e) => setIntervalDays(parseInt(e.target.value, 10) || 1)}
                className="w-full p-3 rounded-[16px] bg-muted/30 border border-border/70 text-xs font-mono outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">ساعت انتشار روزانه</label>
              <input
                type="time"
                dir="ltr"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="w-full p-3 rounded-[16px] bg-muted/30 border border-border/70 text-xs font-mono outline-none"
              />
            </div>
          </div>

          {/* Human-Touch Review Switch */}
          <div className="rounded-[20px] border border-border/70 bg-muted/15 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-[14px] bg-[#ffb703]/15 text-[#ffb703]">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-foreground block">گیت نظارت گام‌به‌گام انسانی (Human-Touch)</span>
                <span className="text-[11px] text-muted-foreground">امکان تایید یا ویرایش سرفصل‌ها و متن قبل از انتشار نهایی</span>
              </div>
            </div>
            <Switch checked={humanTouchReview} onCheckedChange={setHumanTouchReview} />
          </div>

          {/* Live Web Search Switch */}
          <div className="rounded-[20px] border border-border/70 bg-muted/15 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-[14px] bg-[#00c9a7]/15 text-[#00c9a7]">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-foreground block">کاوش زنده وب (Live Web Search)</span>
                <span className="text-[11px] text-muted-foreground">استخراج شواهد و حقایق به‌روز از موتورهای جستجو</span>
              </div>
            </div>
            <Switch checked={enableSearch} onCheckedChange={setEnableSearch} />
          </div>

          {/* Custom Directives */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">دستورات ویژه تحریریه به ایجنت نگارش (اختیاری)</label>
            <textarea
              rows={2}
              placeholder="مثال: تمام مقالات شامل نمونه کدهای کاربردی TSX باشند و لحن انگیزشی حفظ شود..."
              value={customDirectives}
              onChange={(e) => setCustomDirectives(e.target.value)}
              className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-border/50">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-[18px] bg-muted text-xs font-bold text-foreground hover:bg-muted/80 transition"
            >
              انصراف
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-[18px] bg-gradient-to-r from-[#7122fa] to-[#0381fe] text-white text-xs font-bold shadow-md hover:opacity-95 transition flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              <span>تأیید و ارسال جریان به پایپ‌لاین تولید خودکار</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
