"use client";

import React from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Layers,
  ChevronLeft,
  ArrowUpRight,
  ShieldCheck,
  Database,
} from "lucide-react";

export default function ShadcnAIDashboard() {
  const modules = [
    {
      id: "planner",
      title: "پلنر و تقویم تولید خودکار محتوا",
      description: "برنامه‌ریزی استراتژیک تقویم، زمان‌بندی مقالات و اجرای خودکار خط لوله تولید محتوا.",
      href: "/admin/planner",
      icon: Calendar,
      badge: "۵ وظیفه در صف",
      badgeVariant: "default" as const,
    },
    {
      id: "presets",
      title: "استودیو الگوها و مهندسی پرامپت",
      description: "مدیریت و نسخه‌بندی پرامپت‌های سیستمی تمام مراحل، تست زنده و تنظیم متغیرهای هوش مصنوعی.",
      href: "/admin/presets",
      icon: FileCode2,
      badge: "۱۲ الگوی فعال",
      badgeVariant: "secondary" as const,
    },
    {
      id: "runs",
      title: "رصدخانه فرایندها و لاگ‌های زنده",
      description: "پایش لحظه‌ای فرایندهای در حال اجرا، بررسی گام‌به‌گام مراحل ۱۲ گانه، مصرف توکن‌ها و هزینه‌ها.",
      href: "/admin/ai/runs",
      icon: Activity,
      badge: "مانیتورینگ و تله‌متری",
      badgeVariant: "outline" as const,
    },
    {
      id: "models",
      title: "ماتریس مدل‌ها و مسیریابی وظایف",
      description: "پیکربندی ارائه‌دهندگان (OpenRouter, OpenAI, Claude, Gemini, DeepSeek) و مسیریابی هوشمند.",
      href: "/admin/settings/models",
      icon: Server,
      badge: "۴ ارائه‌دهنده متصل",
      badgeVariant: "secondary" as const,
    },
    {
      id: "memory",
      title: "حافظه برند و پایگاه دانش RAG",
      description: "مدیریت حقایق سازمان، قوانین نگارش برند، مستندات مرجع و ذخیره‌سازی بردارهای معنایی.",
      href: "/admin/memory",
      icon: Brain,
      badge: "دیتابیس معنایی وکتور",
      badgeVariant: "outline" as const,
    },
    {
      id: "intelligence",
      title: "هوش و استراتژی سئوی محتوا",
      description: "تحلیل موضوعات دارای پتانسیل، گراف روابط موجودیت‌ها، نرخ تبدیل و سنجش کیفیت مقالات.",
      href: "/admin/blog/intelligence",
      icon: TrendingUp,
      badge: "گراف دانش و رتبه‌بندی",
      badgeVariant: "secondary" as const,
    },
    {
      id: "mcp",
      title: "سرورها و ابزارهای پروتکل MCP",
      description: "یکپارچه‌سازی پروتکل زمینه مدل (Model Context Protocol) برای اتصال ابزارهای اختصاصی.",
      href: "/admin/settings/mcp",
      icon: Wrench,
      badge: "پروتکل زمینه مدل",
      badgeVariant: "outline" as const,
    },
    {
      id: "chat",
      title: "دستیار تعاملی هوش مصنوعی",
      description: "محیط مکالمه چندوجهی، ساخت مستقیم آرتیفکت‌ها، ایده‌پردازی محتوا و مشاوره با Agent.",
      href: "/chat",
      icon: MessageSquare,
      badge: "مکالمه زنده و کانتکس",
      badgeVariant: "default" as const,
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 font-sans" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">مرکز هوش مصنوعی و خودکارسازی</h1>
            <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary border-primary/20">
              <Sparkles className="w-3 h-3" /> Jahat AI Hub
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            دسترسی به ۸ ماژول هسته هوش مصنوعی، رصدخانه فرایندها و مدیریت ابزارها.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/planner">
            <Button size="sm" className="gap-1.5 text-xs shadow-xs">
              <Calendar className="w-3.5 h-3.5" />
              ورود به پلنر محتوا
            </Button>
          </Link>
          <Link href="/chat">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <MessageSquare className="w-3.5 h-3.5" />
              محیط گفتگو با ایجنت
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">فرایندهای فعال / کل</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۱,۴۲۰</div>
            <p className="text-xs text-emerald-600 font-medium mt-1">
              ۹۸.۴٪ نرخ اجرای موفق
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">مصرف کل توکن‌ها</CardTitle>
            <Cpu className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۴.۸M</div>
            <p className="text-xs text-muted-foreground mt-1 font-mono">
              هزینه تقریبی: ~$۹.۶۰
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">وظایف در صف پلنر</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۵ وظیفه</div>
            <p className="text-xs text-muted-foreground mt-1">
              ۲ مورد در حال نگارش خودکار
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">پایگاه وکتور معنایی</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۲,۳۴۰ تکه</div>
            <p className="text-xs text-muted-foreground mt-1 font-mono">
              pgvector: HNSW Cosine
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 8 Core Shadcn Grid Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">ماژول‌های ۸ گانه هوش مصنوعی</h2>
          <span className="text-xs text-muted-foreground">جهت مدیریت و سفارشی‌سازی ابزارها کلیک کنید</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.id} href={mod.href} className="group block h-full">
                <Card className="h-full flex flex-col justify-between transition-all duration-200 group-hover:border-primary/50 group-hover:shadow-md">
                  <CardHeader className="space-y-3 pb-3">
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                        <Icon className="w-5 h-5" />
                      </div>
                      <Badge variant={mod.badgeVariant} className="text-[10px] px-2 py-0.5">
                        {mod.badge}
                      </Badge>
                    </div>
                    <CardTitle className="text-base group-hover:text-primary transition">
                      {mod.title}
                    </CardTitle>
                    <CardDescription className="text-xs leading-relaxed line-clamp-2">
                      {mod.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="pt-0 mt-auto">
                    <div className="pt-3 border-t flex items-center justify-between text-xs font-medium text-muted-foreground group-hover:text-primary transition">
                      <span>ورود به بخش</span>
                      <ArrowUpRight className="w-4 h-4 transition transform group-hover:translate-x-[-2px] group-hover:translate-y-[-2px]" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
