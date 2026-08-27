"use client";

import React, { useState } from "react";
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
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Play,
  Database,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface AIDashboardProps {
  initialData: {
    stats: {
      totalRuns: number;
      succeededRuns: number;
      runningRuns: number;
      failedRuns: number;
      successRate: number;
      totalTokens: number;
      totalEstimatedCost: number;
      scheduledPostsCount: number;
      scheduledGeneratingCount: number;
      scheduledPendingCount: number;
      promptPresetsCount: number;
      mcpServersCount: number;
      activeMcpServersCount: number;
      brandMemoriesCount: number;
      modelConfigsCount: number;
      activeProvidersCount: number;
    };
    recentRuns: Array<{
      id: string;
      type: string;
      triggerSource: string;
      status: string;
      currentStepKey: string | null;
      progressPercent: number;
      topic: string;
      title: string | null;
      startedAt: string | null;
      completedAt: string | null;
      inputTokens: number;
      outputTokens: number;
      totalCost: number;
      createdAt: string;
    }>;
    userRole: string;
  };
}

export function AIDashboardClient({ initialData }: AIDashboardProps) {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { stats, recentRuns } = initialData;

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => {
      setIsRefreshing(false);
      toast.success("اطلاعات مرکز هوش مصنوعی بروزرسانی شد");
    }, 600);
  };

  const modules = [
    {
      id: "planner",
      title: "پلنر تولید محتوا",
      subtitle: "برنامه‌ریزی و تقویم خودکار مقالات",
      href: "/admin/planner",
      icon: Calendar,
      badge: `${stats.scheduledPostsCount} وظیفه (${stats.scheduledGeneratingCount} در حال اجرا)`,
      accent: "bg-[#0381fe] text-white",
      highlight: stats.scheduledGeneratingCount > 0,
    },
    {
      id: "presets",
      title: "استودیو الگوها و پرامپت‌ها",
      subtitle: "مهندسی پرامپت‌های ۱۲ گانه و متغیرها",
      href: "/admin/presets",
      icon: FileCode2,
      badge: `${stats.promptPresetsCount} الگوی سیستمی`,
      accent: "bg-[#7122fa] text-white",
      highlight: false,
    },
    {
      id: "runs",
      title: "رصدخانه فرایندها و لاگ‌ها",
      subtitle: "پایش لحظه‌ای مراحل و هزینه‌ها",
      href: "/admin/ai/runs",
      icon: Activity,
      badge: `${stats.runningRuns} در جریان / ${stats.totalRuns} کل`,
      accent: "bg-[#00c9a7] text-white",
      highlight: stats.runningRuns > 0,
    },
    {
      id: "models",
      title: "ماتریس مدل‌ها و روتر",
      subtitle: "تخصیص مدل به وظایف و فال‌بک‌ها",
      href: "/admin/settings/models",
      icon: Server,
      badge: `${stats.modelConfigsCount} تسک / ${stats.activeProvidersCount} ارائه‌دهنده`,
      accent: "bg-[#ff647c] text-white",
      highlight: false,
    },
    {
      id: "memory",
      title: "حافظه برند و پایگاه RAG",
      subtitle: "بانک دانش سازمانی و وکتورها",
      href: "/admin/memory",
      icon: Brain,
      badge: `${stats.brandMemoriesCount} قطعه دانش`,
      accent: "bg-[#0381fe] text-white",
      highlight: false,
    },
    {
      id: "intelligence",
      title: "هوش و استراتژی سئو",
      subtitle: "گراف دانش و تحلیل کیفیت محتوا",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      badge: "گراف و ممیزی",
      accent: "bg-[#7122fa] text-white",
      highlight: false,
    },
    {
      id: "mcp",
      title: "سرورها و ابزارهای MCP",
      subtitle: "یکپارچه‌سازی پروتکل زمینه مدل",
      href: "/admin/settings/mcp",
      icon: Wrench,
      badge: `${stats.activeMcpServersCount} از ${stats.mcpServersCount} سرور فعال`,
      accent: "bg-[#00c9a7] text-white",
      highlight: false,
    },
    {
      id: "chat",
      title: "دستیار تعاملی AI Agent",
      subtitle: "مکالمه زنده و ساخت آرتیفکت‌ها",
      href: "/chat",
      icon: MessageSquare,
      badge: "دستیار چندمنظوره",
      accent: "bg-[#ff647c] text-white",
      highlight: false,
    },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 font-sans" dir="rtl">
      {/* Samsung One UI Style Hero Card */}
      <div className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0381fe]/10 text-[#0381fe] text-[11px] font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Samsung One UI Architecture</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
              مرکز مدیریت هوش مصنوعی جهت
            </h1>
            <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
              ۸ ماژول هماهنگ، رصدخانه فرایندهای هوشمند و مدیریت خط لوله‌های خودکارسازی در یک نگاه متمرکز.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-3 rounded-[20px] bg-muted hover:bg-muted/80 text-muted-foreground transition border border-border"
              title="بروزرسانی داده‌ها"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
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
            {
              label: "نرخ اجرای موفق",
              val: `${stats.successRate}%`,
              icon: Activity,
              color: "text-[#00c9a7]",
              sub: `${stats.succeededRuns} از ${stats.totalRuns} اجرا`,
            },
            {
              label: "حجم مصرف توکن‌ها",
              val: stats.totalTokens > 1000000 ? `${(stats.totalTokens / 1000000).toFixed(1)}M` : stats.totalTokens.toLocaleString("fa-IR"),
              icon: Cpu,
              color: "text-[#0381fe]",
              sub: `هزینه: ~$${stats.totalEstimatedCost.toFixed(2)}`,
            },
            {
              label: "وظایف در صف پلنر",
              val: `${stats.scheduledPostsCount} وظیفه`,
              icon: Zap,
              color: "text-[#ff647c]",
              sub: `${stats.scheduledGeneratingCount} در حال پردازش`,
            },
            {
              label: "موتورهای متصل",
              val: `${stats.activeProvidersCount} ارائه‌دهنده`,
              icon: Server,
              color: "text-[#7122fa]",
              sub: `${stats.modelConfigsCount} تسک فعال`,
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="p-4 rounded-[22px] bg-background border border-border/50 space-y-1">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${item.color}`} />
                  <span className="text-[11px] text-muted-foreground font-medium">{item.label}</span>
                </div>
                <div className="text-xl font-bold tracking-tight text-foreground">{item.val}</div>
                <span className="text-[10px] text-muted-foreground block">{item.sub}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 8 Samsung Squircle Cards (One UI Grid) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h2 className="text-base font-bold text-foreground">ماژول‌های ۸ گانه اکوسیستم هوش مصنوعی</h2>
          <span className="text-xs text-muted-foreground">جهت مدیریت و اجرای ابزارها کلیک کنید</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.id} href={item.href} className="group block h-full">
                <div className={`h-full rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#0381fe]/60 transition duration-200 flex flex-col justify-between space-y-5 ${item.highlight ? "ring-2 ring-[#0381fe]/30" : ""}`}>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`p-3.5 rounded-[20px] ${item.accent} shadow-xs`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-muted text-foreground border border-border/60">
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
                    <span>ورود به ماژول</span>
                    <ChevronLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Telemetry & Active Runs */}
      <div className="rounded-[28px] bg-card border border-border/70 p-6 space-y-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground">آخرین فرایندهای پردازش‌شده هوش مصنوعی</h3>
            <p className="text-xs text-muted-foreground">وضعیت زنده اجراها، مراحل ۱۲ گانه و جزئیات توکن‌ها</p>
          </div>
          <Link href="/admin/ai/runs">
            <button className="px-4 py-2 rounded-full bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold border border-border transition flex items-center gap-1.5">
              <span>مشاهده تمام فرایندها</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        </div>

        {recentRuns.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-[20px]">
            هنوز فرایندی ثبت نشده است. از پلنر یا اجرای خودکار برای شروع استفاده نمایید.
          </div>
        ) : (
          <div className="divide-y divide-border/60 border border-border/60 rounded-[20px] overflow-hidden">
            {recentRuns.slice(0, 5).map((run) => (
              <div key={run.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/30 transition">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground">{run.topic}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      run.status === "SUCCEEDED"
                        ? "bg-[#00c9a7]/10 text-[#00c9a7]"
                        : run.status === "RUNNING"
                        ? "bg-[#0381fe]/10 text-[#0381fe] animate-pulse"
                        : "bg-[#ff647c]/10 text-[#ff647c]"
                    }`}>
                      {run.status === "SUCCEEDED" ? "موفق" : run.status === "RUNNING" ? "در حال اجرا" : "ناموفق"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">
                    {run.type} • {run.inputTokens + run.outputTokens} توکن • ${(run.totalCost || 0).toFixed(4)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {run.status === "RUNNING" && (
                    <div className="w-24 h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-[#0381fe] rounded-full" style={{ width: `${run.progressPercent}%` }} />
                    </div>
                  )}
                  <Link href={`/admin/ai/runs/${run.id}`}>
                    <button className="px-3 py-1.5 rounded-full bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold transition">
                      جزئیات
                    </button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
