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
  ArrowLeft,
  Sliders,
  Database,
  Layers,
} from "lucide-react";

export default function SamsungAIDashboard() {
  const modules = [
    {
      id: "planner",
      title: "پلنر تولید محتوا",
      subtitle: "برنامه‌ریزی و زمان‌بندی مقالات",
      href: "/admin/planner",
      icon: Calendar,
      badge: "۵ وظیفه",
      accent: "bg-[#0381fe] text-white",
    },
    {
      id: "presets",
      title: "استودیو الگوها و پرامپت‌ها",
      subtitle: "مدیریت مهندسی پرامپت سیستمی",
      href: "/admin/presets",
      icon: FileCode2,
      badge: "۱۲ الگو",
      accent: "bg-[#7122fa] text-white",
    },
    {
      id: "runs",
      title: "رصدخانه فرایندها",
      subtitle: "لاگ‌های زنده و تحلیل عملکرد",
      href: "/admin/ai/runs",
      icon: Activity,
      badge: "پایش فعال",
      accent: "bg-[#00c9a7] text-white",
    },
    {
      id: "models",
      title: "ماتریس مدل‌ها و روتر",
      subtitle: "تخصیص مدل به هر وظیفه",
      href: "/admin/settings/models",
      icon: Server,
      badge: "۴ ارائه‌دهنده",
      accent: "bg-[#ff647c] text-white",
    },
    {
      id: "memory",
      title: "حافظه برند و پایگاه RAG",
      subtitle: "بانک دانش و وکتورهای معنایی",
      href: "/admin/memory",
      icon: Brain,
      badge: "۲,۳۴۰ قطعه",
      accent: "bg-[#0381fe] text-white",
    },
    {
      id: "intelligence",
      title: "هوش و استراتژی سئو",
      subtitle: "گراف دانش و تحلیل کلمات",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      badge: "گراف روابط",
      accent: "bg-[#7122fa] text-white",
    },
    {
      id: "mcp",
      title: "سرورها و ابزارهای MCP",
      subtitle: "یکپارچه‌سازی ابزارهای خارجی",
      href: "/admin/settings/mcp",
      icon: Wrench,
      badge: "۳ سرور",
      accent: "bg-[#00c9a7] text-white",
    },
    {
      id: "chat",
      title: "دستیار چندمنظوره AI",
      subtitle: "مکالمه زنده و ساخت سند",
      href: "/chat",
      icon: MessageSquare,
      badge: "Agent Chat",
      accent: "bg-[#ff647c] text-white",
    },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 font-sans" dir="rtl">
      {/* Samsung One UI Style Top Header (Rounded & Focused) */}
      <div className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              Galaxy AI Experience • Samsung One UI
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
              مرکز مدیریت هوش مصنوعی جهت
            </h1>
            <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
              دسترسی سریع و طراحی متمرکز بر لمس برای ۸ ماژول هوش مصنوعی، ورکرها و پایپ‌لاین‌های اختصاصی.
            </p>
          </div>

          <div className="flex gap-3 shrink-0">
            <Link href="/admin/planner">
              <button className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>پلنر محتوا</span>
              </button>
            </Link>
            <Link href="/chat">
              <button className="px-5 py-3 rounded-[24px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold border border-border transition flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                <span>گفتگو با ایجنت</span>
              </button>
            </Link>
          </div>
        </div>

        {/* Samsung Large Curved Status Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-border/50">
          {[
            { label: "نرخ اجرای موفق", val: "۹۸.۵٪", icon: Activity, color: "text-[#00c9a7]" },
            { label: "حجم پردازش توکن", val: "۴.۸M", icon: Cpu, color: "text-[#0381fe]" },
            { label: "پایپ‌لاین‌های در صف", val: "۵ تسک", icon: Zap, color: "text-[#ff647c]" },
            { label: "مدل‌های آماده", val: "۴ موتور", icon: Server, color: "text-[#7122fa]" },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="p-4 rounded-[20px] bg-background border border-border/40 space-y-1">
                <div className="flex items-center gap-2">
                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                  <span className="text-[11px] text-muted-foreground font-medium">{item.label}</span>
                </div>
                <div className="text-xl font-bold tracking-tight">{item.val}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 8 Samsung Squircle Cards (One UI Grid) */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-foreground px-2">ماژول‌های هوشمند One UI</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.id} href={item.href} className="group block">
                <div className="h-full rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#0381fe]/60 transition duration-200 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`p-4 rounded-[22px] ${item.accent} shadow-xs`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-muted text-foreground border border-border/60">
                        {item.badge}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-foreground group-hover:text-[#0381fe] transition">
                        {item.title}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-bold text-[#0381fe]">
                    <span>مشاهده ماژول</span>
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
