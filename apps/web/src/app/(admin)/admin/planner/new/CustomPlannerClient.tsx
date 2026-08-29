"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Sparkles,
  CalendarDays,
  Clock3,
  SlidersHorizontal,
  Layers,
  Compass,
  Wand2,
  Tag,
  Globe,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  Zap,
  TrendingUp,
  Cpu,
  Code2,
  Lightbulb,
} from "lucide-react";
import { toast } from "sonner";
import { Slider } from "@/components/ui/admin/slider";
import { Switch } from "@/components/ui/admin/switch";
import { customPlanAction } from "../actions";

const WEEKDAYS = [
  { id: 6, label: "شنبه" },
  { id: 0, label: "یکشنبه" },
  { id: 1, label: "دوشنبه" },
  { id: 2, label: "سه‌شنبه" },
  { id: 3, label: "چهارشنبه" },
  { id: 4, label: "پنجشنبه" },
  { id: 5, label: "جمعه" },
];

interface StrategyPreset {
  id: string;
  name: string;
  badge: string;
  icon: React.ElementType;
  color: string;
  topicFocus: string;
  seedKeywords: string;
  targetAudience: string;
  tone: string;
  customPrompt: string;
  frequencyMode: "daily" | "interval" | "weekdays" | "quotas";
  dayQuotas?: Record<number, number>;
  weeksCount?: number;
  enableSearch: boolean;
}

const STRATEGY_PRESETS: StrategyPreset[] = [
  {
    id: "nextjs-fullstack",
    name: "توسعه فول‌استک و Next.js 15",
    badge: "تخصصی برنامه‌نویسی",
    icon: Code2,
    color: "#0381fe",
    topicFocus: "توسعه وب مدرن، معماری فرانت‌اند و فول‌استک با Next.js 15، React 19، بهینه‌سازی Performance و سئوی فنی",
    seedKeywords: "Next.js 15, React 19, Server Actions, App Router, سئو فرانت اند, بهینه سازی وب",
    targetAudience: "برنامه‌نویسان وب، توسعه‌دهندگان فرانت‌اند و فول‌استک، طراحان نرم‌افزار",
    tone: "عمیق، کاربردی، همراه با نمونه کدهای شفاف و بدون اضافه‌گویی",
    customPrompt: "تمام مقالات باید شامل قطعه کدهای واقعی (TypeScript/TSX)، تحلیل معماری و بنچمارک، حل چالش‌های روزمره برنامه‌نویسان و نکات طلایی دیباگ باشند.",
    frequencyMode: "quotas",
    dayQuotas: { 6: 1, 0: 2, 1: 1, 2: 2, 3: 1, 4: 1, 5: 0 },
    weeksCount: 1,
    enableSearch: true,
  },
  {
    id: "ai-agents-llm",
    name: "هوش مصنوعی، LLM و اتوماسیون ایجنت‌ها",
    badge: "ترند روز AI",
    icon: Cpu,
    color: "#7122fa",
    topicFocus: "ایجنت‌های هوش مصنوعی، مدل‌های زبانی بزرگ (LLMs)، ادغام RAG، اتوماسیون فرآیندها و ابزارهای نوین AI",
    seedKeywords: "هوش مصنوعی, AI Agents, LLM, RAG, ابزارهای هوش مصنوعی, ساخت ایجنت, یادگیری ماشین",
    targetAudience: "متخصصان فناوری، مهندسان هوش مصنوعی، مدیران محصول، علاقمندان به نوآوری",
    tone: "تحلیلی، آینده‌نگر، الهام‌بخش و راهنمای عملی پیاده‌سازی",
    customPrompt: "تحلیل دقیق ساختار ایجنت‌ها، جریان‌های کاری خودکار، مقایسه مدل‌ها با نمودار و جدول مقایسه‌ای و راهنمای گام‌به‌گام اتصال به APIها درج شود.",
    frequencyMode: "quotas",
    dayQuotas: { 6: 2, 0: 2, 1: 2, 2: 2, 3: 2, 4: 1, 5: 1 },
    weeksCount: 1,
    enableSearch: true,
  },
  {
    id: "growth-seo",
    name: "رشد کسب‌وکار، سئو و استراتژی محتوا",
    badge: "دیجیتال مارکتینگ",
    icon: TrendingUp,
    color: "#00c9a7",
    topicFocus: "سئو پیشرفته ۲۰۲۶، استراتژی بازاریابی محتوایی، افزایش نرخ تبدیل (CRO)، قیف فروش و برندسازی دیجیتال",
    seedKeywords: "سئو 2026, استراتژی محتوا, بازاریابی دیجیتال, نرخ تبدیل, سئو تکنیکال, رشد استارتاپ",
    targetAudience: "مدیران کسب‌وکار، دیجیتال مارکترها، تولیدکنندگان محتوا و صاحبان سایت‌ها",
    tone: "نتیجه‌محور، انگیزشی، راهبردی همراه با چک‌لیست‌های اجرایی",
    customPrompt: "تمرکز روی چک‌لیست‌های سئو، تکنیک‌های نگارش با هدف قرار گرفتن در نتایج اول گوگل، استفاده از کلمات LSI و بخش جامع سوالات متداول (FAQ).",
    frequencyMode: "quotas",
    dayQuotas: { 6: 1, 0: 1, 1: 1, 2: 1, 3: 1, 4: 2, 5: 0 },
    weeksCount: 2,
    enableSearch: true,
  },
  {
    id: "beginner-bootcamp",
    name: "آموزش صفر تا صد مبتدی (بوت‌کمپ ورود به بازار)",
    badge: "آموزش پایه",
    icon: BookOpen,
    color: "#ff8c00",
    topicFocus: "نقشه راه ورود به دنیای برنامه‌نویسی، مهارت‌های نرم، مبانی کامپیوتر و قدم‌به‌قدم تا اولین پروژه کاری",
    seedKeywords: "شروع برنامه نویسی, نقشه راه فرانت اند, آموزش برنامه نویسی از صفر, ورود به بازار کار",
    targetAudience: "دانش‌پذیران، دانشجویان و علاقه‌مندان به شروع مسیر شغلی در حوزه فناوری",
    tone: "فوق‌العاده ساده، روان، انگیزشی، تشویق‌کننده و بدون اصطلاحات پیچیده و نامفهوم",
    customPrompt: "مفاهیم پیچیده با تمثیل‌های ساده روزمره توضیح داده شوند. حتماً نقشه راه مرحله‌به‌مرحله و منابع رایگان تمرین در انتهای مقاله معرفی شود.",
    frequencyMode: "quotas",
    dayQuotas: { 6: 1, 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 },
    weeksCount: 1,
    enableSearch: false,
  },
];

function parseJalaliDateTime(jalaliDateStr: string, timeStr: string): Date | null {
  try {
    const cleanDate = jalaliDateStr.replace(/[۰-۹]/g, (d) =>
      "۰۱۲۳۴۵۶۷۸۹".indexOf(d).toString()
    );
    const dateParts = cleanDate.split(/[\/\-]/).map((p) => parseInt(p.trim(), 10));
    if (dateParts.length !== 3 || dateParts.some(isNaN)) return null;

    const [jy, jm, jd] = dateParts;
    if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;

    const gDate = jalaliToGregorian(jy, jm, jd);

    const cleanTime = timeStr.replace(/[۰-۹]/g, (d) =>
      "۰۱۲۳۴۵۶۷۸۹".indexOf(d).toString()
    );
    const timeParts = cleanTime.split(":").map((p) => parseInt(p.trim(), 10));
    const hours = timeParts[0] || 9;
    const minutes = timeParts[1] || 0;

    return new Date(Date.UTC(gDate.gy, gDate.gm - 1, gDate.gd, hours, minutes, 0));
  } catch (e) {
    return null;
  }
}

function jalaliToGregorian(jy: number, jm: number, jd: number) {
  const g_days_in_month = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const j_days_in_month = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];

  let gy = jy + 621;
  let gm: number;
  let gd: number;

  let g_day_no =
    365 * gy +
    Math.floor((gy + 3) / 4) -
    Math.floor((gy + 99) / 100) +
    Math.floor((gy + 399) / 400) -
    80;

  let j_day_no = 0;
  for (let i = 0; i < jm - 1; ++i) j_day_no += j_days_in_month[i];
  j_day_no += jd;

  g_day_no += j_day_no;

  gy = 400 * Math.floor(g_day_no / 146097);
  g_day_no %= 146097;

  let leap = true;
  if (g_day_no >= 36525) {
    g_day_no--;
    gy += 100 * Math.floor(g_day_no / 36524);
    g_day_no %= 36524;

    if (g_day_no >= 365) g_day_no++;
    else leap = false;
  }

  gy += 4 * Math.floor(g_day_no / 1461);
  g_day_no %= 1461;

  if (g_day_no >= 366) {
    leap = false;
    g_day_no--;
    gy += Math.floor(g_day_no / 365);
    g_day_no %= 365;
  }

  let i = 0;
  while (g_day_no >= g_days_in_month[i] + (i === 1 && leap ? 1 : 0)) {
    g_day_no -= g_days_in_month[i] + (i === 1 && leap ? 1 : 0);
    i++;
  }
  gm = i + 1;
  gd = g_day_no + 1;

  return { gy, gm, gd };
}

export function CustomPlannerClient() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"presets" | "schedule" | "strategy" | "agent">("presets");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [customCount, setCustomCount] = useState<number>(7);
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customScheduleTime, setCustomScheduleTime] = useState<string>("09:00");
  const [frequencyMode, setFrequencyMode] = useState<"daily" | "interval" | "weekdays" | "quotas">("quotas");
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([6, 0, 1, 2, 3, 4, 5]);
  const [intervalDays, setIntervalDays] = useState<number>(2);
  const [dayQuotas, setDayQuotas] = useState<Record<number, number>>({
    6: 1,
    0: 1,
    1: 1,
    2: 1,
    3: 1,
    4: 1,
    5: 1,
  });
  const [weeksCount, setWeeksCount] = useState<number>(1);
  const [timeSpreadMinutes, setTimeSpreadMinutes] = useState<number>(30);
  const [topicFocus, setTopicFocus] = useState<string>("");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [enableSearch, setEnableSearch] = useState<boolean>(true);
  const [targetAudience, setTargetAudience] = useState<string>("");
  const [tone, setTone] = useState<string>("");
  const [seedKeywords, setSeedKeywords] = useState<string>("");

  const totalQuotasPerWeek = Object.values(dayQuotas).reduce((a, b) => a + Number(b || 0), 0);
  const totalPlannedPosts =
    frequencyMode === "quotas"
      ? totalQuotasPerWeek * weeksCount
      : customCount;

  const applyPreset = (preset: StrategyPreset) => {
    setTopicFocus(preset.topicFocus);
    setSeedKeywords(preset.seedKeywords);
    setTargetAudience(preset.targetAudience);
    setTone(preset.tone);
    setCustomPrompt(preset.customPrompt);
    setFrequencyMode(preset.frequencyMode);
    if (preset.dayQuotas) setDayQuotas(preset.dayQuotas);
    if (preset.weeksCount) setWeeksCount(preset.weeksCount);
    setEnableSearch(preset.enableSearch);
    toast.success(`الگوی «${preset.name}» اعمال شد.`);
    setActiveTab("schedule");
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      let isoStartDate: string | undefined;
      if (customStartDate) {
        const parsed = parseJalaliDateTime(customStartDate, customScheduleTime || "09:00");
        if (parsed) {
          isoStartDate = parsed.toISOString();
        }
      }

      const isQuotasMode = frequencyMode === "quotas" && totalQuotasPerWeek > 0;

      const payload = {
        count: isQuotasMode ? totalPlannedPosts : customCount,
        startDate: isoStartDate,
        scheduleTime: customScheduleTime,
        scheduleDays: frequencyMode === "weekdays" ? selectedWeekdays : undefined,
        intervalDays: frequencyMode === "interval" ? intervalDays : 1,
        dayQuotas: isQuotasMode
          ? Object.fromEntries(Object.entries(dayQuotas).map(([k, v]) => [k, Number(v) || 0]))
          : undefined,
        weeksCount: isQuotasMode ? weeksCount : 1,
        timeSpreadMinutes: isQuotasMode ? timeSpreadMinutes : 30,
        topicFocus: topicFocus.trim() || undefined,
        customPrompt: customPrompt.trim() || undefined,
        enableSearch,
        targetAudience: targetAudience.trim() || undefined,
        tone: tone.trim() || undefined,
        seedKeywords: seedKeywords
          ? seedKeywords.split(/[,،]+/).map((s) => s.trim()).filter(Boolean)
          : undefined,
      };

      const result = await customPlanAction(payload);
      if (result.success) {
        toast.success(result.message);
        router.push("/admin/planner");
        router.refresh();
      } else {
        toast.error(result.message || "خطا در ثبت برنامه");
      }
    } catch (error: any) {
      toast.error(error?.message || "خطایی رخ داد");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-8 max-w-5xl mx-auto font-sans text-right" dir="rtl">
      {/* Breadcrumb Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <Link href="/admin/planner" className="hover:text-[#0381fe] transition flex items-center gap-1">
            <span>تقویم محتوایی</span>
          </Link>
          <span>/</span>
          <span className="text-foreground">برنامه‌ریزی محتوا</span>
        </div>

        <Link href="/admin/planner">
          <button
            type="button"
            className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به تقویم</span>
          </button>
        </Link>
      </div>

      {/* Hero / Main Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              Editorial Studio • Samsung One UI
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
                <Sparkles className="w-7 h-7" />
              </div>
              برنامه‌ریزی محتوا
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              انتخاب از الگوهای حرفه‌ای آماده یا شخصی‌سازی کامل سهمیه روزانه، پرامپت ایجنت تحقیق و قابلیت‌های سئوی زنده وب.
            </p>
          </div>

          <div className="flex flex-col sm:items-end justify-center shrink-0">
            <span className="font-mono text-sm font-bold px-4 py-1.5 bg-[#0381fe] text-white rounded-full shadow-xs">
              {totalPlannedPosts.toLocaleString("fa-IR")} مقاله انتخابی
            </span>
            <span className="text-xs text-muted-foreground mt-1.5 font-mono">
              شروع از: {customStartDate || "فردا"}
            </span>
          </div>
        </div>

        {/* 4-Step / Tab Navigator */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-[22px] bg-muted/40 border border-border/50">
          <button
            type="button"
            onClick={() => setActiveTab("presets")}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-[18px] text-xs font-bold transition-all ${
              activeTab === "presets"
                ? "bg-card text-[#ff8c00] shadow-xs ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground hover:bg-card/40"
            }`}
          >
            <Lightbulb className="h-4 w-4" />
            <span className="truncate">الگوهای آماده</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-[18px] text-xs font-bold transition-all ${
              activeTab === "schedule"
                ? "bg-card text-[#0381fe] shadow-xs ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground hover:bg-card/40"
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            <span className="truncate">زمان‌بندی و سهمیه</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("strategy")}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-[18px] text-xs font-bold transition-all ${
              activeTab === "strategy"
                ? "bg-card text-[#7122fa] shadow-xs ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground hover:bg-card/40"
            }`}
          >
            <Compass className="h-4 w-4" />
            <span className="truncate">استراتژی و پرامپت</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("agent")}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-[18px] text-xs font-bold transition-all ${
              activeTab === "agent"
                ? "bg-card text-[#00c9a7] shadow-xs ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground hover:bg-card/40"
            }`}
          >
            <Globe className="h-4 w-4" />
            <span className="truncate">ابزارها و سئو</span>
          </button>
        </div>
      </section>

      {/* Main Form Body */}
      <div className="space-y-6">
        {/* TAB 0: PRESETS (ADMIN TEMPLATES) */}
        {activeTab === "presets" && (
          <div className="space-y-4 animate-in fade-in-50 duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">
                الگوهای استراتژیک آماده (تنظیم با ۱ کلیک):
              </span>
              <span className="text-[11px] text-muted-foreground">
                یکی از الگوها را انتخاب کنید یا مستقیماً به تب زمان‌بندی بروید.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {STRATEGY_PRESETS.map((preset) => {
                const Icon = preset.icon;
                return (
                  <div
                    key={preset.id}
                    className="rounded-[28px] border border-border/80 bg-card hover:border-[#0381fe]/50 hover:shadow-sm p-6 flex flex-col justify-between gap-5 transition-all text-right group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="p-3 rounded-[18px]"
                            style={{ backgroundColor: `${preset.color}15`, color: preset.color }}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-foreground group-hover:text-[#0381fe] transition">
                              {preset.name}
                            </h3>
                            <span className="text-[11px] font-medium text-muted-foreground">
                              {preset.badge}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {preset.topicFocus}
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {preset.seedKeywords.split(",").slice(0, 3).map((kw, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground border border-border/40"
                          >
                            {kw.trim()}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="w-full py-2.5 px-4 rounded-[18px] bg-muted/40 hover:bg-[#0381fe] hover:text-white border border-border/70 text-foreground text-xs font-bold transition flex items-center justify-center gap-2 group/btn"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>انتخاب این الگو و ادامه</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: SCHEDULING & DAY QUOTAS */}
        {activeTab === "schedule" && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            {/* Mode Selector Cards */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-foreground block">
                انتخاب الگوی انتشار و سهمیه‌بندی:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { id: "daily", label: "روزانه متوالی", desc: "تعداد ثابت در روزهای متوالی", icon: CalendarDays },
                  { id: "interval", label: "فاصله‌دار", desc: "یک روز در میان یا هر X روز", icon: Clock3 },
                  { id: "weekdays", label: "روزهای انتخابی", desc: "توزیع مساوی در روزهای هفته", icon: SlidersHorizontal },
                  { id: "quotas", label: "سهمیه اختصاصی هر روز", desc: "تعداد مستقل برای هر روز", icon: Layers, highlight: true },
                ].map((mode) => {
                  const Icon = mode.icon;
                  const isSelected = frequencyMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setFrequencyMode(mode.id as any)}
                      className={`flex flex-col items-start p-4 rounded-[22px] border text-right transition-all ${
                        isSelected
                          ? "border-[#0381fe] bg-[#0381fe]/10 ring-1 ring-[#0381fe]/30 shadow-xs"
                          : "border-border/70 bg-card hover:bg-muted/40 hover:border-border"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className={`p-2 rounded-[12px] ${isSelected ? "bg-[#0381fe]/20 text-[#0381fe]" : "bg-muted text-muted-foreground"}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-bold text-foreground">{mode.label}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground leading-relaxed">{mode.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Standard Slider (when not in quotas mode) */}
            {frequencyMode !== "quotas" && (
              <div className="rounded-[28px] border border-border/70 bg-card p-6 sm:p-8 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">تعداد کل مقالات:</span>
                  <span className="font-mono text-sm font-bold px-3 py-1 bg-[#0381fe]/10 text-[#0381fe] border border-[#0381fe]/20 rounded-full">
                    {customCount.toLocaleString("fa-IR")} پست
                  </span>
                </div>

                <div className="pt-2 px-1">
                  <Slider
                    value={[customCount]}
                    min={1}
                    max={50}
                    step={1}
                    onValueChange={(vals) => setCustomCount(vals[0])}
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-xs text-muted-foreground ml-1">پیش‌فرض‌ها:</span>
                  {[
                    { count: 3, label: "۳ روز" },
                    { count: 7, label: "۷ روز (۱ هفته)" },
                    { count: 14, label: "۱۴ روز (۲ هفته)" },
                    { count: 21, label: "۲۱ روز (۳ هفته)" },
                    { count: 30, label: "۳۰ روز (۱ ماه)" },
                  ].map((item) => (
                    <button
                      key={item.count}
                      type="button"
                      className={`px-3.5 py-1.5 rounded-[16px] text-xs font-bold transition border ${
                        customCount === item.count
                          ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                          : "bg-muted/30 hover:bg-muted text-muted-foreground border-border/60"
                      }`}
                      onClick={() => setCustomCount(item.count)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Weekday Quotas Matrix */}
            {frequencyMode === "quotas" && (
              <div className="rounded-[28px] border border-border/70 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                {/* Quick Strategy Presets */}
                <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-border/40">
                  <span className="text-xs font-bold flex items-center gap-2 text-foreground">
                    <Layers className="h-4 w-4 text-[#0381fe]" />
                    سهمیه‌بندی اختصاصی روزهای هفته:
                  </span>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-muted-foreground">سناریوهای آماده:</span>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-[14px] border border-[#0381fe]/30 bg-[#0381fe]/5 text-[#0381fe] hover:bg-[#0381fe]/10 text-[11px] font-bold transition"
                      onClick={() =>
                        setDayQuotas({ 6: 0, 0: 20, 1: 1, 2: 0, 3: 0, 4: 0, 5: 40 })
                      }
                    >
                      ۲۰ یکشنبه، ۱ دوشنبه، ۴۰ جمعه
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-[14px] border border-border/70 bg-card hover:bg-muted text-foreground text-[11px] font-bold transition"
                      onClick={() =>
                        setDayQuotas({ 6: 1, 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 })
                      }
                    >
                      متوازن (۱ در هر روز)
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-[14px] border border-border/70 bg-card hover:bg-muted text-foreground text-[11px] font-bold transition"
                      onClick={() =>
                        setDayQuotas({ 6: 0, 0: 5, 1: 0, 2: 0, 3: 0, 4: 10, 5: 30 })
                      }
                    >
                      آخر هفته پرمحتوا
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-[14px] text-muted-foreground hover:text-[#ff647c] hover:bg-[#ff647c]/10 text-[11px] font-bold transition flex items-center gap-1"
                      onClick={() =>
                        setDayQuotas({ 6: 0, 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })
                      }
                    >
                      <RotateCcw className="h-3 w-3" />
                      صفر کردن
                    </button>
                  </div>
                </div>

                {/* 7 Days Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {WEEKDAYS.map((day) => {
                    const count = dayQuotas[day.id] || 0;
                    const hasCount = count > 0;
                    return (
                      <div
                        key={day.id}
                        className={`rounded-[22px] border p-4 transition-all ${
                          hasCount
                            ? "border-[#0381fe]/50 bg-[#0381fe]/5 shadow-xs ring-1 ring-[#0381fe]/20"
                            : "border-border/60 bg-muted/20 opacity-80"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-bold text-foreground">{day.label}</span>
                          <span
                            className={`font-mono text-xs px-2.5 py-0.5 rounded-full font-bold ${
                              hasCount ? "bg-[#0381fe] text-white" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {count.toLocaleString("fa-IR")} پست
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="h-8 w-8 rounded-[12px] bg-card border border-border/70 hover:bg-muted font-bold text-sm transition flex items-center justify-center"
                            onClick={() =>
                              setDayQuotas((prev) => ({
                                ...prev,
                                [day.id]: Math.max(0, (prev[day.id] || 0) - 1),
                              }))
                            }
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={count}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              setDayQuotas((prev) => ({ ...prev, [day.id]: val }));
                            }}
                            className="h-8 w-full text-center font-mono font-bold text-xs rounded-[14px] bg-muted/30 border border-border/70 outline-none focus:border-[#0381fe]"
                          />
                          <button
                            type="button"
                            className="h-8 w-8 rounded-[12px] bg-card border border-border/70 hover:bg-muted font-bold text-sm transition flex items-center justify-center"
                            onClick={() =>
                              setDayQuotas((prev) => ({
                                ...prev,
                                [day.id]: Math.min(100, (prev[day.id] || 0) + 1),
                              }))
                            }
                          >
                            +
                          </button>
                        </div>

                        {/* Preset Buttons */}
                        <div className="flex items-center gap-1 mt-3">
                          {[0, 1, 5, 10, 20, 40].map((presetVal) => (
                            <button
                              key={presetVal}
                              type="button"
                              onClick={() =>
                                setDayQuotas((prev) => ({ ...prev, [day.id]: presetVal }))
                              }
                              className={`text-[10px] rounded-[10px] px-1.5 py-0.5 border font-mono transition-colors flex-1 ${
                                count === presetVal
                                  ? "bg-[#0381fe] text-white border-[#0381fe] font-bold shadow-xs"
                                  : "bg-card text-muted-foreground hover:bg-muted border-border/40"
                              }`}
                            >
                              {presetVal}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Formula Banner */}
                <div className="rounded-[20px] border border-[#0381fe]/30 bg-[#0381fe]/5 p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#0381fe] shrink-0" />
                    <span>
                      <strong>فرمول محاسبه:</strong> {totalQuotasPerWeek} مقاله در هفته × {weeksCount} هفته ={" "}
                      <strong className="text-[#0381fe] font-mono text-sm">{totalPlannedPosts}</strong> مقاله کل
                    </span>
                  </div>
                </div>

                {/* Weeks multiplier and time spacing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2">
                    <span className="text-xs text-muted-foreground font-bold block">تکرار دوره (تعداد هفته‌ها):</span>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4].map((w) => (
                        <button
                          key={w}
                          type="button"
                          className={`h-9 text-xs flex-1 rounded-[16px] border font-bold transition ${
                            weeksCount === w
                              ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                              : "bg-card border-border/70 hover:bg-muted text-muted-foreground"
                          }`}
                          onClick={() => setWeeksCount(w)}
                        >
                          {w.toLocaleString("fa-IR")} هفته
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-muted-foreground font-bold block">فاصله انتشار مقالات در یک روز:</span>
                    <div className="flex items-center gap-2">
                      {[
                        { min: 15, label: "۱۵ د" },
                        { min: 30, label: "۳۰ د" },
                        { min: 45, label: "۴۵ د" },
                        { min: 60, label: "۱ س" },
                      ].map((item) => (
                        <button
                          key={item.min}
                          type="button"
                          className={`h-9 text-xs flex-1 rounded-[16px] border font-bold transition ${
                            timeSpreadMinutes === item.min
                              ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                              : "bg-card border-border/70 hover:bg-muted text-muted-foreground"
                          }`}
                          onClick={() => setTimeSpreadMinutes(item.min)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Interval / Weekdays options */}
            {frequencyMode === "interval" && (
              <div className="rounded-[22px] border border-border/70 bg-card p-5 flex items-center gap-3 shadow-xs">
                <span className="text-xs text-muted-foreground font-bold">انتشار هر</span>
                <input
                  type="number"
                  min={1}
                  max={14}
                  className="w-20 h-9 text-center font-bold font-mono rounded-[14px] bg-muted/30 border border-border/70 outline-none"
                  value={intervalDays}
                  onChange={(e) => setIntervalDays(Number(e.target.value) || 1)}
                />
                <span className="text-xs text-muted-foreground font-bold">روز یکبار در تقویم چیده شود.</span>
              </div>
            )}

            {frequencyMode === "weekdays" && (
              <div className="rounded-[28px] border border-border/70 bg-card p-6 space-y-3 shadow-xs">
                <span className="text-xs text-muted-foreground font-bold block">انتخاب روزهای فعال هفته:</span>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const isSelected = selectedWeekdays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        className={`h-9 px-4 rounded-[16px] text-xs font-bold border transition ${
                          isSelected
                            ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                            : "bg-muted/30 text-muted-foreground border-border/60 hover:bg-muted"
                        }`}
                        onClick={() => {
                          if (isSelected) {
                            if (selectedWeekdays.length > 1) {
                              setSelectedWeekdays(selectedWeekdays.filter((id) => id !== day.id));
                            }
                          } else {
                            setSelectedWeekdays([...selectedWeekdays, day.id]);
                          }
                        }}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Date & Base Time Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-[28px] border border-border/70 bg-card p-6 space-y-2 shadow-xs">
                <label htmlFor="custom-start-date" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                  <CalendarDays className="h-4 w-4 text-[#0381fe]" />
                  تاریخ شروع انتشار (شمسی)
                </label>
                <input
                  id="custom-start-date"
                  dir="ltr"
                  inputMode="numeric"
                  className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-left tabular-nums text-xs font-mono outline-none transition"
                  placeholder="۱۴۰۵/۰۱/۰۱"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                />
              </div>

              <div className="rounded-[28px] border border-border/70 bg-card p-6 space-y-2 shadow-xs">
                <label htmlFor="custom-schedule-time" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                  <Clock3 className="h-4 w-4 text-[#0381fe]" />
                  ساعت شروع انتشار روزانه
                </label>
                <input
                  id="custom-schedule-time"
                  type="time"
                  dir="ltr"
                  className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-left tabular-nums text-xs font-mono outline-none transition"
                  value={customScheduleTime}
                  onChange={(e) => setCustomScheduleTime(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TOPIC STRATEGY & RESEARCH PROMPT */}
        {activeTab === "strategy" && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            <div className="rounded-[28px] border border-border/70 bg-card p-6 sm:p-8 space-y-3 shadow-xs">
              <label htmlFor="custom-topic-focus" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                <Compass className="h-4 w-4 text-[#7122fa]" />
                موضوع محوری یا حوزه تمرکز تخصصی (Topic / Niche Focus)
              </label>
              <input
                id="custom-topic-focus"
                placeholder="مثال: توسعه وب مدرن با Next.js 15 و React 19، نکات عمیق سئو و معماری هوش مصنوعی"
                value={topicFocus}
                onChange={(e) => setTopicFocus(e.target.value)}
                className="w-full p-4 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition"
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                پلنر هوش مصنوعی تمام مقالات را متناسب با این حوزه محوری و نیازهای سئوی آن تنظیم می‌کند.
              </p>
            </div>

            <div className="rounded-[28px] border border-border/70 bg-card p-6 sm:p-8 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="custom-prompt-instructions" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                  <Wand2 className="h-4 w-4 text-[#7122fa]" />
                  دستورات و پرامپت اختصاصی برای ایجنت تحقیق (Research Prompt Directives)
                </label>
                <span className="text-[10px] text-muted-foreground font-mono font-bold">
                  {customPrompt.length.toLocaleString("fa-IR")} کاراکتر
                </span>
              </div>

              <textarea
                id="custom-prompt-instructions"
                rows={5}
                placeholder="دستورات ویژه مدیر برای نگارش و پژوهش: مثال: از مثال‌های کاربردی و کدهای واقعی استفاده شود، لحن صمیمی و بدون کلی‌گویی باشد..."
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                className="w-full p-4 rounded-[22px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition resize-none leading-relaxed"
              />

              {/* Quick Directive Starters */}
              <div className="space-y-2 pt-2">
                <span className="text-[11px] text-muted-foreground font-bold block">
                  پیشنهادات سریع برای افزودن به پرامپت (کلیک برای درج):
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "🎯 ساختار گام‌به‌گام", text: "مقالات ساختار گام‌به‌گام، سرفصل‌های شفاف، پیش‌نیازها و نکات کلیدی داشته باشند." },
                    { label: "💻 کدهای واقعی و مدرن", text: "از مثال‌های کدهای واقعی و مدرن با توضیح خط‌به‌خط استفاده شود." },
                    { label: "🚀 سئوی عمیق و کلمات LSI", text: "تمرکز ویژه روی کلمات کلیدی ثانویه LSI، ساختار H2/H3 بهینه و مقدمه جذاب با نرخ کلیک بالا." },
                    { label: "🤝 لحن انگیزشی و خودمانی", text: "لحن نگارش صمیمی، روان، پرانرژی و به دور از کلی‌گویی‌های خسته‌کننده باشد." },
                    { label: "📊 جداول مقایسه‌ای و آمار", text: "در هر مقاله حداقل یک جدول مقایسه‌ای کاربردی و داده‌های تحلیلی درج شود." },
                    { label: "❓ بخش سوالات متداول (FAQ)", text: "در انتهای هر مقاله ۵ سوال متداول پرتکرار کاربران همراه با پاسخ‌های کوتاه قرار گیرد." },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setCustomPrompt((prev) => {
                          const separator = prev.trim() ? "\n" : "";
                          return prev + separator + chip.text;
                        });
                      }}
                      className="text-[11px] font-bold rounded-[16px] px-3.5 py-1.5 bg-muted/30 hover:bg-[#7122fa]/10 hover:text-[#7122fa] border border-border/60 transition text-right"
                    >
                      + {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border border-border/70 bg-card p-6 sm:p-8 space-y-2 shadow-xs">
              <label htmlFor="custom-seed-keywords" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                <Tag className="h-4 w-4 text-[#7122fa]" />
                کلیدواژه‌های اولیه پیشنهادی (جدا شده با ویرگول)
              </label>
              <input
                id="custom-seed-keywords"
                placeholder="مثال: ری‌اکت ۱۹، نکست جی‌اس، ایجنت‌های هوش مصنوعی، آموزش فرانت‌اند"
                value={seedKeywords}
                onChange={(e) => setSeedKeywords(e.target.value)}
                className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition"
              />
            </div>
          </div>
        )}

        {/* TAB 3: AI CAPABILITIES & SEO SETTINGS */}
        {activeTab === "agent" && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            {/* Web Search Card */}
            <div
              className={`rounded-[28px] border p-6 sm:p-8 transition-all ${
                enableSearch
                  ? "border-[#00c9a7]/50 bg-[#00c9a7]/5 ring-1 ring-[#00c9a7]/20 shadow-xs"
                  : "border-border/70 bg-card"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`p-3.5 rounded-[20px] mt-0.5 ${
                      enableSearch
                        ? "bg-[#00c9a7]/15 text-[#00c9a7]"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <Globe className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm sm:text-base font-bold text-foreground">
                        قابلیت جستجوی زنده وب (Live Web Search)
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          enableSearch ? "bg-[#00c9a7] text-white" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {enableSearch ? "فعال" : "غیرفعال"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-1.5 max-w-xl">
                      {enableSearch
                        ? "ایجنت تحقیق مقالات رتبه ۱ تا ۱۰ گوگل، ترندهای روز، منابع انگلیسی و مستندات رسمی را به صورت زنده استخراج و استناددهی می‌کند."
                        : "ایجنت بدون ارسال درخواست وب و با تمرکز بر پایگاه دانش برند و داده‌های داخلی مدل کار می‌کند (تولید سریع‌تر)."}
                    </p>
                  </div>
                </div>

                <Switch checked={enableSearch} onCheckedChange={setEnableSearch} />
              </div>
            </div>

            {/* Target Audience & Tone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="rounded-[28px] border border-border/70 bg-card p-6 space-y-3 shadow-xs">
                <label htmlFor="custom-target-audience" className="text-xs font-bold text-foreground block">
                  مخاطب هدف (Target Audience)
                </label>
                <input
                  id="custom-target-audience"
                  placeholder="مثال: دانشجویان، برنامه‌نویسان"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["دانش‌پذیران و دانشجویان", "برنامه‌نویسان و متخصصان", "مدیران کسب‌وکار", "علاقه‌مندان به AI"].map(
                    (aud) => (
                      <button
                        key={aud}
                        type="button"
                        onClick={() => setTargetAudience(aud)}
                        className="text-[11px] font-bold rounded-[14px] px-2.5 py-1 bg-muted/30 text-muted-foreground hover:text-foreground border border-border/40 transition"
                      >
                        {aud}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="rounded-[28px] border border-border/70 bg-card p-6 space-y-3 shadow-xs">
                <label htmlFor="custom-tone" className="text-xs font-bold text-foreground block">
                  لحن نگارش (Tone of Voice)
                </label>
                <input
                  id="custom-tone"
                  placeholder="مثال: آموزشی و کاربردی، صمیمی"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["آموزشی و کاربردی", "عمیق و تخصصی", "انگیزشی و صمیمی", "تحلیلی و تجاری"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTone(t)}
                      className="text-[11px] font-bold rounded-[14px] px-2.5 py-1 bg-muted/30 text-muted-foreground hover:text-foreground border border-border/40 transition"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="rounded-[28px] bg-card border border-border/70 p-5 sm:px-8 shadow-xs flex flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {activeTab === "schedule" && (
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              onClick={() => setActiveTab("presets")}
            >
              <ChevronRight className="h-4 w-4" />
              <span>الگوهای آماده</span>
            </button>
          )}
          {activeTab === "strategy" && (
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              onClick={() => setActiveTab("schedule")}
            >
              <ChevronRight className="h-4 w-4" />
              <span>مرحله قبل</span>
            </button>
          )}
          {activeTab === "agent" && (
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              onClick={() => setActiveTab("strategy")}
            >
              <ChevronRight className="h-4 w-4" />
              <span>مرحله قبل</span>
            </button>
          )}
          {activeTab === "presets" && (
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              onClick={() => setActiveTab("schedule")}
            >
              <span>تنظیم دستی زمان‌بندی</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {activeTab === "schedule" && (
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              onClick={() => setActiveTab("strategy")}
            >
              <span>مرحله بعد (استراتژی)</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {activeTab === "strategy" && (
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
              onClick={() => setActiveTab("agent")}
            >
              <span>مرحله بعد (ابزارها)</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Link href="/admin/planner">
            <button
              type="button"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-[20px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition disabled:opacity-50"
            >
              انصراف
            </button>
          </Link>

          <button
            type="button"
            className="px-7 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2 disabled:opacity-50"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {isSubmitting ? "در حال تحقیق و ثبت برنامه..." : `تولید ${totalPlannedPosts} مقاله و ثبت در تقویم`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
