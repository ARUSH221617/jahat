"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BrainCircuit,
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
  Clock,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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

  // 8 Core AI Modules
  const aiModules = [
    {
      id: "planner",
      title: "پلنر و تقویم تولید خودکار محتوا",
      description: "برنامه‌ریزی استراتژیک تقویم، زمان‌بندی مقالات و اجرای خودکار خط لوله تولید محتوا.",
      href: "/admin/planner",
      icon: Calendar,
      accentColor: "from-blue-500/20 to-cyan-500/20 text-blue-500 border-blue-500/30",
      badgeColor: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900",
      badgeText: `${stats.scheduledPostsCount} وظیفه (${stats.scheduledGeneratingCount} در حال تولید)`,
      actionLabel: "ورود به پلنر محتوا",
      highlight: stats.scheduledGeneratingCount > 0,
    },
    {
      id: "presets",
      title: "استودیو الگوها و مهندسی پرامپت",
      description: "مدیریت و نسخه‌بندی پرامپت‌های سیستمی تمام مراحل، تست زنده و تنظیم متغیرهای هوش مصنوعی.",
      href: "/admin/presets",
      icon: FileCode2,
      accentColor: "from-violet-500/20 to-purple-500/20 text-violet-500 border-violet-500/30",
      badgeColor: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-900",
      badgeText: `${stats.promptPresetsCount} الگوی سیستمی فعال`,
      actionLabel: "استودیو پرامپت و سندباکس",
      highlight: false,
    },
    {
      id: "runs",
      title: "رصدخانه فرایندها و لاگ‌های زنده",
      description: "پایش لحظه‌ای فرایندهای در حال اجرا، بررسی گام‌به‌گام مراحل ۱۲ گانه، مصرف توکن‌ها و هزینه‌ها.",
      href: "/admin/ai/runs",
      icon: Activity,
      accentColor: "from-amber-500/20 to-orange-500/20 text-amber-500 border-amber-500/30",
      badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900",
      badgeText: `${stats.runningRuns} فرایند فعال / ${stats.totalRuns} کل`,
      actionLabel: "مشاهده رصدخانه و لاگ‌ها",
      highlight: stats.runningRuns > 0,
    },
    {
      id: "models",
      title: "ماتریس مدل‌ها و مسیریابی وظایف",
      description: "پیکربندی ارائه‌دهندگان (OpenRouter, OpenAI, Claude, Gemini, DeepSeek) و مسیریابی هوشمند برای هر تسک.",
      href: "/admin/settings/models",
      icon: Server,
      accentColor: "from-emerald-500/20 to-teal-500/20 text-emerald-500 border-emerald-500/30",
      badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900",
      badgeText: `${stats.modelConfigsCount} نگاشت تسک / ${stats.activeProvidersCount} ارائه‌دهنده`,
      actionLabel: "پیکربندی مدل‌ها و ارائه‌دهنده‌ها",
      highlight: false,
    },
    {
      id: "memory",
      title: "حافظه برند و پایگاه دانش RAG",
      description: "مدیریت حقایق سازمان، قوانین نگارش برند، مستندات مرجع و ذخیره‌سازی بردارهای معنایی.",
      href: "/admin/memory",
      icon: Brain,
      accentColor: "from-pink-500/20 to-rose-500/20 text-pink-500 border-pink-500/30",
      badgeColor: "bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-900",
      badgeText: `${stats.brandMemoriesCount} قطعه دانش برند`,
      actionLabel: "مدیریت پایگاه دانش و حافظه",
      highlight: false,
    },
    {
      id: "intelligence",
      title: "هوش و استراتژی سئوی محتوا",
      description: "تحلیل موضوعات دارای پتانسیل، گراف روابط موجودیت‌ها، نرخ تبدیل و سنجش کیفیت مقالات تولیدی.",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      accentColor: "from-indigo-500/20 to-blue-500/20 text-indigo-500 border-indigo-500/30",
      badgeColor: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900",
      badgeText: "گراف دانش و تحلیل رتبه‌بندی",
      actionLabel: "مشاهده گزارش‌های استراتژی",
      highlight: false,
    },
    {
      id: "mcp",
      title: "سرورها و ابزارهای MCP",
      description: "یکپارچه‌سازی پروتکل زمینه مدل (Model Context Protocol) برای اتصال ابزارهای اختصاصی و خارجی.",
      href: "/admin/settings/mcp",
      icon: Wrench,
      accentColor: "from-cyan-500/20 to-sky-500/20 text-cyan-500 border-cyan-500/30",
      badgeColor: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-200 dark:border-cyan-900",
      badgeText: `${stats.activeMcpServersCount} از ${stats.mcpServersCount} سرور فعال`,
      actionLabel: "مدیریت ابزارهای MCP",
      highlight: false,
    },
    {
      id: "chat",
      title: "دستیار تعاملی هوش مصنوعی",
      description: "محیط مکالمه چندوجهی، ساخت مستقیم آرتیفکت‌ها، ایده‌پردازی محتوا و مشاوره مستقیم با Agent.",
      href: "/chat",
      icon: MessageSquare,
      accentColor: "from-fuchsia-500/20 to-purple-500/20 text-fuchsia-500 border-fuchsia-500/30",
      badgeColor: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-200 dark:border-fuchsia-900",
      badgeText: "دستیار چندمنظوره زنده",
      actionLabel: "ورود به چت هوش مصنوعی",
      highlight: false,
    },
  ];

  // 12-Step Pipeline Architecture Blueprint
  const pipelineSteps = [
    { key: "editorial_planning", name: "برنامه‌ریزی و استراتژی", icon: Calendar },
    { key: "search_intent", name: "تحلیل قصد کاربر", icon: TrendingUp },
    { key: "cannibalization", name: "بررسی هم‌پوشانی", icon: Layers },
    { key: "research", name: "تحقیق عمیق وب", icon: Zap },
    { key: "outline", name: "معماری سرفصل‌ها", icon: FileCode2 },
    { key: "content_expansion", name: "نگارش MDX عمیق", icon: Sparkles },
    { key: "fact_check", name: "راستی‌آزمایی حقایق", icon: ShieldCheck },
    { key: "entity_extraction", name: "استخراج گراف دانش", icon: BrainCircuit },
    { key: "smart_mention", name: "لینک‌سازی هوشمند", icon: Database },
    { key: "quality_evaluation", name: "ممیزی کیفیت و سئو", icon: Activity },
    { key: "visual_enhancement", name: "تولید تصویر شاخص", icon: Sliders },
    { key: "post_action", name: "پیش‌نویس و انتشار", icon: CheckCircle2 },
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-8 min-h-screen bg-gradient-to-b from-background via-background/95 to-muted/20" dir="rtl">
      {/* Top Banner & Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-6 border-b border-border/60">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-primary/20 via-primary/10 to-violet-500/20 text-primary border border-primary/20 shadow-sm">
              <BrainCircuit className="w-7 h-7 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-l from-foreground via-foreground/90 to-primary bg-clip-text text-transparent">
                مرکز هوش مصنوعی و خودکارسازی
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                مرکز یکپارچه مدیریت مدل‌ها، برنامه‌ریزی خودکار محتوا، استودیو پرامپت‌ها و رصدخانه فرایندها
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-2 h-9 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            تازه‌سازی وضعیت
          </Button>

          <Link href="/admin/planner">
            <Button size="sm" variant="secondary" className="gap-2 h-9 text-xs">
              <Plus className="w-3.5 h-3.5" />
              تولید محتوای جدید
            </Button>
          </Link>

          <Link href="/chat">
            <Button size="sm" className="gap-2 h-9 text-xs shadow-md shadow-primary/20 bg-gradient-to-l from-primary to-violet-600 hover:from-primary/90 hover:to-violet-700">
              <Bot className="w-4 h-4" />
              دستیار چت زنده
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pipeline Health */}
        <Card className="relative overflow-hidden border-border/60 bg-card/60 backdrop-blur-sm hover:border-primary/40 transition-all duration-300 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">
              وضعیت خط لوله خودکار
            </CardTitle>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Zap className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black font-mono tracking-tight">
                {stats.runningRuns > 0 ? "در حال پردازش" : "آماده به کار"}
              </span>
              <Badge variant="outline" className={`text-[11px] gap-1 ${stats.runningRuns > 0 ? "bg-amber-500/10 text-amber-600 border-amber-200 animate-pulse" : "bg-emerald-500/10 text-emerald-600 border-emerald-200"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${stats.runningRuns > 0 ? "bg-amber-500 animate-ping" : "bg-emerald-500"}`} />
                {stats.runningRuns > 0 ? `${stats.runningRuns} تسک فعال` : "سالم و پایدار"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.succeededRuns} تولید موفق از مجموع {stats.totalRuns} فرایند
            </p>
          </CardContent>
        </Card>

        {/* Success Rate */}
        <Card className="relative overflow-hidden border-border/60 bg-card/60 backdrop-blur-sm hover:border-primary/40 transition-all duration-300 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">
              نرخ موفقیت فرایندها
            </CardTitle>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black font-mono tracking-tight text-blue-600 dark:text-blue-400">
                {stats.successRate}%
              </span>
              <Badge variant="outline" className="text-[11px] bg-blue-500/10 text-blue-600 border-blue-200 font-mono">
                {stats.failedRuns} خطا
              </Badge>
            </div>
            <Progress value={stats.successRate} className="h-1.5 bg-muted" />
          </CardContent>
        </Card>

        {/* Scheduled Tasks in Flight */}
        <Card className="relative overflow-hidden border-border/60 bg-card/60 backdrop-blur-sm hover:border-primary/40 transition-all duration-300 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">
              تقویم و پلنر محتوا
            </CardTitle>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-500">
              <Calendar className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black font-mono tracking-tight">
                {stats.scheduledPostsCount}
              </span>
              <Badge variant="outline" className="text-[11px] bg-purple-500/10 text-purple-600 border-purple-200">
                {stats.scheduledPendingCount} در صف انتظار
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.scheduledGeneratingCount > 0 ? (
                <span className="text-amber-600 font-medium">⚡ {stats.scheduledGeneratingCount} تسک در حال تولید زنده</span>
              ) : (
                "آماده اجرای زمان‌بندی‌های بعدی"
              )}
            </p>
          </CardContent>
        </Card>

        {/* Tokens & Providers */}
        <Card className="relative overflow-hidden border-border/60 bg-card/60 backdrop-blur-sm hover:border-primary/40 transition-all duration-300 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">
              مدل‌ها و ابزارهای متصل
            </CardTitle>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500">
              <Cpu className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-black font-mono tracking-tight">
                {stats.modelConfigsCount}
              </span>
              <Badge variant="outline" className="text-[11px] bg-cyan-500/10 text-cyan-600 border-cyan-200">
                {stats.activeMcpServersCount} سرور MCP فعال
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.brandMemoriesCount} سند دانش برند در RAG
            </p>
          </CardContent>
        </Card>
      </div>

      {/* AI Subsystems & Modules Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              ماژول‌ها و ابزارهای هوش مصنوعی
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              دسترسی یکپارچه به تمامی بخش‌های تخصصی، تنظیمات و اتوماسیون‌های هوش مصنوعی
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {aiModules.map((module) => {
            const Icon = module.icon;
            return (
              <Link key={module.id} href={module.href} className="group">
                <Card className={`h-full flex flex-col justify-between border-border/70 bg-card/60 backdrop-blur-sm hover:bg-card hover:border-primary/50 hover:shadow-lg transition-all duration-300 ${module.highlight ? "ring-1 ring-primary/40 border-primary/40 bg-primary/5" : ""}`}>
                  <CardHeader className="p-5 pb-3">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className={`p-2.5 rounded-2xl bg-gradient-to-tr ${module.accentColor} border transition-transform duration-300 group-hover:scale-110`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <Badge variant="outline" className={`text-[11px] px-2 py-0.5 font-medium ${module.badgeColor}`}>
                        {module.badgeText}
                      </Badge>
                    </div>
                    <CardTitle className="text-sm font-bold group-hover:text-primary transition-colors">
                      {module.title}
                    </CardTitle>
                    <CardDescription className="text-xs line-clamp-2 mt-1 leading-relaxed text-muted-foreground">
                      {module.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="p-5 pt-0">
                    <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-semibold text-primary group-hover:underline">
                      <span>{module.actionLabel}</span>
                      <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 12-Step Automated Pipeline Visualization */}
      <Card className="border-border/60 bg-card/40 backdrop-blur-sm overflow-hidden">
        <CardHeader className="p-5 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold">معماری خط لوله ۱۲ گانه تولید هوشمند محتوا</CardTitle>
                <CardDescription className="text-xs">جریان اجرای خودکار از استراتژی تا نگارش عمیق MDX و ممیزی سئو</CardDescription>
              </div>
            </div>
            <Link href="/admin/presets">
              <Button variant="ghost" size="sm" className="text-xs gap-1.5 h-8">
                پیکربندی پرامپت گام‌ها
                <ArrowLeft className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {pipelineSteps.map((step, idx) => {
              const StepIcon = step.icon;
              return (
                <div
                  key={step.key}
                  className="p-2.5 rounded-xl bg-background/80 border border-border/60 hover:border-primary/40 transition-colors flex items-center gap-2.5 text-right"
                >
                  <div className="w-6 h-6 rounded-lg bg-muted flex items-center justify-center text-[11px] font-mono font-bold text-muted-foreground shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate text-foreground">{step.name}</p>
                    <p className="text-[10px] font-mono text-muted-foreground truncate">{step.key}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recent AI Runs & Activity Feed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <Activity className="w-5 h-5 text-amber-500" />
              آخرین فرایندهای پردازش و اجرای هوش مصنوعی
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              وضعیت آخرین چرخه‌های تولید، زمان اجرا و هزینه‌های تخمینی
            </p>
          </div>
          <Link href="/admin/ai/runs">
            <Button variant="outline" size="sm" className="text-xs gap-1.5 h-8">
              مشاهده همه لاگ‌ها
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {recentRuns.length === 0 ? (
          <Card className="p-8 text-center bg-card/40 border-dashed">
            <Bot className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold text-muted-foreground">تاکنون هیچ فرایندی ثبت نشده است</p>
            <p className="text-xs text-muted-foreground mt-1">با ایجاد وظیفه در پلنر، چرخه‌های هوش مصنوعی فعال خواهند شد.</p>
            <Link href="/admin/planner" className="inline-block mt-4">
              <Button size="sm" variant="secondary" className="text-xs gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                ایجاد اولین وظیفه محتوایی
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recentRuns.map((run) => (
              <Link key={run.id} href={`/admin/ai/runs/${run.id}`} className="group">
                <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/60 hover:border-primary/40 hover:shadow-md transition-all duration-200">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate group-hover:text-primary transition-colors">
                        {run.topic}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono truncate mt-0.5">
                        کد رهگیری: {run.id.slice(0, 8)}...
                      </p>
                    </div>
                    {run.status === "SUCCEEDED" && (
                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-200 shrink-0">
                        تکمیل شد
                      </Badge>
                    )}
                    {run.status === "RUNNING" && (
                      <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-200 animate-pulse shrink-0">
                        در حال اجرا
                      </Badge>
                    )}
                    {run.status === "FAILED" && (
                      <Badge variant="outline" className="text-[10px] bg-rose-500/10 text-rose-600 border-rose-200 shrink-0">
                        خطا
                      </Badge>
                    )}
                    {run.status === "QUEUED" && (
                      <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-600 border-blue-200 shrink-0">
                        در صف
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-1.5 my-3">
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>پیشرفت گام‌ها:</span>
                      <span className="font-mono">{run.progressPercent}%</span>
                    </div>
                    <Progress value={run.progressPercent} className="h-1 bg-muted" />
                  </div>

                  <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                    <span>{new Date(run.createdAt).toLocaleDateString("fa-IR")}</span>
                    <span>{run.inputTokens + run.outputTokens > 0 ? `${(run.inputTokens + run.outputTokens).toLocaleString("fa-IR")} توکن` : "—"}</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
