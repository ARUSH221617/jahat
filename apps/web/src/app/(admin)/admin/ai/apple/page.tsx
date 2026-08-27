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
  Zap,
  Cpu,
  ChevronLeft,
  ArrowUpRight,
  Shield,
  Layers,
} from "lucide-react";

export default function AppleAIDashboard() {
  const modules = [
    {
      id: "planner",
      title: "Content Planner",
      persianTitle: "پلنر تولید محتوا",
      description: "برنامه‌ریزی استراتژیک تقویم، زمان‌بندی خودکار و پایپ‌لاین هوشمند.",
      href: "/admin/planner",
      icon: Calendar,
      badge: "5 Active",
      gradient: "from-[#0071e3] to-[#42a5f5]",
    },
    {
      id: "presets",
      title: "Prompt Studio",
      persianTitle: "استودیو پرامپت‌ها",
      description: "نسخه‌بندی و تست دقیق پرامپت‌های سیستمی ۱۲ گانه جهت هوش مصنوعی.",
      href: "/admin/presets",
      icon: FileCode2,
      badge: "12 Presets",
      gradient: "from-[#af52de] to-[#da8fff]",
    },
    {
      id: "runs",
      title: "Process Observatory",
      persianTitle: "رصدخانه فرایندها",
      description: "پایش لحظه‌ای اجرای مدل‌ها، مصرف توکن‌ها و هزینه‌های محاسباتی.",
      href: "/admin/ai/runs",
      icon: Activity,
      badge: "Live Telemetry",
      gradient: "from-[#ff9500] to-[#ffcc00]",
    },
    {
      id: "models",
      title: "Model Matrix",
      persianTitle: "ماتریس مدل‌ها",
      description: "پیکربندی هوشمند ارائه‌دهندگان چندگانه و مدارهای پشتیبان.",
      href: "/admin/settings/models",
      icon: Server,
      badge: "4 Providers",
      gradient: "from-[#34c759] to-[#30d158]",
    },
    {
      id: "memory",
      title: "Brand Memory & RAG",
      persianTitle: "حافظه و RAG",
      description: "مدیریت حقایق سازمان، متون مرجع و پایگاه وکتور pgvector.",
      href: "/admin/memory",
      icon: Brain,
      badge: "Vector Store",
      gradient: "from-[#5856d6] to-[#7a79e6]",
    },
    {
      id: "intelligence",
      title: "SEO Intelligence",
      persianTitle: "هوش و استراتژی سئو",
      description: "گراف دانش روابط کلمات، استراتژی رتبه‌بندی و ممیزی کیفی.",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      badge: "Knowledge Graph",
      gradient: "from-[#ff2d55] to-[#ff6482]",
    },
    {
      id: "mcp",
      title: "MCP Tools Protocol",
      persianTitle: "سرورهای MCP",
      description: "یکپارچه‌سازی ابزارها با پروتکل زمینه مدل برای ایجنت‌ها.",
      href: "/admin/settings/mcp",
      icon: Wrench,
      badge: "3 Connected",
      gradient: "from-[#00c7be] to-[#59e3dd]",
    },
    {
      id: "chat",
      title: "Interactive AI Agent",
      persianTitle: "دستیار چندوجهی",
      description: "محیط مکالمه تعاملی، تولید همزمان آرتیفکت‌ها و ایده‌پردازی.",
      href: "/chat",
      icon: MessageSquare,
      badge: "Agent Mode",
      gradient: "from-[#bf5af2] to-[#e08fff]",
    },
  ];

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-10 font-sans tracking-tight" dir="rtl">
      {/* Apple Glassmorphism / macOS Clean Header */}
      <div className="relative overflow-hidden rounded-[26px] bg-card/60 backdrop-blur-xl border border-border/40 p-8 md:p-10 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apple Intelligence Architecture</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-foreground tracking-tight">
              مرکز مدیریت هوش مصنوعی
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
              ۸ ماژول هماهنگ، رصدخانه یکپارچه و خط لوله‌های خودکارسازی محتوا و یادگیری در یک نمای استاندارد.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link href="/admin/planner">
              <button className="px-5 py-2.5 rounded-full bg-primary hover:opacity-90 text-primary-foreground text-xs font-semibold shadow-xs transition flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" />
                <span>پلنر محتوا</span>
              </button>
            </Link>
            <Link href="/chat">
              <button className="px-5 py-2.5 rounded-full bg-secondary/80 hover:bg-secondary text-secondary-foreground text-xs font-semibold border border-border/50 transition flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>ایجنت زنده</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Apple Frosted Stat Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "اجراهای موفق", val: "۹۸.۶٪", sub: "۱,۴۲۰ فرایند کل" },
          { label: "مصرف توکن", val: "۴.۸M", sub: "در محدوده استاندارد" },
          { label: "وظایف در صف", val: "۵ مورد", sub: "۲ تسک در جریان" },
          { label: "بانک وکتور", val: "۲,۳۴۰", sub: "HNSW pgvector" },
        ].map((item, i) => (
          <div
            key={i}
            className="rounded-[20px] bg-card/40 backdrop-blur-md border border-border/40 p-5 space-y-1 shadow-2xs"
          >
            <span className="text-[11px] text-muted-foreground font-medium">{item.label}</span>
            <div className="text-2xl font-bold text-foreground">{item.val}</div>
            <span className="text-[10px] text-muted-foreground block">{item.sub}</span>
          </div>
        ))}
      </div>

      {/* 8 Apple Frosted Glass Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-bold text-foreground">ماژول‌های سیستم</h2>
          <span className="text-xs text-muted-foreground">جهت باز کردن کلیک کنید</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.id} href={mod.href} className="group block">
                <div className="h-full rounded-[22px] bg-card/50 hover:bg-card/90 backdrop-blur-lg border border-border/50 p-6 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`p-3 rounded-2xl bg-gradient-to-tr ${mod.gradient} text-white shadow-xs`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-secondary/80 text-muted-foreground border border-border/40 font-mono">
                        {mod.badge}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition">
                        {mod.persianTitle}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/30 flex items-center justify-between text-xs font-semibold text-muted-foreground group-hover:text-primary transition">
                    <span>باز کردن ماژول</span>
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
