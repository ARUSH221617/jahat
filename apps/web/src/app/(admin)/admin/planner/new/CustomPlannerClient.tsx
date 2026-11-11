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
  UserCheck,
  FileText,
  Check,
  ListTree,
  Play,
  Send,
  HelpCircle,
  Edit3,
  ShieldAlert,
  Workflow,
} from "lucide-react";
import { ContentFlowStudio } from "./flow/ContentFlowStudio";
import { toast } from "sonner";
import { Slider } from "@/components/ui/admin/slider";
import { Switch } from "@/components/ui/admin/switch";
import {
  customPlanAction,
  createHumanTouchPostAction,
  generateTitleSuggestionsAction,
  generateOutlineDraftAction,
  generateTopicSuggestionsAction,
  generateKeywordsSuggestionsAction,
  generateDirectivesSuggestionsAction,
  generateAudienceAndToneAction,
  generateFullPlanAction,
} from "../actions";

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

  const [plannerMode, setPlannerMode] = useState<"contentFlow" | "humanTouch" | "calendar">("contentFlow");
  const [activeTab, setActiveTab] = useState<"presets" | "schedule" | "strategy" | "agent">("presets");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Human-Touch Flow states
  const [htTopic, setHtTopic] = useState("");
  const [htTitle, setHtTitle] = useState("");
  const [htPrimaryKeyword, setHtPrimaryKeyword] = useState("");
  const [htSecondaryKeywords, setHtSecondaryKeywords] = useState("");
  const [htOutline, setHtOutline] = useState("");
  const [htCustomPrompt, setHtCustomPrompt] = useState("");
  const [htTargetAudience, setHtTargetAudience] = useState("");
  const [htTone, setHtTone] = useState("");
  const [htEnableSearch, setHtEnableSearch] = useState(true);
  const [htHumanTouch, setHtHumanTouch] = useState(true);
  const [htStartImmediately, setHtStartImmediately] = useState(true);
  const [htStartDate, setHtStartDate] = useState("");
  const [htScheduleTime, setHtScheduleTime] = useState("09:00");
  const [isGeneratingTitles, setIsGeneratingTitles] = useState(false);
  const [suggestedTitles, setSuggestedTitles] = useState<string[]>([]);
  const [isGeneratingOutline, setIsGeneratingOutline] = useState(false);
  const [isGeneratingTopics, setIsGeneratingTopics] = useState(false);
  const [suggestedTopics, setSuggestedTopics] = useState<string[]>([]);
  const [isGeneratingKeywords, setIsGeneratingKeywords] = useState(false);
  const [isGeneratingDirectives, setIsGeneratingDirectives] = useState(false);
  const [isGeneratingAudienceTone, setIsGeneratingAudienceTone] = useState(false);
  const [isGeneratingFullPlan, setIsGeneratingFullPlan] = useState(false);

  // Form states (Calendar Bulk Planner)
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

  const handleSuggestTopics = async () => {
    setIsGeneratingTopics(true);
    try {
      const res = await generateTopicSuggestionsAction({ seed: htTopic.trim() || undefined });
      if (res.success && res.topics && res.topics.length > 0) {
        setSuggestedTopics(res.topics);
        toast.success(`${res.topics.length} موضوع جذاب و پرطرفدار پیشنهاد شد.`);
      } else {
        toast.error(res.message || "موضوعی توسط مدل پیشنهاد نشد.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در پیشنهاد موضوع");
    } finally {
      setIsGeneratingTopics(false);
    }
  };

  const handleSelectTopic = (topic: string) => {
    setHtTopic(topic);
    toast.success("موضوع انتخاب شد.");
    handleSuggestTitles(topic);
  };

  const handleSuggestTitles = async (overrideTopic?: string) => {
    const topicToUse = (overrideTopic || htTopic).trim();
    if (!topicToUse) {
      toast.error("لطفاً ابتدا موضوع مقاله را وارد کنید.");
      return;
    }
    setIsGeneratingTitles(true);
    try {
      const res = await generateTitleSuggestionsAction({
        topic: topicToUse,
        primaryKeyword: htPrimaryKeyword.trim() || undefined,
      });
      if (res.success && res.titles && res.titles.length > 0) {
        setSuggestedTitles(res.titles);
        toast.success(`${res.titles.length} عنوان جذاب توسط هوش مصنوعی پیشنهاد شد.`);
      } else {
        toast.error(res.message || "عنوانی توسط هوش مصنوعی تولید نشد.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در تولید عنوان");
    } finally {
      setIsGeneratingTitles(false);
    }
  };

  const handleSuggestKeywords = async () => {
    if (!htTopic.trim()) {
      toast.error("لطفاً ابتدا موضوع مقاله را وارد کنید.");
      return;
    }
    setIsGeneratingKeywords(true);
    try {
      const res = await generateKeywordsSuggestionsAction({
        topic: htTopic.trim(),
        title: htTitle.trim() || undefined,
      });
      if (res.success) {
        if (res.primaryKeyword) setHtPrimaryKeyword(res.primaryKeyword);
        if (res.secondaryKeywords && res.secondaryKeywords.length > 0) {
          setHtSecondaryKeywords(res.secondaryKeywords.join("، "));
        }
        toast.success("کلمات کلیدی اصلی و LSI بر اساس سئو استخراج شدند.");
      } else {
        toast.error(res.message || "کلمه‌ای استخراج نشد.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در استخراج کلمات کلیدی");
    } finally {
      setIsGeneratingKeywords(false);
    }
  };

  const handleDraftOutline = async () => {
    if (!htTopic.trim()) {
      toast.error("لطفاً ابتدا موضوع مقاله را وارد کنید.");
      return;
    }
    setIsGeneratingOutline(true);
    try {
      const res = await generateOutlineDraftAction({
        topic: htTopic.trim(),
        title: htTitle.trim() || undefined,
        primaryKeyword: htPrimaryKeyword.trim() || undefined,
      });
      if (res.success && res.outline) {
        setHtOutline(res.outline);
        toast.success("پیش‌نویس سرفصل‌ها با موفقیت ایجاد شد و در ویرایشگر قرار گرفت.");
      } else {
        toast.error(res.message || "سرفصلی تولید نشد.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در تولید سرفصل");
    } finally {
      setIsGeneratingOutline(false);
    }
  };

  const handleSuggestDirectives = async () => {
    if (!htTopic.trim()) {
      toast.error("لطفاً ابتدا موضوع مقاله را وارد کنید.");
      return;
    }
    setIsGeneratingDirectives(true);
    try {
      const res = await generateDirectivesSuggestionsAction({
        topic: htTopic.trim(),
        title: htTitle.trim() || undefined,
        targetAudience: htTargetAudience.trim() || undefined,
        tone: htTone.trim() || undefined,
      });
      if (res.success && res.directives) {
        setHtCustomPrompt(res.directives);
        toast.success("دستورات تحریریه و سئو توسط هوش مصنوعی تنظیم شد.");
      } else {
        toast.error(res.message || "دستوری تنظیم نشد.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در تنظیم دستورات");
    } finally {
      setIsGeneratingDirectives(false);
    }
  };

  const handleSuggestAudienceAndTone = async () => {
    if (!htTopic.trim()) {
      toast.error("لطفاً ابتدا موضوع مقاله را وارد کنید.");
      return;
    }
    setIsGeneratingAudienceTone(true);
    try {
      const res = await generateAudienceAndToneAction({
        topic: htTopic.trim(),
        title: htTitle.trim() || undefined,
      });
      if (res.success) {
        if (res.targetAudience) setHtTargetAudience(res.targetAudience);
        if (res.tone) setHtTone(res.tone);
        toast.success("مخاطب هدف و لحن نگارش هوشمندانه تعیین شدند.");
      } else {
        toast.error(res.message || "تشخیص انجام نشد.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در تشخیص مخاطب و لحن");
    } finally {
      setIsGeneratingAudienceTone(false);
    }
  };

  const handleFullMagicGenerate = async () => {
    setIsGeneratingFullPlan(true);
    try {
      const res = await generateFullPlanAction({
        seed: htTopic.trim() || htTitle.trim() || undefined,
      });
      if (res.success && res.data) {
        const d = res.data;
        if (d.topic) setHtTopic(d.topic);
        if (d.title) setHtTitle(d.title);
        if (d.primaryKeyword) setHtPrimaryKeyword(d.primaryKeyword);
        if (d.secondaryKeywords && d.secondaryKeywords.length > 0) {
          setHtSecondaryKeywords(d.secondaryKeywords.join("، "));
        }
        if (d.outline) setHtOutline(d.outline);
        if (d.customPrompt) setHtCustomPrompt(d.customPrompt);
        if (d.targetAudience) setHtTargetAudience(d.targetAudience);
        if (d.tone) setHtTone(d.tone);

        toast.success("تمامی فیلدهای مقاله توسط هوش مصنوعی تکمیل شدند! می‌توانید آن‌ها را بازبینی کنید.");
      } else {
        toast.error(res.message || "تکمیل خودکار ناموفق بود.");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطا در تولید کامل با هوش مصنوعی");
    } finally {
      setIsGeneratingFullPlan(false);
    }
  };

  const handleHumanTouchSubmit = async () => {
    if (!htTopic.trim()) {
      toast.error("موضوع مقاله الزامی است.");
      return;
    }
    if (!htTitle.trim()) {
      toast.error("عنوان مقاله الزامی است. می‌توانید از دکمه پیشنهاد عنوان استفاده کنید.");
      return;
    }
    if (!htPrimaryKeyword.trim()) {
      toast.error("کلیدواژه اصلی الزامی است.");
      return;
    }

    setIsSubmitting(true);
    try {
      let isoDate: string | undefined;
      if (!htStartImmediately && htStartDate) {
        const parsed = parseJalaliDateTime(htStartDate, htScheduleTime || "09:00");
        if (parsed) {
          isoDate = parsed.toISOString();
        }
      }

      const payload = {
        topic: htTopic.trim(),
        title: htTitle.trim(),
        primaryKeyword: htPrimaryKeyword.trim(),
        secondaryKeywords: htSecondaryKeywords
          ? htSecondaryKeywords.split(/[,،]+/).map((s) => s.trim()).filter(Boolean)
          : undefined,
        outline: htOutline.trim() || undefined,
        customPrompt: htCustomPrompt.trim() || undefined,
        targetAudience: htTargetAudience.trim() || undefined,
        tone: htTone.trim() || undefined,
        enableSearch: htEnableSearch,
        scheduledFor: isoDate,
        humanTouch: htHumanTouch,
        startImmediately: htStartImmediately,
      };

      const result = await createHumanTouchPostAction(payload);
      if (result.success) {
        toast.success(result.message);
        if (result.runId) {
          router.push(`/admin/ai/runs/${result.runId}`);
        } else {
          router.push("/admin/planner");
        }
        router.refresh();
      } else {
        toast.error(result.message || "خطا در ثبت جریان هوشمند");
      }
    } catch (e: any) {
      toast.error(e?.message || "خطایی در ثبت رخ داد");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`p-4 sm:p-6 transition-all duration-300 font-sans text-right ${
        plannerMode === "contentFlow" ? "max-w-[1680px] w-full mx-auto space-y-5" : "max-w-5xl mx-auto space-y-8"
      }`}
      dir="rtl"
    >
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

      {/* Mode Switcher: Content Flow Generator vs Human-Touch vs Calendar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 p-1.5 rounded-[24px] bg-muted/40 border border-border/70 shadow-2xs">
        <button
          type="button"
          onClick={() => setPlannerMode("contentFlow")}
          className={`flex items-center gap-3 p-3 sm:p-3.5 rounded-[20px] text-right transition-all ${
            plannerMode === "contentFlow"
              ? "bg-card text-foreground shadow-sm ring-1 ring-[#7122fa]/50"
              : "text-muted-foreground hover:text-foreground hover:bg-card/40"
          }`}
        >
          <div
            className={`p-2.5 rounded-[16px] shrink-0 transition-all ${
              plannerMode === "contentFlow"
                ? "bg-[#7122fa] text-white shadow-xs scale-105"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <Workflow className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-foreground">
                تولید جریان محتوا
              </span>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#7122fa] text-white">
                Content Flow
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-relaxed">
              تحلیل منابع، چرخه بسته محتوا، بوم دوبعدی آزاد و ارسال مستقیم به تولید خودکار.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPlannerMode("humanTouch")}
          className={`flex items-center gap-3 p-3 sm:p-3.5 rounded-[20px] text-right transition-all ${
            plannerMode === "humanTouch"
              ? "bg-card text-foreground shadow-sm ring-1 ring-border/80"
              : "text-muted-foreground hover:text-foreground hover:bg-card/40"
          }`}
        >
          <div
            className={`p-2.5 rounded-[16px] shrink-0 ${
              plannerMode === "humanTouch"
                ? "bg-[#7122fa]/15 text-[#7122fa]"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-foreground">
                نظارت انسانی
              </span>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#7122fa]/80 text-white">
                Human-Touch
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-relaxed">
              نگارش مقاله اختصاصی با امکان تایید و بازتولید تک‌تک مراحل.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPlannerMode("calendar")}
          className={`flex items-center gap-3 p-3 sm:p-3.5 rounded-[20px] text-right transition-all ${
            plannerMode === "calendar"
              ? "bg-card text-foreground shadow-sm ring-1 ring-border/80"
              : "text-muted-foreground hover:text-foreground hover:bg-card/40"
          }`}
        >
          <div
            className={`p-2.5 rounded-[16px] shrink-0 ${
              plannerMode === "calendar"
                ? "bg-[#0381fe]/15 text-[#0381fe]"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <CalendarDays className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-foreground">
                تقویم انبوه
              </span>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#0381fe] text-white">
                Bulk Calendar
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-relaxed">
              تولید خودکار چندین مقاله در تقویم بر اساس الگو و سهمیه‌های روزانه.
            </p>
          </div>
        </button>
      </div>

      {/* 0. CONTENT FLOW GENERATOR STUDIO */}
      {plannerMode === "contentFlow" && (
        <div className="animate-in fade-in-50 duration-200">
          <ContentFlowStudio />
        </div>
      )}

      {/* 1. HUMAN-TOUCH FLOW STUDIO */}
      {plannerMode === "humanTouch" && (
        <div className="space-y-6 animate-in fade-in-50 duration-200">
          {/* Hero Banner for Human-Touch */}
          <section className="rounded-[32px] bg-gradient-to-b from-[#7122fa]/10 via-card to-muted/40 border border-[#7122fa]/20 p-6 sm:p-8 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2">
                <span className="text-[11px] font-bold tracking-widest text-[#7122fa] uppercase">
                  Human-in-the-Loop Studio • نظارت گام‌به‌گام
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
                  <div className="p-2.5 rounded-[18px] bg-[#7122fa]/15 text-[#7122fa]">
                    <UserCheck className="w-7 h-7" />
                  </div>
                  جریان نگارش با نظارت انسانی (Human-Touch)
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
                  موضوع، عنوان و سرفصل‌های اختصاصی خود را وارد کرده و فرآیند تولید هوشمند را با امکان تایید (Accept)، لغو (Deny) یا بازتولید با بازخورد (Replay) در هر مرحله مدیریت کنید.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleFullMagicGenerate}
                  disabled={isGeneratingFullPlan}
                  className="w-10 h-10 rounded-[18px] bg-gradient-to-r from-[#7122fa] via-[#0381fe] to-[#00c9a7] hover:opacity-90 text-white shadow-md transition flex items-center justify-center disabled:opacity-50 shrink-0 border border-white/20"
                  title="تکمیل جادویی تمام فیلدها با هوش مصنوعی"
                  aria-label="تکمیل جادویی تمام فیلدها با هوش مصنوعی"
                >
                  {isGeneratingFullPlan ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Wand2 className="w-5 h-5" />
                  )}
                </button>

                <div className="flex flex-col sm:items-end justify-center">
                  <span className="font-mono text-xs font-bold px-3.5 py-1.5 bg-[#7122fa] text-white rounded-full shadow-xs">
                    {htHumanTouch ? "نظارت مرحله‌به‌مرحله فعال" : "تولید خودکار پیوسته"}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1.5 font-mono">
                    {htStartImmediately ? "شروع و اجرای آنی" : `انتشار: ${htStartDate || "فردا"}`}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Section 1: Topic, Title & Keywords */}
          <div className="rounded-[28px] border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-border/40">
              <Compass className="w-5 h-5 text-[#7122fa]" />
              <h2 className="text-sm font-bold text-foreground">
                ۱. موضوع محوری، عنوان و کلمات کلیدی مقاله
              </h2>
            </div>

            {/* Topic Input */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ht-topic" className="text-xs font-bold text-foreground">
                  موضوع اصلی مقاله (Topic) <span className="text-destructive">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleSuggestTopics}
                  disabled={isGeneratingTopics}
                  title="پیشنهاد موضوع با هوش مصنوعی"
                  aria-label="پیشنهاد موضوع با هوش مصنوعی"
                  className="w-8 h-8 rounded-[12px] bg-[#7122fa]/10 hover:bg-[#7122fa]/20 text-[#7122fa] transition flex items-center justify-center disabled:opacity-50 shadow-2xs border border-[#7122fa]/20 shrink-0"
                >
                  {isGeneratingTopics ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </button>
              </div>

              <input
                id="ht-topic"
                placeholder="موضوع مقاله را بنویسید یا آیکون بالا را بزنید تا هوش مصنوعی ایده‌های جذاب و پرجستجو به شما پیشنهاد دهد"
                value={htTopic}
                onChange={(e) => setHtTopic(e.target.value)}
                className="w-full p-4 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs font-medium outline-none transition"
              />

              {/* Topic Suggestions Pills */}
              {suggestedTopics.length > 0 && (
                <div className="space-y-2 p-3.5 rounded-[20px] bg-[#7122fa]/5 border border-[#7122fa]/20">
                  <span className="text-[11px] font-bold text-[#7122fa] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    موضوعات پیشنهادی پرمخاطب (کلیک برای انتخاب و پیشنهاد عنوان):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {suggestedTopics.map((top, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectTopic(top)}
                        className={`p-2.5 rounded-[14px] text-xs font-medium text-right border transition flex items-center justify-between gap-2 ${
                          htTopic === top
                            ? "bg-[#7122fa] text-white border-[#7122fa]"
                            : "bg-card text-foreground hover:bg-muted/70 border-border/60"
                        }`}
                      >
                        <span className="line-clamp-1">{top}</span>
                        {htTopic === top ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <span className="text-[10px] text-muted-foreground shrink-0">انتخاب</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Title Input + AI Suggester */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ht-title" className="text-xs font-bold text-foreground">
                  عنوان مقاله (Title) <span className="text-destructive">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleSuggestTitles()}
                  disabled={isGeneratingTitles || !htTopic.trim()}
                  title="پیشنهاد عنوان با هوش مصنوعی"
                  aria-label="پیشنهاد عنوان با هوش مصنوعی"
                  className="w-8 h-8 rounded-[12px] bg-[#7122fa]/10 hover:bg-[#7122fa]/20 text-[#7122fa] transition flex items-center justify-center disabled:opacity-50 shadow-2xs border border-[#7122fa]/20 shrink-0"
                >
                  {isGeneratingTitles ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </button>
              </div>

              <input
                id="ht-title"
                placeholder="عنوان جذاب و سئومحور مقاله را دستی بنویسید یا از آیکون بالا برای پیشنهاد خودکار استفاده کنید"
                value={htTitle}
                onChange={(e) => setHtTitle(e.target.value)}
                className="w-full p-4 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs font-medium outline-none transition"
              />

              {/* Title Suggestions Pills */}
              {suggestedTitles.length > 0 && (
                <div className="space-y-2 p-3.5 rounded-[20px] bg-[#7122fa]/5 border border-[#7122fa]/20">
                  <span className="text-[11px] font-bold text-[#7122fa] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    عناوین پیشنهادی هوش مصنوعی (کلیک برای انتخاب):
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {suggestedTitles.map((t, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setHtTitle(t);
                          toast.success("عنوان انتخاب و جایگزین شد.");
                        }}
                        className={`p-2.5 rounded-[14px] text-xs font-medium text-right border transition flex items-center justify-between gap-2 ${
                          htTitle === t
                            ? "bg-[#7122fa] text-white border-[#7122fa]"
                            : "bg-card text-foreground hover:bg-muted/70 border-border/60"
                        }`}
                      >
                        <span>{t}</span>
                        {htTitle === t ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="text-[10px] text-muted-foreground">انتخاب</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Primary & Secondary Keywords */}
            <div className="space-y-3 pt-2 border-t border-border/40">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-foreground">کلمات کلیدی سئو و واژگان LSI</span>
                <button
                  type="button"
                  onClick={handleSuggestKeywords}
                  disabled={isGeneratingKeywords || !htTopic.trim()}
                  title="استخراج هوشمند کلمات کلیدی با AI"
                  aria-label="استخراج هوشمند کلمات کلیدی با AI"
                  className="w-8 h-8 rounded-[12px] bg-[#0381fe]/10 hover:bg-[#0381fe]/20 text-[#0381fe] transition flex items-center justify-center disabled:opacity-50 shadow-2xs border border-[#0381fe]/20 shrink-0"
                >
                  {isGeneratingKeywords ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="ht-primary-kw" className="text-xs font-bold text-foreground">
                    کلیدواژه اصلی (Primary Keyword) <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="ht-primary-kw"
                    placeholder="مثال: آموزش ریاضی هفتم یا ساخت ایجنت هوش مصنوعی"
                    value={htPrimaryKeyword}
                    onChange={(e) => setHtPrimaryKeyword(e.target.value)}
                    className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="ht-secondary-kw" className="text-xs font-bold text-foreground">
                    کلمات کلیدی ثانویه و LSI (با ویرگول جدا کنید)
                  </label>
                  <input
                    id="ht-secondary-kw"
                    placeholder="مثال: روش مطالعه، حل مسائل، نمونه سوال، یادگیری مفهومی"
                    value={htSecondaryKeywords}
                    onChange={(e) => setHtSecondaryKeywords(e.target.value)}
                    className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Outline Architecture */}
          <div className="rounded-[28px] border border-border/80 bg-card p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/40">
              <div className="flex items-center gap-2">
                <ListTree className="w-5 h-5 text-[#0381fe]" />
                <h2 className="text-sm font-bold text-foreground">
                  ۲. ساختار و سرفصل‌های مقاله (Outline Architecture)
                </h2>
              </div>

              <button
                type="button"
                onClick={handleDraftOutline}
                disabled={isGeneratingOutline || !htTopic.trim()}
                title="پیش‌نویس سرفصل‌ها با هوش مصنوعی"
                aria-label="پیش‌نویس سرفصل‌ها با هوش مصنوعی"
                className="w-8 h-8 rounded-[12px] bg-[#0381fe]/10 hover:bg-[#0381fe]/20 text-[#0381fe] transition flex items-center justify-center disabled:opacity-50 shadow-2xs border border-[#0381fe]/20 shrink-0"
              >
                {isGeneratingOutline ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
              </button>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              سرفصل‌های مقاله را با ساختار مارک‌داون (مانند <code className="font-mono text-[#0381fe]">## عنوان بخش</code> و <code className="font-mono text-[#0381fe]">### زیربخش</code>) وارد کنید. اگر این بخش را خالی بگذارید، هوش مصنوعی در گام ۴ سرفصل‌ها را تولید کرده و جهت بازبینی، ویرایش و تایید به شما نشان می‌دهد.
            </p>

            <textarea
              rows={8}
              placeholder={`## ۱. مقدمه و معرفی مفاهیم اولیه\n### چرایی اهمیت موضوع و چالش‌های موجود\n## ۲. معماری و پیش‌نیازهای فنی پیاده‌سازی\n## ۳. آموزش عملی گام‌به‌گام همراه با کدهای واقعی\n## ۴. تست، ارزیابی کارایی و نکات بهینه‌سازی\n## ۵. جمع‌بندی و سوالات متداول`}
              value={htOutline}
              onChange={(e) => setHtOutline(e.target.value)}
              className="w-full p-4 rounded-[22px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-xs font-mono outline-none transition resize-y leading-relaxed"
            />
          </div>

          {/* Section 3: AI Agent Customizations & Directives */}
          <div className="rounded-[28px] border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-border/40">
              <Wand2 className="w-5 h-5 text-[#00c9a7]" />
              <h2 className="text-sm font-bold text-foreground">
                ۳. دستورات ویژه و سفارشی‌سازی ایجنت‌های هوش مصنوعی
              </h2>
            </div>

            {/* Custom Prompt */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-bold text-foreground">
                  دستورات و پرامپت اختصاصی برای نگارش و پژوهش (Admin Directives)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {htCustomPrompt.length.toLocaleString("fa-IR")} کاراکتر
                  </span>
                  <button
                    type="button"
                    onClick={handleSuggestDirectives}
                    disabled={isGeneratingDirectives || !htTopic.trim()}
                    title="تنظیم هوشمند پرامپت با هوش مصنوعی"
                    aria-label="تنظیم هوشمند پرامپت با هوش مصنوعی"
                    className="w-8 h-8 rounded-[12px] bg-[#00c9a7]/10 hover:bg-[#00c9a7]/20 text-[#00c9a7] transition flex items-center justify-center disabled:opacity-50 shadow-2xs border border-[#00c9a7]/20 shrink-0"
                  >
                    {isGeneratingDirectives ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Wand2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                placeholder="دستورات خاص شما برای مدل: مثال: از مثال‌های عملی و پروژه‌محور استفاده شود، کدهای کامنت‌گذاری شده درج گردند، لحن پرانرژی باشد..."
                value={htCustomPrompt}
                onChange={(e) => setHtCustomPrompt(e.target.value)}
                className="w-full p-4 rounded-[22px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition resize-none leading-relaxed"
              />

              {/* Quick Directive Chips */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-muted-foreground font-bold block">
                  افزودن سریع به پرامپت:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "ساختار گام‌به‌گام", text: "مقاله با ساختار گام‌به‌گام و تفکیک شفاف سرفصل‌ها نگاشته شود." },
                    { label: "کدهای واقعی TSX", text: "از مثال‌های کدنویسی واقعی و مدرن (TypeScript/TSX) با توضیح کاربردی استفاده شود." },
                    { label: "جدول مقایسه‌ای", text: "در متن حتماً حداقل یک جدول مقایسه‌ای دقیق درج شود." },
                    { label: "سئوی عمیق و کلمات LSI", text: "تمرکز ویژه روی کلمات کلیدی LSI و پاراگراف آغازین با نرخ کلیک بالا." },
                    { label: "سوالات متداول (FAQ)", text: "در انتهای مقاله بخش ۵ سوال متداول پرتکرار با پاسخ کوتاه قرار داده شود." },
                    { label: "لحن صمیمی و روان", text: "لحن نگارش روان، انگیزشی، صمیمی و به دور از اصطلاحات نامفهوم باشد." },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setHtCustomPrompt((prev) => {
                          const sep = prev.trim() ? "\n" : "";
                          return prev + sep + chip.text;
                        });
                      }}
                      className="text-[11px] font-bold rounded-[14px] px-3 py-1.5 bg-muted/30 hover:bg-[#00c9a7]/10 hover:text-[#00c9a7] border border-border/60 transition"
                    >
                      + {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Target Audience & Tone */}
            <div className="space-y-3 pt-2 border-t border-border/40">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-foreground">پرسونا و لحن نگارش</span>
                <button
                  type="button"
                  onClick={handleSuggestAudienceAndTone}
                  disabled={isGeneratingAudienceTone || !htTopic.trim()}
                  title="تشخیص هوشمند مخاطب و لحن با هوش مصنوعی"
                  aria-label="تشخیص هوشمند مخاطب و لحن با هوش مصنوعی"
                  className="w-8 h-8 rounded-[12px] bg-[#00c9a7]/10 hover:bg-[#00c9a7]/20 text-[#00c9a7] transition flex items-center justify-center disabled:opacity-50 shadow-2xs border border-[#00c9a7]/20 shrink-0"
                >
                  {isGeneratingAudienceTone ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-foreground block">
                    مخاطب هدف (Target Audience)
                  </label>
                  <input
                    placeholder="مثال: دانش‌آموزان پایه هفتم، والدین، دانشجویان"
                    value={htTargetAudience}
                    onChange={(e) => setHtTargetAudience(e.target.value)}
                    className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {["دانش‌پذیران و دانش‌آموزان", "والدین و خانواده‌ها", "برنامه‌نویسان و فناوران", "مدیران و معلمان"].map((aud) => (
                      <button
                        key={aud}
                        type="button"
                        onClick={() => setHtTargetAudience(aud)}
                        className="text-[10px] font-bold rounded-[12px] px-2.5 py-1 bg-muted/40 text-muted-foreground hover:text-foreground transition"
                      >
                        {aud}
                      </button>
                    ))}
                  </div>
                </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">
                  لحن نگارش (Tone of Voice)
                </label>
                <input
                  placeholder="مثال: آموزشی و کاربردی، تخصصی، روان"
                  value={htTone}
                  onChange={(e) => setHtTone(e.target.value)}
                  className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["آموزشی و کاربردی", "عمیق و تخصصی", "انگیزشی و صمیمی", "تحلیلی و تجاری"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setHtTone(t)}
                      className="text-[10px] font-bold rounded-[12px] px-2.5 py-1 bg-muted/40 text-muted-foreground hover:text-foreground transition"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Live Web Search Switch */}
            <div
              className={`rounded-[24px] border p-5 transition-all ${
                htEnableSearch
                  ? "border-[#00c9a7]/50 bg-[#00c9a7]/5 shadow-xs ring-1 ring-[#00c9a7]/20"
                  : "border-border/70 bg-muted/20"
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`p-2.5 rounded-[16px] ${
                      htEnableSearch ? "bg-[#00c9a7]/15 text-[#00c9a7]" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">
                        قابلیت کاوش زنده وب (Live Web Search)
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          htEnableSearch ? "bg-[#00c9a7] text-white" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {htEnableSearch ? "فعال" : "غیرفعال"}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                      {htEnableSearch
                        ? "ایجنت تحقیق، ۱۰ نتیجه اول گوگل، مقالات و منابع مرجع را به‌صورت زنده جستجو و استناددهی می‌کند."
                        : "نگارش بر مبنای دانش پایه مدل بدون ارسال کوئری‌های زنده اینترنتی انجام می‌شود."}
                    </p>
                  </div>
                </div>

                <Switch checked={htEnableSearch} onCheckedChange={setHtEnableSearch} />
              </div>
            </div>
          </div>

          {/* Section 4: Human-Touch Review Gate & Scheduling */}
          <div className="rounded-[28px] border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-border/40">
              <UserCheck className="w-5 h-5 text-[#ffb703]" />
              <h2 className="text-sm font-bold text-foreground">
                ۴. گیت نظارت انسانی و زمان‌بندی اجرا
              </h2>
            </div>

            {/* Human-Touch Switch */}
            <div
              className={`rounded-[24px] border p-5 sm:p-6 transition-all ${
                htHumanTouch
                  ? "border-[#ffb703]/60 bg-[#ffb703]/10 ring-1 ring-[#ffb703]/30 shadow-xs"
                  : "border-border/70 bg-card"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`p-3 rounded-[18px] mt-0.5 ${
                      htHumanTouch ? "bg-[#ffb703] text-black" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground">
                        حالت نظارت گام‌به‌گام انسانی (Human-Touch Review Mode)
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          htHumanTouch ? "bg-[#ffb703] text-black font-extrabold" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {htHumanTouch ? "نظارت فعال" : "تولید پیوسته"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-2 max-w-2xl">
                      {htHumanTouch
                        ? "با فعال بودن این حالت، پایپ‌لاین تولید در تک‌تک مراحل (قصد جستجو، بررسی هم‌پوشانی، تحقیق وب، سرفصل‌ها، نگارش متن، اعتبارسنجی حقایق، سئو و تصاویر) متوقف شده و با گزینه‌های تایید (Accept)، لغو (Deny) یا بازتولید با پرامپت اصلاحی (Replay) منتظر بازبینی شما می‌ماند. همچنین می‌توانید خروجی مرحله را قبل از تایید دستی ویرایش کنید."
                        : "مقاله به‌صورت کاملاً خودکار و پیوسته تا گام نهایی تولید شده و جهت تایید انتشار در صف پیش‌نویس‌ها قرار می‌گیرد."}
                    </p>
                  </div>
                </div>

                <Switch checked={htHumanTouch} onCheckedChange={setHtHumanTouch} />
              </div>
            </div>

            {/* Scheduling Mode */}
            <div className="space-y-4 pt-2">
              <label className="text-xs font-bold text-foreground block">
                زمان‌بندی آغاز و انتشار:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setHtStartImmediately(true)}
                  className={`flex items-center gap-3 p-4 rounded-[20px] border text-right transition-all ${
                    htStartImmediately
                      ? "border-[#7122fa] bg-[#7122fa]/10 ring-1 ring-[#7122fa]/30 shadow-xs"
                      : "border-border/70 bg-card hover:bg-muted/40"
                  }`}
                >
                  <div className={`p-2 rounded-[12px] ${htStartImmediately ? "bg-[#7122fa]/20 text-[#7122fa]" : "bg-muted text-muted-foreground"}`}>
                    <Play className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-foreground block">شروع و پردازش آنی</span>
                    <span className="text-[11px] text-muted-foreground">فرآیند فوراً آغاز شده و به میزکار نظارت هدایت می‌شوید.</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setHtStartImmediately(false)}
                  className={`flex items-center gap-3 p-4 rounded-[20px] border text-right transition-all ${
                    !htStartImmediately
                      ? "border-[#7122fa] bg-[#7122fa]/10 ring-1 ring-[#7122fa]/30 shadow-xs"
                      : "border-border/70 bg-card hover:bg-muted/40"
                  }`}
                >
                  <div className={`p-2 rounded-[12px] ${!htStartImmediately ? "bg-[#7122fa]/20 text-[#7122fa]" : "bg-muted text-muted-foreground"}`}>
                    <CalendarDays className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-foreground block">ثبت در تقویم محتوایی</span>
                    <span className="text-[11px] text-muted-foreground">پست در صف تقویم زمان‌بندی‌شده ذخیره می‌شود.</span>
                  </div>
                </button>
              </div>

              {!htStartImmediately && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-foreground">تاریخ انتشار (شمسی)</label>
                    <input
                      dir="ltr"
                      placeholder="۱۴۰۵/۰۱/۰۱"
                      value={htStartDate}
                      onChange={(e) => setHtStartDate(e.target.value)}
                      className="w-full p-3.5 rounded-[18px] bg-muted/30 border border-border/70 text-xs font-mono outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-foreground">ساعت انتشار</label>
                    <input
                      type="time"
                      dir="ltr"
                      value={htScheduleTime}
                      onChange={(e) => setHtScheduleTime(e.target.value)}
                      className="w-full p-3.5 rounded-[18px] bg-muted/30 border border-border/70 text-xs font-mono outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Footer for Human-Touch */}
          <div className="rounded-[28px] bg-card border border-border/70 p-5 sm:px-8 shadow-xs flex items-center justify-between gap-3">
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
              className="px-7 py-3 rounded-[24px] bg-[#7122fa] hover:bg-[#5b17cf] text-white text-xs font-bold shadow-xs transition flex items-center gap-2 disabled:opacity-50"
              onClick={handleHumanTouchSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : htHumanTouch ? (
                <UserCheck className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {isSubmitting
                  ? "در حال ثبت و آغاز فرآیند..."
                  : htHumanTouch
                  ? "شروع جریان تولید با نظارت انسانی (Human-Touch)"
                  : "شروع تولید خودکار مقاله"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 2. BULK CALENDAR PLANNER */}
      {plannerMode === "calendar" && (
        <div className="space-y-8 animate-in fade-in-50 duration-200">
          {/* Hero / Main Banner */}
          <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              Editorial Studio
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
                    { label: "ساختار گام‌به‌گام", text: "مقالات ساختار گام‌به‌گام، سرفصل‌های شفاف، پیش‌نیازها و نکات کلیدی داشته باشند." },
                    { label: "کدهای واقعی و مدرن", text: "از مثال‌های کدهای واقعی و مدرن با توضیح خط‌به‌خط استفاده شود." },
                    { label: "سئوی عمیق و کلمات LSI", text: "تمرکز ویژه روی کلمات کلیدی ثانویه LSI، ساختار H2/H3 بهینه و مقدمه جذاب با نرخ کلیک بالا." },
                    { label: "لحن انگیزشی و خودمانی", text: "لحن نگارش صمیمی، روان، پرانرژی و به دور از کلی‌گویی‌های خسته‌کننده باشد." },
                    { label: "جداول مقایسه‌ای و آمار", text: "در هر مقاله حداقل یک جدول مقایسه‌ای کاربردی و داده‌های تحلیلی درج شود." },
                    { label: "بخش سوالات متداول (FAQ)", text: "در انتهای هر مقاله ۵ سوال متداول پرتکرار کاربران همراه با پاسخ‌های کوتاه قرار گیرد." },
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
      )}
    </div>
  );
}

