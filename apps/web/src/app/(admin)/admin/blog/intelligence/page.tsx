"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  TrendingUp,
  RefreshCw,
  Layers,
  Bot,
  BookOpen,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Cpu,
  BarChart3,
  Network,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Progress } from "@/components/ui/admin/progress";
import { toast } from "sonner";

interface IntelligenceData {
  performance: {
    strongTopics: string[];
    weakTopics: string[];
    highConversionTopics: string[];
    overallAvgCtr: number;
    totalViews: number;
  };
  recentRuns: Array<{
    id: string;
    title: string;
    status: string;
    progressPercent: number;
    totalCost: number;
    createdAt: string;
  }>;
  graph: {
    entitiesCount: number;
    relationsCount: number;
  };
  qualityTrends: {
    avgQuality: number;
    evaluations: Array<{
      overall: number;
      accuracy: number;
      searchIntent: number;
      brandCompliance: number;
      citationQuality: number;
      createdAt: string;
    }>;
  };
  postsCount: number;
}

export default function ContentIntelligencePage() {
  const [data, setData] = useState<IntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingDecay, setRefreshingDecay] = useState(false);

  const fetchIntelligence = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/blog/intelligence");
      if (!res.ok) throw new Error("خطا در دریافت هوش محتوایی");
      const json = await res.json();
      setData(json);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "خطا در بارگذاری داده‌ها");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIntelligence();
  }, [fetchIntelligence]);

  const handleRunDecayScan = async () => {
    setRefreshingDecay(true);
    try {
      const res = await fetch("/api/admin/blog/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ASSESS_DECAY" }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "خطا در اسکن فرسودگی محتوا");
      toast.success(
        `اسکن فرسودگی انجام شد: ${result.assessments?.length || 0} مقاله بررسی گردید.`
      );
      fetchIntelligence();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setRefreshingDecay(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3" dir="rtl">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">در حال پردازش داده‌های هوش محتوایی و گراف دانش...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 p-6 md:p-8 max-w-7xl mx-auto" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">هوش و استراتژی محتوایی (Content Intelligence)</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                بینش‌های آماری عملکرد مقالات، گراف دانش مفاهیم و سیستم تشخیص فرسودگی محتوا
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRunDecayScan}
            disabled={refreshingDecay}
            className="gap-2 border-amber-500/30 text-amber-600 hover:bg-amber-500/10"
          >
            <RefreshCw className={`w-4 h-4 ${refreshingDecay ? "animate-spin" : ""}`} />
            اسکن مقالات قدیمی و فرسوده
          </Button>

          <Link href="/admin/ai/runs">
            <Button size="sm" className="gap-2">
              <Bot className="w-4 h-4" />
              رصدخانه هوش مصنوعی
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">میانگین کیفیت مقالات</p>
              <p className="text-2xl font-bold mt-1 text-primary">{data?.qualityTrends?.avgQuality || 90}/100</p>
            </div>
            <div className="p-3 rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">موجودیت‌های گراف دانش</p>
              <p className="text-2xl font-bold mt-1 text-emerald-500">{data?.graph?.entitiesCount || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Network className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">روابط مفهومی ثبت‌شده</p>
              <p className="text-2xl font-bold mt-1 text-blue-500">{data?.graph?.relationsCount || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
              <Layers className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">مقالات فعال</p>
              <p className="text-2xl font-bold mt-1 text-amber-500">{data?.postsCount || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
              <BookOpen className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Strategic Insights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Performance Feedback */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              موضوعات برتر و با نرخ تبدیل بالا (Planner Feedback)
            </CardTitle>
            <CardDescription>
              بازخورد آماری عملکرد مقالات که مستقیماً به پلنر هوشمند هفتگی تزریق می‌شود
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs font-bold text-muted-foreground mb-2">موضوعات پربازدید و جذاب:</p>
              <div className="flex flex-wrap gap-1.5">
                {data?.performance?.strongTopics?.map((t, i) => (
                  <Badge key={i} variant="secondary" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 py-1">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-border/40">
              <p className="text-xs font-bold text-muted-foreground mb-2">موضوعات با تبدیل بالا به ثبت‌نام دوره:</p>
              <div className="flex flex-wrap gap-1.5">
                {data?.performance?.highConversionTopics?.map((t, i) => (
                  <Badge key={i} variant="secondary" className="bg-primary/10 text-primary border-primary/20 py-1">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quality Matrix Trends */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              روند کیفیت تولیدات اخیر هوش مصنوعی
            </CardTitle>
            <CardDescription>
              میانگین ارزیابی‌های ۱۲ بعدی انجام شده روی مقالات اخیر
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data?.qualityTrends?.evaluations?.slice(0, 4).map((evalItem, i) => (
              <div key={i} className="p-3 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold">ارزیابی شماره {i + 1}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    دقت: {evalItem.accuracy}% • انطباق قصد: {evalItem.searchIntent}% • لحن برند: {evalItem.brandCompliance}%
                  </p>
                </div>
                <Badge className="bg-primary/10 text-primary border-primary/20 font-bold">
                  {evalItem.overall}/100
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent Workflow Runs */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">آخرین فرایندهای پردازش محتوایی</CardTitle>
            <Link href="/admin/ai/runs">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                مشاهده همه
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border/40">
            {data?.recentRuns?.map((run) => (
              <div key={run.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <Link href={`/admin/ai/runs/${run.id}`} className="font-bold text-sm hover:text-primary transition-colors">
                    {run.title || "بدون عنوان"}
                  </Link>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">
                    شناسه: {run.id.slice(0, 8)}... • پیشرفت: {run.progressPercent}%
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="text-xs font-mono">
                    ${Number(run.totalCost || 0).toFixed(4)}
                  </Badge>
                  <Link href={`/admin/ai/runs/${run.id}`}>
                    <Button variant="ghost" size="sm" className="h-8 text-xs">
                      جزئیات
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
