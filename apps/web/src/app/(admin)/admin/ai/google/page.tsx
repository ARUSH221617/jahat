"use client";

import React from "react";
import Link from "next/link";
import {
  Calendar,
  FileCode2,
  Activity,
  Server,
  Brain,
  TrendingUp,
  Wrench,
  MessageSquare,
  Sparkles,
  Search,
  Zap,
  Cpu,
  ChevronLeft,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

export default function GoogleAIDashboard() {
  const modules = [
    {
      id: "planner",
      title: "پلنر تولید محتوا",
      category: "برنامه‌ریزی استراتژیک",
      description: "تقویم هوشمند، زمان‌بندی انتشار و خط لوله خودکار نگارش مقالات وبلاگ.",
      href: "/admin/planner",
      icon: Calendar,
      googleColor: "text-[#1a73e8]",
      bgTonal: "bg-[#e8f0fe] dark:bg-[#17263c]",
      badge: "۵ وظیفه در صف",
    },
    {
      id: "presets",
      title: "استودیو الگوها و پرامپت‌ها",
      category: "Prompt Engineering",
      description: "مدیریت و نسخه‌بندی پرامپت‌های سیستمی ۱۲ گانه، تست زنده و متغیرها.",
      href: "/admin/presets",
      icon: FileCode2,
      googleColor: "text-[#ea4335]",
      bgTonal: "bg-[#fce8e6] dark:bg-[#341b18]",
      badge: "۱۲ الگوی فعال",
    },
    {
      id: "runs",
      title: "رصدخانه فرایندها و لاگ‌ها",
      category: "Telemetry & Logs",
      description: "پایش لحظه‌ای فرایندهای در حال اجرا، مصرف توکن‌ها و هزینه‌ها.",
      href: "/admin/ai/runs",
      icon: Activity,
      googleColor: "text-[#fbbc04]",
      bgTonal: "bg-[#fef7e0] dark:bg-[#352d13]",
      badge: "پایش بلادرنگ",
    },
    {
      id: "models",
      title: "ماتریس مدل‌ها و مسیریابی",
      category: "Model Routing",
      description: "اتصال به مدل‌های Gemini، OpenAI، Claude و DeepSeek با سرکیت بریکر.",
      href: "/admin/settings/models",
      icon: Server,
      googleColor: "text-[#34a853]",
      bgTonal: "bg-[#e6f4ea] dark:bg-[#162e20]",
      badge: "۴ ارائه‌دهنده فعال",
    },
    {
      id: "memory",
      title: "حافظه سازمان و RAG",
      category: "Knowledge Base",
      description: "مدیریت حقایق پایه‌ای برند، قوانین نگارش و پایگاه برداری pgvector.",
      href: "/admin/memory",
      icon: Brain,
      googleColor: "text-[#1a73e8]",
      bgTonal: "bg-[#e8f0fe] dark:bg-[#17263c]",
      badge: "۲,۳۴۰ وکتور",
    },
    {
      id: "intelligence",
      title: "هوش و استراتژی سئو",
      category: "SEO Analytics",
      description: "گراف موجودیت‌ها، تحلیل موضوعات پرپتانسیل و سنجش کیفیت محتوا.",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      googleColor: "text-[#ea4335]",
      bgTonal: "bg-[#fce8e6] dark:bg-[#341b18]",
      badge: "گراف روابط",
    },
    {
      id: "mcp",
      title: "سرورها و ابزارهای MCP",
      category: "Context Protocol",
      description: "اتصال ابزارهای سفارشی و خدمات جانبی بر بستر پروتکل زمینه مدل.",
      href: "/admin/settings/mcp",
      icon: Wrench,
      googleColor: "text-[#fbbc04]",
      bgTonal: "bg-[#fef7e0] dark:bg-[#352d13]",
      badge: "۳ سرور متصل",
    },
    {
      id: "chat",
      title: "دستیار تعاملی هوش مصنوعی",
      category: "Gemini Chat Experience",
      description: "مکالمه هوشمند چندوجهی، تولید آرتیفکت‌های اختصاصی و استودیو زنده.",
      href: "/chat",
      icon: MessageSquare,
      googleColor: "text-[#34a853]",
      bgTonal: "bg-[#e6f4ea] dark:bg-[#162e20]",
      badge: "چت تعاملی",
    },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 font-sans" dir="rtl">
      {/* Google Workspace / Gemini Clean Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-card border border-border/60 rounded-3xl p-6 md:p-8 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#1a73e8] via-[#ea4335] to-[#fbbc04] p-0.5 shadow-sm shrink-0">
            <div className="w-full h-full bg-card rounded-[14px] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-[#1a73e8]" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground tracking-tight">
                مرکز هوش مصنوعی جهت (Google Workspace Style)
              </h1>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#1a73e8]/10 text-[#1a73e8]">
                Gemini Core
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              مدیریت ۸ ماژول هسته هوش مصنوعی، پایپ‌لاین‌های خودکارسازی و سرویس‌های برداری
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link href="/admin/planner">
            <button className="px-5 py-2.5 rounded-full bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-semibold shadow-xs transition flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>پلنر تولید محتوا</span>
            </button>
          </Link>
          <Link href="/chat">
            <button className="px-5 py-2.5 rounded-full bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold border border-border/80 transition flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              <span>ایجنت چت</span>
            </button>
          </Link>
        </div>
      </div>

      {/* Google 4 Multi-Color Metric Pill Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "درخواست‌های پردازش‌شده", val: "۱۴,۸۵۰", border: "border-l-4 border-l-[#1a73e8]", iconColor: "text-[#1a73e8]", icon: Activity },
          { label: "مصرف توکن ماه جاری", val: "۴.۸M", border: "border-l-4 border-l-[#ea4335]", iconColor: "text-[#ea4335]", icon: Cpu },
          { label: "وظایف در صف تولید", val: "۵ وظیفه", border: "border-l-4 border-l-[#fbbc04]", iconColor: "text-[#fbbc04]", icon: Zap },
          { label: "تکه‌های بردار معنایی", val: "۲,۳۴۰ تکه", border: "border-l-4 border-l-[#34a853]", iconColor: "text-[#34a853]", icon: Brain },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={i}
              className={`p-5 rounded-2xl bg-card border border-border/60 ${item.border} shadow-xs space-y-2`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">{item.label}</span>
                <Icon className={`w-4 h-4 ${item.iconColor}`} />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground">{item.val}</div>
            </div>
          );
        })}
      </div>

      {/* 8 Google Clean Cards */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-foreground px-1">سرویس‌ها و ماژول‌های فعال</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.id} href={mod.href} className="group block">
                <div className="h-full rounded-2xl bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#1a73e8]/50 transition duration-200 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className={`p-3 rounded-xl ${mod.bgTonal} ${mod.googleColor}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border/50">
                        {mod.badge}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase">{mod.category}</span>
                      <h3 className="text-sm font-bold text-foreground group-hover:text-[#1a73e8] transition">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-semibold text-[#1a73e8]">
                    <span>مشاهده و مدیریت</span>
                    <ArrowUpRight className="w-4 h-4 transform group-hover:translate-x-[-2px] group-hover:translate-y-[-2px] transition" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
