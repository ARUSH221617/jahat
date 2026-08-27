"use client";

import { useState } from "react";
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Bot,
  Brain,
  Cpu,
  Layers,
  Sparkles,
  Zap,
  Activity,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
  SlidersHorizontal,
  ArrowUpRight,
  Database,
  Search,
} from "lucide-react";
import Link from "next/link";

export default function ShadcnAIDashboard() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 font-sans" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">مرکز هوش مصنوعی و خودکارسازی</h1>
            <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary border-primary/20">
              <Sparkles className="w-3 h-3" /> v2 AI Service
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            مدیریت ایجنت‌ها، صف‌های BullMQ، بردارسازی RAG و پایپ‌لاین‌های چند مدله.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/settings/models">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              ماتریس مدل‌ها
            </Button>
          </Link>
          <Button size="sm" className="gap-1.5 text-xs shadow-xs">
            <Zap className="w-3.5 h-3.5" />
            اجرای پایپ‌لاین دستی
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">درخواست‌های امروز</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۱۴,۸۵۰</div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 text-emerald-600 font-medium">
              <TrendingUp className="w-3 h-3" /> ۱۸.۲٪+ نسبت به دیروز
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">مصرف توکن کل</CardTitle>
            <Cpu className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۲,۴۱۹,۸۰۰</div>
            <p className="text-xs text-muted-foreground mt-1 font-mono">
              هزینه تقریبی: ~$۴.۸۰
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">ورکرهای صف (BullMQ)</CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۵ صف فعال</div>
            <p className="text-xs text-emerald-600 font-medium mt-1">
              ۰ خطا در ۲۴ ساعت گذشته
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">تکه‌های وکتور RAG</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">۲,۳۴۰ تکه</div>
            <p className="text-xs text-muted-foreground mt-1 font-mono">
              pgvector: HNSW Index
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="pipelines" className="space-y-6">
        <TabsList className="bg-muted/60 p-1">
          <TabsTrigger value="pipelines" className="gap-1.5 text-xs">
            <Bot className="w-3.5 h-3.5" />
            پایپ‌لاین‌ها و ایجنت‌ها
          </TabsTrigger>
          <TabsTrigger value="rag" className="gap-1.5 text-xs">
            <Brain className="w-3.5 h-3.5" />
            دانشگاه RAG و وکتورها
          </TabsTrigger>
          <TabsTrigger value="circuit" className="gap-1.5 text-xs">
            <Zap className="w-3.5 h-3.5" />
            سرکیت بریکر و فال‌بک‌ها
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pipelines" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold">ورکرهای پردازش هوش مصنوعی</CardTitle>
                <CardDescription>فهرست صف‌های نام‌گذاری شده BullMQ و مدل‌های متصل</CardDescription>
              </div>
              <Button variant="ghost" size="icon">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="divide-y rounded-lg border">
                {[
                  {
                    title: "تولید خودکار وبلاگ و مقاله",
                    queue: "ai.blog.write",
                    model: "GPT-4o (OpenAI)",
                    fallback: "Claude 3.5 Sonnet",
                    status: "در حال پردازش",
                    badge: "success",
                  },
                  {
                    title: "تحلیل آزمون و ارزیابی پاسخ‌ها",
                    queue: "ai.exam.analyze",
                    model: "Claude 3.5 Sonnet",
                    fallback: "DeepSeek R1",
                    status: "آماده به کار",
                    badge: "secondary",
                  },
                  {
                    title: "دستیار و مدرس هوشمند دانشجویان",
                    queue: "ai.tutor.stream",
                    model: "DeepSeek R1",
                    fallback: "GPT-4o",
                    status: "فعال",
                    badge: "success",
                  },
                  {
                    title: "بردارسازی و استخراج دانش دوره‌ها",
                    queue: "ai.embeddings.sync",
                    model: "text-embedding-3-small",
                    fallback: "—",
                    status: "پایدار",
                    badge: "secondary",
                  },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-4 hover:bg-muted/40 transition">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{item.title}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {item.queue}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        مدل اصلی: <span className="font-medium text-foreground">{item.model}</span> • پشتیبان: {item.fallback}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <Badge variant={item.badge === "success" ? "default" : "secondary"}>
                        {item.status}
                      </Badge>
                      <Button variant="ghost" size="sm" className="h-8 px-2">
                        <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rag">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">جستجوی معنایی در پایگاه وکتور (pgvector)</CardTitle>
              <CardDescription>تست استخراج سریع بخش‌های مرتبط دروس از طریق Cosine Similarity</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="جستجوی سوال یا موضوع در کتب و ویدیوها..."
                  className="w-full p-2 text-sm border rounded-md bg-background"
                />
                <Button size="sm">
                  <Search className="w-4 h-4 ml-1.5" />
                  جستجو
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
