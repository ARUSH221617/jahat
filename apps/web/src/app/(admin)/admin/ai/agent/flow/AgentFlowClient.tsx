"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Layers,
  Search,
  BookOpen,
  FileCode,
  ShieldCheck,
  Network,
  Link2,
  CheckCircle2,
  BarChart3,
  Image as ImageIcon,
  Flame,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  Zap,
  Globe,
  Sliders,
  Calendar,
  Eye,
  Settings,
  Workflow,
  Check,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/admin/badge";

interface FlowStepInfo {
  stepNumber: number;
  key: string;
  nameFa: string;
  nameEn: string;
  weight: number;
  stage: "strategy" | "research" | "creation" | "verification" | "enrichment" | "publishing";
  color: string;
  icon: React.ElementType;
  description: string;
  inputs: string[];
  outputs: string[];
  aiModelRole: string;
  technicalDetails: string;
}

const STAGES = [
  { id: "all", label: "تمام مراحل (۱۷ گام)" },
  { id: "strategy", label: "۱. استراتژی، گارد عنوان و نیازسنجی" },
  { id: "research", label: "۲. تحقیق عمیق وب" },
  { id: "creation", label: "۳. تولید و نگارش محتوا" },
  { id: "verification", label: "۴. راستی‌آزمایی و کیفیت" },
  { id: "enrichment", label: "۵. غنی‌سازی سئو و رسانه" },
  { id: "publishing", label: "۶. ثبت و تحریریه" },
];

const FLOW_STEPS: FlowStepInfo[] = [
  {
    stepNumber: 1,
    key: "editorial_planning",
    nameFa: "برنامه‌ریزی محتوایی و تقویم",
    nameEn: "Editorial Planning",
    weight: 3,
    stage: "strategy",
    color: "#0381fe",
    icon: Calendar,
    description: "بررسی صف زمان‌بندی، استخراج کلمات کلیدی، تعیین زاویه دید و زمان بهینه انتشار.",
    inputs: ["عنوان/موضوع ورودی", "دستورات ویژه ادمین (پرامپت)", "کلمات کلیدی پایه"],
    outputs: ["کلیدواژه اصلی", "کلمات LSI مرتبط", "زاویه دید محتوایی"],
    aiModelRole: "Planner & Strategist LLM",
    technicalDetails: "تحلیل ترندهای مرتبط با تقویم تحریریه و تشکیل کانتکست اولیه برای پایپ‌لاین تولید.",
  },
  {
    stepNumber: 2,
    key: "title_guard",
    nameFa: "گارد بررسی تکرار عنوان و توقف برای تایید مدیر",
    nameEn: "Title Collision Guard Agent",
    weight: 3,
    stage: "strategy",
    color: "#ff647c",
    icon: ShieldAlert,
    description: "نرمال‌سازی پیشرفته متن و سنجش شباهت ژاکارد با ۲۵۰ مقاله اخیر؛ در صورت تشخیص تکرار، پایپ‌لاین فورا متوقف شده و با ارائه عنوان جایگزین منتظر تصمیم تایید یا لغو (Approve / Deny) مدیر می‌ماند.",
    inputs: ["عنوان تولید شده", "آرشیو مقالات منتشرشده و در صف", "کلمات کلیدی اصلی"],
    outputs: ["تصمیم امنیتی (ALLOW یا STOP_FOR_APPROVAL)", "عنوان پیشنهادی جایگزین", "گزارش شباهت به مدیر"],
    aiModelRole: "Title Collision & Hallucination Guard LLM",
    technicalDetails: "اجرای سه لایه فیلتر: ۱. نرمال‌سازی حروف و ارقام ۲. ضریب شباهت توکن‌ها (Jaccard >= 0.65) ۳. تحلیل کانتکست معنایی LLM و توقف جریان تا زمان اقدام دستی ادمین.",
  },
  {
    stepNumber: 3,
    key: "search_intent",
    nameFa: "تحلیل قصد جستجو (Search Intent)",
    nameEn: "Search Intent Analysis",
    weight: 3,
    stage: "strategy",
    color: "#0381fe",
    icon: Search,
    description: "شناسایی هدف کاربر از جستجو (آموزشی، مقایسه‌ای، معامله‌ای یا ناوبری) و تعیین عمق مورد نیاز.",
    inputs: ["کلیدواژه اصلی", "مخاطب هدف"],
    outputs: ["دسته‌بندی Intent (Informational / Commercial)", "پرسش‌های کلیدی کاربران (PAA)", "نیاز محتوایی اصلی"],
    aiModelRole: "SEO & Intent Classifier",
    technicalDetails: "طبقه‌بندی جستجوی مخاطب جهت جلوگیری از نگارش محتوای نامرتبط با نیاز واقعی کاربر.",
  },
  {
    stepNumber: 4,
    key: "cannibalization",
    nameFa: "بررسی هم‌پوشانی محتوا (Cannibalization)",
    nameEn: "Cannibalization Check",
    weight: 3,
    stage: "strategy",
    color: "#0381fe",
    icon: ShieldCheck,
    description: "جستجو در دیتابیس مقالات منتشرشده قبلی جهت جلوگیری از رقابت منفی و هم‌پوشانی کلمات کلیدی.",
    inputs: ["کلیدواژه اصلی", "آرشیو عناوین و اسلاگ‌های سایت"],
    outputs: ["گزارش تداخل سئو", "تأییدیه تمایز زاویه دید", "پیشنهاد پوشش جنبه‌های بکر موضوع"],
    aiModelRole: "Vector & Semantic DB Matcher",
    technicalDetails: "اجرای جستجوی شباهت معنایی روی مقالات پیشین و تفکیک زوایای محتوا برای جلوگیری از Keyword Cannibalization.",
  },
  {
    stepNumber: 5,
    key: "research",
    nameFa: "تحقیق عمیق وب و استخراج منابع",
    nameEn: "Deep Web Research",
    weight: 12,
    stage: "research",
    color: "#00c9a7",
    icon: Globe,
    description: "کاوش بلادرنگ وب، بررسی ۱۰ نتیجه اول گوگل، مستندات رسمی، بنچمارک‌ها و منابع معتبر بین‌المللی.",
    inputs: ["کلیدواژه‌های جستجو", "دامنه تمرکز موضوعی", "پیکربندی جستجوی زنده"],
    outputs: ["منابع و رفرنس‌های دارای اعتبار (Authority Score)", "نقل‌قول‌ها و داده‌های آماری", "تحلیل ساختار رقبا"],
    aiModelRole: "Web Intelligence Agent (Tavily/Perplexity/Custom Engine)",
    technicalDetails: "ارسال چندین کوئری پیشرفته به موتورهای جستجو، استخراج متن صفحات، نمره‌دهی به اعتبار دامنه‌ها و خلاصه‌سازی داده‌ها.",
  },
  {
    stepNumber: 6,
    key: "outline",
    nameFa: "طراحی ساختار مقاله (Outline Architecture)",
    nameEn: "Outline Architecture",
    weight: 5,
    stage: "research",
    color: "#00c9a7",
    icon: Layers,
    description: "معماری ساختار جامع سرفصل‌های H2 و H3 بر پایه استانداردهای سئو، جامعیت پاسخ و جریان منطقی مطالعه.",
    inputs: ["نتایج تحقیق وب", "قصد جستجو", "دستورات ویژه تحریریه"],
    outputs: ["درختواره سرفصل‌های H2/H3", "خلاصه مباحث هر بخش", "جایگاه قرارگیری کد، جداول و دیاگرام‌ها"],
    aiModelRole: "Content Architect LLM",
    technicalDetails: "چینش سلسه‌مراتبی و استاندارد سرفصل‌ها برای پوشش حداکثری ریزمباحث و جلب رضایت الگوریتم‌های رتبه‌بندی.",
  },
  {
    stepNumber: 7,
    key: "brand_memory",
    nameFa: "بازیابی حافظه و هویت برند (Brand Memory)",
    nameEn: "Brand Memory Retrieval",
    weight: 2,
    stage: "creation",
    color: "#7122fa",
    icon: Cpu,
    description: "تزریق دستورالعمل‌های لحن برند جهت، واژه‌نامه تخصصی، ارزش‌های پیشنهادی و سبک پاسخگویی به مدل نویسنده.",
    inputs: ["پایگاه دانش برند", "لحن مصوب (Tone of Voice)"],
    outputs: ["پرامپت کانتکست هویت برند", "کلمات ممنوعه و پیشنهادی", "زاویه تمایز آکادمی جهت"],
    aiModelRole: "Brand Alignment Specialist",
    technicalDetails: "فراخوانی تنظیمات سیستم و حافظه بلندمدت آکادمی جهت تضمین یکدستی لحن مقالات منتشرشده.",
  },
  {
    stepNumber: 8,
    key: "content_expansion",
    nameFa: "تولید و نگارش کامل مقاله (Content Expansion)",
    nameEn: "Content Expansion",
    weight: 20,
    stage: "creation",
    color: "#7122fa",
    icon: FileCode,
    description: "نگارش عمیق تک‌تک بخش‌ها همراه با مثال‌های کاربردی، قطعه کدهای مدرن، جداول مقایسه‌ای و جمع‌بندی جذاب.",
    inputs: ["طرح سرفصل‌ها (Outline)", "خلاصه منابع پژوهشی", "هویت برند"],
    outputs: ["متن کامل مقاله به فرمت MDX غنی", "کدهای خط‌به‌خط LTR", "جداول مقایسه‌ای و باکس‌های راهنما"],
    aiModelRole: "Senior Tech Writer & Developer LLM",
    technicalDetails: "نگارش زنجیره‌ای بخش‌ها با کنترل حداکثر توکن و دقت فنی بالا جهت ایجاد جامع‌ترین مقاله تخصصی وب فارسی.",
  },
  {
    stepNumber: 9,
    key: "fact_check",
    nameFa: "راستی‌آزمایی ادعاها (Fact Verification)",
    nameEn: "Claim Fact Verification",
    weight: 14,
    stage: "verification",
    color: "#ff8c00",
    icon: ShieldCheck,
    description: "استخراج تمام ادعاهای فنی، آماری و تاریخی مطرح‌شده در متن و تطبیق آن‌ها با رفرنس‌های معتبر جهانی.",
    inputs: ["متن تولید شده", "دیتابیس منابع پژوهش"],
    outputs: ["لیست ادعاها و وضعیت صحت (Verified / Unverified)", "درصد اطمینان (Confidence)", "اصلاح موارد نامعتبر"],
    aiModelRole: "Fact Checking & Hallucination Guard LLM",
    technicalDetails: "تطبیق ادعاهای کلیدی با مقالات و مستندات رسمی برای جلوگیری از هذیان مدل (Hallucination) و ارتقای اعتبار علمی.",
  },
  {
    stepNumber: 10,
    key: "entity_extraction",
    nameFa: "استخراج موجودیت‌ها و گراف دانش",
    nameEn: "Entity & Knowledge Graph",
    weight: 3,
    stage: "verification",
    color: "#ff8c00",
    icon: Network,
    description: "شناسایی موجودیت‌های نامدار (فریم‌ورک‌ها، تکنولوژی‌ها، مفاهیم) و اتصال آن‌ها به گراف دانش داخلی سایت.",
    inputs: ["متن مقاله تایید شده"],
    outputs: ["موجودیت‌های استخراج‌شده (Entities)", "تگ‌های موضوعی تخصصی", "روابط مفهومی با سایر دوره‌ها"],
    aiModelRole: "Named Entity Recognizer (NER)",
    technicalDetails: "ایجاد ارتباطات معنایی بین اصطلاحات تخصصی و بهبود ساختار داده‌های معنایی (Semantic Schema).",
  },
  {
    stepNumber: 11,
    key: "smart_mention",
    nameFa: "لینک‌سازی هوشمند و معرفی دوره‌ها",
    nameEn: "Smart Internal Linking",
    weight: 5,
    stage: "enrichment",
    color: "#0381fe",
    icon: Link2,
    description: "جای‌گذاری طبیعی لینک‌های داخلی به مقالات مرتبط و معرفی هوشمند دوره‌های آموزشی متناسب با نیاز خواننده.",
    inputs: ["متن مقاله", "کاتالوگ دوره‌ها و محصولات آموزشی فعال", "آرشیو مقالات"],
    outputs: ["لینک‌های داخلی بهینه", "باکس‌های معرفی دوره‌های مرتبط با مقاله", "Anchor Textهای طبیعی"],
    aiModelRole: "Contextual Cross-Selling & Link Agent",
    technicalDetails: "بررسی پتانسیل تجاری هر سرفصل و معرفی دوره آموزشی مناسب با بیشترین ارتباط مفهومی و کمترین مزاحمت برای خواننده.",
  },
  {
    stepNumber: 12,
    key: "quality_evaluation",
    nameFa: "ارزیابی چندبعدی کیفیت (Quality Evaluation)",
    nameEn: "Quality Evaluation",
    weight: 6,
    stage: "verification",
    color: "#ff8c00",
    icon: BarChart3,
    description: "نمره‌دهی جامع به خوانایی، نوآوری، ارزش افزوده اطلاعاتی، سئو و رعایت دستورالعمل‌ها از ۱ تا ۱۰۰.",
    inputs: ["متن نهایی مقاله", "معیارهای استاندارد ارزیابی"],
    outputs: ["نمره کل کیفیت (Overall Score)", "تفکیک نمرات ۱۰ گانه (Readability, Originality, etc)", "نقد تحلیلی (Critique)"],
    aiModelRole: "Editorial Quality Reviewer LLM",
    technicalDetails: "سنجش دقیق خروجی بر اساس استانداردهای Google Helpful Content و E-E-A-T جهت تضمین رتبه‌گیری در نتایج اول.",
  },
  {
    stepNumber: 13,
    key: "semantic_seo",
    nameFa: "بهینه‌سازی سئو معنایی (Semantic SEO)",
    nameEn: "Semantic SEO Audit",
    weight: 7,
    stage: "enrichment",
    color: "#0381fe",
    icon: Zap,
    description: "تولید متاتایتل و متادسکریپشن کلیک‌خور، ساختار اسکیما (Article & FAQ)، بهینه‌سازی چگالی کلمات و اسلاگ.",
    inputs: ["متن مقاله", "کلیدواژه اصلی و LSI"],
    outputs: ["Meta Title جذاب", "Meta Description استاندارد", "اسلاگ انگلیسی سئو شده", "داده‌های ساختاریافته Schema.org"],
    aiModelRole: "Technical SEO Optimizer",
    technicalDetails: "محاسبه طول بهینه متاتگ‌ها و ساخت فایل اسکیما JSON-LD جهت نمایش ریچ‌اسنیپت در نتایج سرچ گوگل.",
  },
  {
    stepNumber: 14,
    key: "visual_enhancement",
    nameFa: "تولید تصاویر درون‌متنی (Visual Enhancement)",
    nameEn: "Visual Enhancement",
    weight: 5,
    stage: "enrichment",
    color: "#0381fe",
    icon: ImageIcon,
    description: "تولید پرامپت‌های مهندسی‌شده برای ابزارهای تصویرساز هوش مصنوعی و تولید تصاویر تخصصی برای سرفصل‌ها.",
    inputs: ["سرفصل‌های کلیدی", "سبک بصری آکادمی"],
    outputs: ["پرامپت‌های انگلیسی ساخت تصویر", "تصاویر با کیفیت بخش‌های میانی", "متن جایگزین (Alt Text) بهینه"],
    aiModelRole: "Image Prompt Engineer & Generator",
    technicalDetails: "تولید یا فراخوانی مدل‌های تصویرساز برای تنوع‌بخشی به محتوا و افزایش میانگین زمان حضور کاربر (Time on Page).",
  },
  {
    stepNumber: 15,
    key: "hero_image",
    nameFa: "تولید تصویر شاخص اصلی (Hero Image)",
    nameEn: "Hero Image Generation",
    weight: 4,
    stage: "enrichment",
    color: "#0381fe",
    icon: Sparkles,
    description: "تولید تصویر شاخص پرتره عمودی با نسبت ابعاد ۹:۱۶ جهت استفاده در هدر مقاله و کارت‌های موبایل.",
    inputs: ["عنوان مقاله", "مفهوم محوری", "تم رنگی آکادمی"],
    outputs: ["تصویر شاخص عمودی ۹:۱۶ با وضوح بالا", "نسخه‌های ریسپانسیو وب‌پی (WebP)", "متن جایگزین شاخص"],
    aiModelRole: "Lead Visual Artist LLM",
    technicalDetails: "ایجاد کاور شاخص با نسبت تصویر ۹:۱۶ و پالت رنگی هماهنگ جهت جذابیت در کارت‌های وبلاگ و اشتراک‌گذاری اجتماعی.",
  },
  {
    stepNumber: 16,
    key: "mdx_validation",
    nameFa: "اعتبارسنجی MDX و سینتکس کدها",
    nameEn: "MDX & Syntax Validation",
    weight: 2,
    stage: "publishing",
    color: "#00c9a7",
    icon: FileCode,
    description: "بررسی صحت تگ‌های MDX، بسته‌بودن تگ‌های JSX، تمیزسازی کاراکترهای مخرب و صحت سینتکس کدها.",
    inputs: ["خروجی کد MDX مقاله"],
    outputs: ["کد تمیز و کامپایل‌پذیر", "گزارش عدم وجود خطای پارس", "تطابق رندرر سمت کاربر"],
    aiModelRole: "AST & Syntax Validator",
    technicalDetails: "پارس Abstract Syntax Tree برای اطمینان از رندر بدون خطای کامپوننت‌های تعاملی و بلوک‌های کد در Next.js.",
  },
  {
    stepNumber: 17,
    key: "post_action",
    nameFa: "ثبت در صف بررسی تحریریه و انتشار",
    nameEn: "CMS Submission",
    weight: 3,
    stage: "publishing",
    color: "#00c9a7",
    icon: CheckCircle2,
    description: "ذخیره در پایگاه داده، اختصاص به صف بررسی (WAITING_REVIEW) یا انتشار آنی طبق تنظیمات مدیر.",
    inputs: ["کل پکیج نهایی مقاله", "اطلاعات زمان‌بندی"],
    outputs: ["رکورد نهایی در CMS", "شناسه اکشن تحریریه", "اعلان آماده‌بودن به مدیر"],
    aiModelRole: "CMS Orchestration Engine",
    technicalDetails: "ایجاد پست در وضعیت پیش‌نویس/در انتظار بازبینی برای تایید نهایی مدیر یا انتشار خودکار در زمان مقرر.",
  },
];

export function AgentFlowClient() {
  const [activeStage, setActiveStage] = useState<string>("all");
  const [expandedStep, setExpandedStep] = useState<string | null>("title_guard");

  const filteredSteps =
    activeStage === "all"
      ? FLOW_STEPS
      : FLOW_STEPS.filter((s) => s.stage === activeStage);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-8 max-w-6xl mx-auto font-sans text-right" dir="rtl">
      {/* Breadcrumb Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <Link href="/admin/ai/runs" className="hover:text-[#0381fe] transition flex items-center gap-1">
            <span>فرآیندهای هوش مصنوعی</span>
          </Link>
          <span>/</span>
          <span className="text-foreground">معماری و جریان کاری پایپ‌لاین وبلاگ</span>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/planner/new">
            <button
              type="button"
              className="px-4 py-2 rounded-[18px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>شروع برنامه‌ریزی جدید</span>
            </button>
          </Link>
          <Link href="/admin/ai/runs">
            <button
              type="button"
              className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <ArrowRight className="w-4 h-4" />
              <span>مشاهده اجراهای اخیر</span>
            </button>
          </Link>
        </div>
      </div>

      {/* Hero Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              Orchestrator Architecture • 17-Step Autonomous Pipeline
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
                <Workflow className="w-7 h-7" />
              </div>
              جریان کامل تولید خودکار مقالات هوش مصنوعی
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl leading-relaxed">
              این پایپ‌لاین ۱۷ گامی، از گارد بررسی تکرار عنوان و توقف برای تایید مدیر تا تحقیق زنده وب، راستی‌آزمایی ادعاها، سئو معنایی، تولید کد و تصاویر را به صورت کاملاً هوشمند مدیریت می‌کند.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-col gap-2 shrink-0">
            <div className="px-4 py-2 rounded-[18px] bg-[#0381fe]/10 border border-[#0381fe]/20 text-center sm:text-left">
              <span className="text-[10px] text-muted-foreground block">تعداد کل گام‌ها</span>
              <span className="font-mono text-sm font-bold text-[#0381fe]">۱۷ مرحله مستقل</span>
            </div>
            <div className="px-4 py-2 rounded-[18px] bg-[#ff647c]/10 border border-[#ff647c]/20 text-center sm:text-left">
              <span className="text-[10px] text-muted-foreground block">گارد برخورد عنوان</span>
              <span className="font-mono text-sm font-bold text-[#ff647c]">توقف و تایید مدیر</span>
            </div>
          </div>
        </div>

        {/* Stage Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStage(st.id)}
              className={`px-4 py-2 rounded-[18px] text-xs font-bold whitespace-nowrap transition-all border ${
                activeStage === st.id
                  ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                  : "bg-card hover:bg-muted text-muted-foreground border-border/70"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </section>

      {/* Visual Pipeline Stepper Cards */}
      <div className="space-y-4">
        {filteredSteps.map((step) => {
          const Icon = step.icon;
          const isExpanded = expandedStep === step.key;

          return (
            <div
              key={step.key}
              className={`rounded-[28px] border transition-all overflow-hidden ${
                isExpanded
                  ? "border-[#0381fe]/60 bg-card shadow-sm ring-1 ring-[#0381fe]/20"
                  : "border-border/70 bg-card hover:border-border hover:bg-muted/20"
              }`}
            >
              {/* Header Bar */}
              <button
                type="button"
                onClick={() => setExpandedStep(isExpanded ? null : step.key)}
                className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-right transition"
              >
                <div className="flex items-center gap-4 min-w-0">
                  {/* Step Number Badge */}
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-[20px] font-mono text-sm font-bold shrink-0 shadow-xs"
                    style={{
                      backgroundColor: `${step.color}15`,
                      color: step.color,
                      borderColor: `${step.color}30`,
                      borderWidth: "1px",
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-muted-foreground">
                        گام {step.stepNumber} از ۱۷
                      </span>
                      <span className="text-foreground font-extrabold text-sm sm:text-base truncate">
                        {step.nameFa}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground hidden md:inline">
                        ({step.nameEn})
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-1 leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className="font-mono text-xs font-bold px-3 py-1 rounded-full border hidden sm:inline-flex"
                    style={{
                      backgroundColor: `${step.color}10`,
                      color: step.color,
                      borderColor: `${step.color}25`,
                    }}
                  >
                    وزن پیشرفت: {step.weight}%
                  </span>

                  <div className="p-1 rounded-full bg-muted text-muted-foreground">
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </div>
              </button>

              {/* Expanded Detail Panel */}
              {isExpanded && (
                <div className="p-6 sm:p-8 pt-0 border-t border-border/40 space-y-6 animate-in fade-in-50 duration-200">
                  {/* Summary & Engine Info */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                    <div className="p-4 rounded-[22px] bg-muted/30 border border-border/60 space-y-1.5">
                      <span className="text-[11px] font-bold text-muted-foreground block">
                        ایجنت / مدل هوش مصنوعی مسئول:
                      </span>
                      <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <Cpu className="h-4 w-4 text-[#7122fa]" />
                        {step.aiModelRole}
                      </span>
                    </div>

                    <div className="p-4 rounded-[22px] bg-muted/30 border border-border/60 space-y-1.5">
                      <span className="text-[11px] font-bold text-muted-foreground block">
                        تاثیر در نمره پیشرفت:
                      </span>
                      <span className="text-xs font-mono font-bold text-foreground flex items-center gap-1.5">
                        <Zap className="h-4 w-4 text-[#0381fe]" />
                        {step.weight} درصد از کل فرایند
                      </span>
                    </div>

                    <div className="p-4 rounded-[22px] bg-muted/30 border border-border/60 space-y-1.5">
                      <span className="text-[11px] font-bold text-muted-foreground block">
                        شناسه فنی (Step Key):
                      </span>
                      <span className="text-xs font-mono text-foreground">
                        {step.key}
                      </span>
                    </div>
                  </div>

                  {/* Inputs & Outputs Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Inputs */}
                    <div className="p-5 rounded-[24px] bg-card border border-border/70 space-y-3">
                      <span className="text-xs font-bold text-foreground flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#0381fe]" />
                        داده‌های ورودی گام (Inputs):
                      </span>
                      <ul className="space-y-2">
                        {step.inputs.map((inp, idx) => (
                          <li key={idx} className="text-xs text-muted-foreground flex items-start gap-2">
                            <span className="text-[#0381fe] font-bold text-xs mt-0.5">•</span>
                            <span>{inp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Outputs */}
                    <div className="p-5 rounded-[24px] bg-card border border-border/70 space-y-3">
                      <span className="text-xs font-bold text-foreground flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#00c9a7]" />
                        خروجی‌های تولید شده (Outputs):
                      </span>
                      <ul className="space-y-2">
                        {step.outputs.map((out, idx) => (
                          <li key={idx} className="text-xs text-muted-foreground flex items-start gap-2">
                            <Check className="h-3.5 w-3.5 text-[#00c9a7] shrink-0 mt-0.5" />
                            <span>{out}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Technical Architecture Notes */}
                  <div className="p-4 rounded-[20px] bg-[#0381fe]/5 border border-[#0381fe]/20 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground font-bold ml-1">توضیحات معماری:</strong>
                    {step.technicalDetails}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Navigation */}
      <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-foreground">آماده اجرای خودکار مقاله جدید هستید؟</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            می‌توانید برنامه هفتگی را تنظیم کرده یا یک مقاله را به صورت دستی در این پایپ‌لاین پردازش کنید.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/admin/ai/runs">
            <button
              type="button"
              className="px-5 py-2.5 rounded-[20px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition"
            >
              مدیریت اجراها (Runs)
            </button>
          </Link>
          <Link href="/admin/planner/new">
            <button
              type="button"
              className="px-6 py-2.5 rounded-[20px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>برنامه‌ریزی محتوا</span>
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}
