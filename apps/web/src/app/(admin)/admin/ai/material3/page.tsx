"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Calendar,
  FileCode2,
  Activity,
  Server,
  Brain,
  TrendingUp,
  Wrench,
  MessageSquare,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  XCircle,
  RefreshCw,
  Zap,
  Cpu,
  Layers,
  ShieldCheck,
  ChevronLeft,
  Bot,
  Sliders,
  Database,
  ExternalLink,
  Plus,
  Play,
} from "lucide-react";

export default function Material3AIDashboard() {
  const [selectedModule, setSelectedModule] = useState<string | null>(null);

  const modules = [
    {
      id: "planner",
      title: "پلنر تولید محتوا",
      category: "Content Pipeline",
      description: "برنامه‌ریزی استراتژیک تقویم، زمان‌بندی مقالات و تولید خودکار.",
      href: "/admin/planner",
      icon: Calendar,
      badge: "۵ وظیفه در صف",
      color: "bg-[#e8def8] text-[#6750a4] dark:bg-[#4f378b] dark:text-[#d0bcff]",
      tonalBg: "bg-[#f7f2fa] dark:bg-[#211f26]",
    },
    {
      id: "presets",
      title: "استودیو الگوها و پرامپت‌ها",
      category: "Prompt Engineering",
      description: "مدیریت پرامپت‌های سیستمی تمام مراحل، تست زنده و متغیرها.",
      href: "/admin/presets",
      icon: FileCode2,
      badge: "۱۲ الگوی فعال",
      color: "bg-[#ffd8e4] text-[#8e1f57] dark:bg-[#700f40] dark:text-[#ffd8e4]",
      tonalBg: "bg-[#fcf0f4] dark:bg-[#261d21]",
    },
    {
      id: "runs",
      title: "رصدخانه فرایندها و لاگ‌ها",
      category: "Observability",
      description: "پایش لحظه‌ای فرایندها، مراحل ۱۲ گانه، مصرف توکن‌ها و هزینه‌ها.",
      href: "/admin/ai/runs",
      icon: Activity,
      badge: "مانیتورینگ زنده",
      color: "bg-[#fff0d4] text-[#8f4e00] dark:bg-[#683600] dark:text-[#ffdcbe]",
      tonalBg: "bg-[#fef8f0] dark:bg-[#25201b]",
    },
    {
      id: "models",
      title: "ماتریس مدل‌ها و مسیریابی",
      category: "Model Routing",
      description: "پیکربندی ارائه‌دهندگان (OpenRouter, OpenAI, Claude, DeepSeek).",
      href: "/admin/settings/models",
      icon: Server,
      badge: "۴ ارائه‌دهنده فعال",
      color: "bg-[#d7f5dd] text-[#146c2e] dark:bg-[#00531a] dark:text-[#75fb8f]",
      tonalBg: "bg-[#f0faf2] dark:bg-[#1a231d]",
    },
    {
      id: "memory",
      title: "حافظه برند و RAG",
      category: "Knowledge Base",
      description: "مدیریت حقایق سازمان، قوانین نگارش و وکتورهای معنایی.",
      href: "/admin/memory",
      icon: Brain,
      badge: "دیتابیس معنایی",
      color: "bg-[#e0f3ff] text-[#006399] dark:bg-[#004b75] dark:text-[#97cbff]",
      tonalBg: "bg-[#f0f8fe] dark:bg-[#192228]",
    },
    {
      id: "intelligence",
      title: "هوش و استراتژی سئو",
      category: "SEO Intelligence",
      description: "تحلیل موضوعات دارای پتانسیل، گراف موجودیت‌ها و کیفیت مقالات.",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      badge: "گراف دانش",
      color: "bg-[#ede7f6] text-[#512da8] dark:bg-[#311b92] dark:text-[#d1c4e9]",
      tonalBg: "bg-[#f9f7fc] dark:bg-[#201d27]",
    },
    {
      id: "mcp",
      title: "سرورها و ابزارهای MCP",
      category: "Tool Protocol",
      description: "اتصال ابزارهای اختصاصی از طریق Model Context Protocol.",
      href: "/admin/settings/mcp",
      icon: Wrench,
      badge: "پروتکل زمینه",
      color: "bg-[#e0f2f1] text-[#00796b] dark:bg-[#004d40] dark:text-[#b2dfdb]",
      tonalBg: "bg-[#f0f9f8] dark:bg-[#182322]",
    },
    {
      id: "chat",
      title: "دستیار تعاملی AI Agent",
      category: "Interactive Agent",
      description: "مکالمه چندوجهی، ساخت آرتیفکت‌ها و ایده‌پردازی زنده.",
      href: "/chat",
      icon: MessageSquare,
      badge: "گفتگو و آرتیفکت",
      color: "bg-[#fce4ec] text-[#c2185b] dark:bg-[#880e4f] dark:text-[#f8bbd0]",
      tonalBg: "bg-[#fdf3f6] dark:bg-[#271d21]",
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 font-sans" dir="rtl">
      {/* Material 3 Expressive Hero Card */}
      <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-r from-[#ece6f0] via-[#f3edf7] to-[#e8def8] dark:from-[#2b2930] dark:via-[#36343b] dark:to-[#211f26] p-8 md:p-10 border border-border/40 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#6750a4]/10 dark:bg-[#d0bcff]/20 text-[#6750a4] dark:text-[#d0bcff] text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>مرکز فرماندهی هوش مصنوعی • ماتریال ۳</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#1d192b] dark:text-[#e6e0e9]">
              مرکز کنترل و ماژول‌های هوش مصنوعی
            </h1>
            <p className="text-sm opacity-80 leading-relaxed text-[#49454f] dark:text-[#cac4d0]">
              دسترسی یکپارچه به ۸ ماژول هسته هوش مصنوعی جهت، رصدخانه فرایندها و خط لوله ۱۲ گانه تولید هوشمند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/admin/planner">
              <button className="px-6 py-3 rounded-full bg-[#6750a4] hover:bg-[#594291] text-white text-xs font-bold transition shadow-sm flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>ورود به پلنر محتوا</span>
              </button>
            </Link>
            <Link href="/chat">
              <button className="px-5 py-3 rounded-full bg-[#e8def8] dark:bg-[#4f378b] text-[#6750a4] dark:text-[#d0bcff] hover:opacity-90 text-xs font-bold transition flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                <span>چت با ایجنت</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* M3 Quick Stats Pill Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "مجموع فرایندهای اجرا شده", val: "۱,۴۲۰", sub: "۹۸.۲٪ موفقیت", icon: Activity, pill: "bg-[#e8def8] text-[#6750a4] dark:bg-[#4f378b] dark:text-[#d0bcff]" },
          { label: "توکن‌های پردازش‌شده", val: "۴.۸M", sub: "ماه جاری", icon: Cpu, pill: "bg-[#d7f5dd] text-[#146c2e] dark:bg-[#00531a] dark:text-[#75fb8f]" },
          { label: "وظایف در صف پلنر", val: "۵ مورد", sub: "۲ در حال نگارش", icon: Zap, pill: "bg-[#fff0d4] text-[#8f4e00] dark:bg-[#683600] dark:text-[#ffdcbe]" },
          { label: "الگوها و پرامپت‌ها", val: "۱۲ عدد", sub: "نسخه‌بندی شده", icon: FileCode2, pill: "bg-[#ffd8e4] text-[#8e1f57] dark:bg-[#700f40] dark:text-[#ffd8e4]" },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="rounded-[28px] bg-card border border-border/40 p-5 flex items-center justify-between shadow-xs">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground font-medium">{stat.label}</span>
                <div className="text-xl font-bold tracking-tight">{stat.val}</div>
                <span className="text-[11px] text-muted-foreground">{stat.sub}</span>
              </div>
              <div className={`p-3 rounded-2xl ${stat.pill}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 8 Core M3 Elevated Module Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-lg font-bold">ماژول‌های تخصصی اکوسیستم AI</h2>
            <p className="text-xs text-muted-foreground">۸ ستون اصلی مدیریت هوش مصنوعی و معماری خودمختار</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.id} href={mod.href} className="group">
                <div className={`h-full rounded-[30px] p-6 border border-border/40 transition-all duration-200 hover:shadow-md hover:scale-[1.01] flex flex-col justify-between ${mod.tonalBg}`}>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`p-3.5 rounded-2xl ${mod.color}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-background/80 border border-border/40">
                        {mod.badge}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{mod.category}</span>
                      <h3 className="text-base font-bold group-hover:text-[#6750a4] dark:group-hover:text-[#d0bcff] transition">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-border/30 flex items-center justify-between text-xs font-bold text-[#6750a4] dark:text-[#d0bcff]">
                    <span>ورود به بخش</span>
                    <ChevronLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition" />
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
