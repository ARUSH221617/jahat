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
  ArrowUpRight,
  Sparkles,
  Zap,
} from "lucide-react";

export default function MinimalAIDashboard() {
  const modules = [
    {
      index: "01",
      code: "PLANNER",
      title: "پلنر و تقویم تولید خودکار محتوا",
      desc: "برنامه‌ریزی استراتژیک تقویم، زمان‌بندی مقالات و خط لوله تولید خودکار.",
      href: "/admin/planner",
      status: "ACTIVE",
      metrics: "5 SCHEDULED",
    },
    {
      index: "02",
      code: "PRESETS",
      title: "استودیو الگوها و مهندسی پرامپت",
      desc: "مدیریت پرامپت‌های سیستمی تمام مراحل ۱۲ گانه و تست متغیرها.",
      href: "/admin/presets",
      status: "STABLE",
      metrics: "12 TEMPLATES",
    },
    {
      index: "03",
      code: "RUNS",
      title: "رصدخانه فرایندها و مانیتورینگ لاگ‌ها",
      desc: "پایش لحظه‌ای فرایندها، گام‌به‌گام مراحل، مصرف توکن‌ها و هزینه‌ها.",
      href: "/admin/ai/runs",
      status: "ONLINE",
      metrics: "1,420 RUNS",
    },
    {
      index: "04",
      code: "MODELS",
      title: "ماتریس مدل‌ها و مسیریابی وظایف",
      desc: "پیکربندی ارائه‌دهندگان (OpenRouter, OpenAI, Claude, DeepSeek) برای هر تسک.",
      href: "/admin/settings/models",
      status: "ONLINE",
      metrics: "4 PROVIDERS",
    },
    {
      index: "05",
      code: "MEMORY",
      title: "حافظه برند و پایگاه دانش RAG",
      desc: "مدیریت حقایق سازمان، قوانین نگارش برند و دیتابیس وکتور pgvector.",
      href: "/admin/memory",
      status: "SYNCED",
      metrics: "2,340 CHUNKS",
    },
    {
      index: "06",
      code: "INTEL",
      title: "هوش و استراتژی سئوی مقالات",
      desc: "تحلیل موضوعات دارای پتانسیل، گراف موجودیت‌ها و ممیزی کیفیت.",
      href: "/admin/blog/intelligence",
      status: "READY",
      metrics: "GRAPH ACTIVE",
    },
    {
      index: "07",
      code: "MCP",
      title: "سرورها و ابزارهای پروتکل MCP",
      desc: "یکپارچه‌سازی پروتکل زمینه مدل برای اتصال ابزارهای داخلی و خارجی.",
      href: "/admin/settings/mcp",
      status: "READY",
      metrics: "3 SERVERS",
    },
    {
      index: "08",
      code: "AGENT",
      title: "دستیار تعاملی AI Chat & Artifacts",
      desc: "محیط مکالمه چندوجهی، ساخت مستقیم آرتیفکت‌ها و ایده‌پردازی زنده.",
      href: "/chat",
      status: "READY",
      metrics: "LIVE STREAM",
    },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-12 font-mono text-xs" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <span className="text-[10px] text-muted-foreground uppercase tracking-widest">// AI SYSTEM KERNEL DIRECTORY</span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground font-sans">مرکز هدایت هوش مصنوعی جهت</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/planner">
            <button className="px-3 py-1.5 bg-foreground text-background rounded hover:opacity-90 font-sans text-xs font-semibold">
              + ورود به پلنر
            </button>
          </Link>
          <Link href="/chat">
            <button className="px-3 py-1.5 border border-border rounded hover:bg-muted font-sans text-xs">
              محیط چت ایجنت
            </button>
          </Link>
        </div>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border border-border">
        {[
          { label: "MODULES_COUNT", val: "08 UNITS", status: "READY" },
          { label: "TOKEN_VOLUME", val: "4.8M TOKENS", status: "MONTHLY" },
          { label: "PIPELINE_STAGES", val: "12 STEPS", status: "OPTIMIZED" },
          { label: "SYSTEM_HEALTH", val: "99.98%", status: "NORMAL" },
        ].map((m, i) => (
          <div key={i} className="bg-background p-5 space-y-1">
            <span className="text-[10px] text-muted-foreground block">{m.label}</span>
            <div className="text-xl font-bold tracking-tight">{m.val}</div>
            <div className="text-[10px] text-emerald-600 font-semibold">{m.status}</div>
          </div>
        ))}
      </div>

      {/* 8 Core Modules List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-bold uppercase tracking-wider text-muted-foreground font-sans">
            فهرست ۸ ماژول هسته هوش مصنوعی
          </span>
          <span className="text-[10px] text-muted-foreground">SELECT MODULE TO EXECUTE</span>
        </div>

        <div className="divide-y divide-border border border-border">
          {modules.map((item) => (
            <Link
              key={item.index}
              href={item.href}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/40 transition group block"
            >
              <div className="flex items-start md:items-center gap-4">
                <span className="text-muted-foreground text-xs font-mono">{item.index}</span>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground font-sans text-sm group-hover:text-primary transition">
                      {item.title}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/60 font-mono">
                      {item.code}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0 text-left">
                <div className="text-[10px] text-muted-foreground font-mono">
                  {item.metrics}
                </div>
                <div className="px-2 py-0.5 rounded bg-muted text-[10px] font-bold text-foreground">
                  {item.status}
                </div>
                <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
