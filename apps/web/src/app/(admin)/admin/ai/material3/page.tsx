"use client";

import { useState } from "react";
import {
  Sparkles,
  Bot,
  Cpu,
  BrainCircuit,
  Zap,
  Activity,
  Layers,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Send,
  RefreshCw,
  Search,
  BookOpen,
  ArrowUpRight,
  TrendingUp,
} from "lucide-react";

export default function Material3AIDashboard() {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans" dir="rtl">
      {/* Top Banner (M3 Expressive Card) */}
      <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-r from-[#e8def8] via-[#f3edf7] to-[#d0bcff] dark:from-[#381e72] dark:via-[#4f378b] dark:to-[#21005d] p-8 text-[#1d192b] dark:text-[#e6e0e9] shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6750a4]/10 dark:bg-[#d0bcff]/20 text-[#6750a4] dark:text-[#d0bcff] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>مرکز کنترل نسل ۳ هوش مصنوعی (Material You)</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">داشبورد هوشمند جهت AI</h1>
            <p className="text-sm opacity-80 leading-relaxed">
              پایش بلادرنگ مدل‌های زبانی، زنجیره‌های RAG، مصرف توکن‌ها و تولید خودکار محتوای وبلاگ و آزمون‌ها.
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <button className="px-5 py-2.5 rounded-full bg-[#6750a4] hover:bg-[#5b4497] text-white text-sm font-medium transition shadow-md flex items-center gap-2">
              <Zap className="w-4 h-4" />
              <span>اجرای پایپ‌لاین فوری</span>
            </button>
            <button className="px-5 py-2.5 rounded-full bg-[#e8def8] dark:bg-[#4f378b] text-[#6750a4] dark:text-[#d0bcff] hover:opacity-90 text-sm font-medium transition">
              تنظیمات مدل‌ها
            </button>
          </div>
        </div>
      </div>

      {/* M3 Segmented / Tonal Navigation Tabs */}
      <div className="flex gap-2 p-1.5 rounded-full bg-[#ece6f0] dark:bg-[#2b2930] w-fit">
        {[
          { id: "overview", label: "نمای کلی و وضعیت", icon: Activity },
          { id: "agents", label: "ایجنت‌ها و ورکرها", icon: Bot },
          { id: "rag", label: "حافظه و RAG", icon: BrainCircuit },
          { id: "logs", label: "رویدادها و مانیتورینگ", icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold transition-all ${
                isActive
                  ? "bg-[#6750a4] text-white shadow-sm"
                  : "text-[#49454f] dark:text-[#cac4d0] hover:bg-black/5 dark:hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* M3 Metric Cards with Soft Pill Badges */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        {[
          { title: "درخواست‌های امروز", value: "۱۴,۸۵۰", change: "+۱۸.۲٪", color: "bg-[#e8def8] text-[#6750a4] dark:bg-[#4f378b] dark:text-[#d0bcff]", icon: Cpu },
          { title: "مصرف توکن کل", value: "۲.۴M", change: "در محدوده امن", color: "bg-[#d7f5dd] text-[#146c2e] dark:bg-[#00531a] dark:text-[#75fb8f]", icon: Sparkles },
          { title: "پایپ‌لاین‌های در صف", value: "۶ ورکر", change: "آماده پردازش", color: "bg-[#fff0d4] text-[#8f4e00] dark:bg-[#683600] dark:text-[#ffdcbe]", icon: Layers },
          { title: "میانگین زمان پاسخ", value: "۴۲۰ms", change: "بهینه", color: "bg-[#e0f3ff] text-[#006399] dark:bg-[#004b75] dark:text-[#97cbff]", icon: TrendingUp },
        ].map((m, i) => {
          const Icon = m.icon;
          return (
            <div
              key={i}
              className="rounded-[28px] bg-card border border-border/40 p-6 flex flex-col justify-between shadow-xs transition hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">{m.title}</span>
                <div className={`p-2.5 rounded-full ${m.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-2xl font-bold tracking-tight">{m.value}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {m.change}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Agents & Workers (M3 Elevated Container) */}
        <div className="lg:col-span-2 rounded-[32px] bg-card border border-border/40 p-6 space-y-6 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">ورکرهای فعال ایجنت‌های هوش مصنوعی</h2>
              <p className="text-xs text-muted-foreground">وضعیت پردازش سرویس‌ها در BullMQ و LLM Router</p>
            </div>
            <button className="p-2 rounded-full hover:bg-muted text-muted-foreground">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {[
              { name: "تولید خودکار وبلاگ (Blog Auto-Draft)", queue: "ai.blog.write", status: "در حال پردازش", model: "GPT-4o", health: "سبز", active: 2 },
              { name: "تحلیل آزمون و تصحیح هوشمند (Exam AI)", queue: "ai.exam.analyze", status: "آماده به کار", model: "Claude 3.5 Sonnet", health: "سبز", active: 0 },
              { name: "دستیار و مدرس هوشمند (AI Tutor Stream)", queue: "ai.tutor.stream", status: "فعال", model: "DeepSeek R1", health: "سبز", active: 5 },
              { name: "استخراج و بردارسازی RAG (Embeddings)", queue: "ai.embeddings.sync", status: "پایدار", model: "text-embedding-3", health: "سبز", active: 1 },
            ].map((worker, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-4 rounded-[20px] bg-muted/40 hover:bg-muted/70 transition border border-border/20"
              >
                <div className="flex items-center gap-3.5">
                  <div className="p-2.5 rounded-2xl bg-[#6750a4]/10 text-[#6750a4] dark:bg-[#d0bcff]/20 dark:text-[#d0bcff]">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold">{worker.name}</h4>
                    <span className="text-xs text-muted-foreground font-mono">{worker.queue} • {worker.model}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                    {worker.status}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {worker.active} پردازش همزمان
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* M3 Quick Actions & RAG Knowledge Search */}
        <div className="rounded-[32px] bg-card border border-border/40 p-6 space-y-6 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-[#6750a4]" />
              <span>جستجو در دانش RAG و وکتورها</span>
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              تست بلادرنگ شباهت کسینوسی در پایگاه داده pgvector جهت یافتن بخش‌های مرتبط دوره‌ها.
            </p>

            <div className="relative">
              <input
                type="text"
                placeholder="عبارت جستجوی معنایی..."
                className="w-full pl-4 pr-10 py-3 rounded-full bg-muted/50 border border-border/40 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#6750a4]"
              />
              <Search className="w-4 h-4 absolute right-3.5 top-3.5 text-muted-foreground" />
            </div>

            <div className="p-4 rounded-[24px] bg-[#f7f2fa] dark:bg-[#211f26] border border-border/30 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground">وکتورهای ثبت شده</span>
                <span className="font-mono font-bold">۲,۳40 تکه</span>
              </div>
              <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-[#6750a4] rounded-full w-[78%]" />
              </div>
              <span className="text-[10px] text-muted-foreground block text-left font-mono">pgvector: 1536 dims (Cosine)</span>
            </div>
          </div>

          <button className="w-full py-3 rounded-full bg-[#e8def8] dark:bg-[#4f378b] text-[#6750a4] dark:text-[#d0bcff] font-semibold text-xs transition hover:opacity-90">
            مشاهده جزییات دیتابیس معنایی
          </button>
        </div>
      </div>
    </div>
  );
}
