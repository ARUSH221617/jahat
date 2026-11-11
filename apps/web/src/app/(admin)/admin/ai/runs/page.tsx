"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Activity,
  Play,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  RefreshCw,
  Search,
  Filter,
  Layers,
  ArrowUpRight,
  Zap,
  DollarSign,
  Cpu,
  Bot,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Progress } from "@/components/ui/admin/progress";
import { Input } from "@/components/ui/admin/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import { toast } from "sonner";

interface StepSummary {
  id: string;
  key: string;
  name: string;
  status: string;
  order: number;
  progressPercent: number;
  progressMessage: string | null;
  model: string | null;
  cost: number | string;
}

interface GenerationRunSummary {
  id: string;
  type: string;
  triggerSource: string;
  status: "QUEUED" | "RUNNING" | "WAITING_REVIEW" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  currentStepKey: string | null;
  progressPercent: number;
  scheduledPostId: string | null;
  postId: string | null;
  postActionId: string | null;
  topic: string | null;
  title: string | null;
  startedAt: string | null;
  completedAt: string | null;
  inputTokens: number;
  outputTokens: number;
  totalCost: number | string;
  retryCount: number;
  errorMessage: string | null;
  createdAt: string;
  steps: StepSummary[];
}

export default function WorkflowRunsDashboard() {
  const [runs, setRuns] = useState<GenerationRunSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchRuns = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("limit", "15");
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/admin/ai/runs?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در دریافت لیست فرایندها");
      const data = await res.json();
      setRuns(data.runs || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  // Auto-refresh when any run is actively RUNNING
  useEffect(() => {
    const hasRunning = runs.some((r) => r.status === "RUNNING" || r.status === "QUEUED");
    if (!hasRunning) return;

    const interval = setInterval(() => {
      fetchRuns();
    }, 4000);

    return () => clearInterval(interval);
  }, [runs, fetchRuns]);

  const stats = {
    running: runs.filter((r) => r.status === "RUNNING").length,
    waiting: runs.filter((r) => r.status === "WAITING_REVIEW").length,
    succeeded: runs.filter((r) => r.status === "SUCCEEDED").length,
    failed: runs.filter((r) => r.status === "FAILED").length,
    totalTokens: runs.reduce((acc, r) => acc + (r.inputTokens + r.outputTokens), 0),
    totalCost: runs.reduce((acc, r) => acc + Number(r.totalCost || 0), 0),
  };

  const getStatusBadge = (status: GenerationRunSummary["status"]) => {
    switch (status) {
      case "RUNNING":
        return (
          <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 animate-pulse flex items-center gap-1">
            <Activity className="w-3 h-3 animate-spin" />
            در حال پردازش
          </Badge>
        );
      case "WAITING_REVIEW":
        return (
          <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            در انتظار بررسی تحریریه
          </Badge>
        );
      case "SUCCEEDED":
        return (
          <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            تکمیل شده
          </Badge>
        );
      case "FAILED":
        return (
          <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            ناموفق
          </Badge>
        );
      case "CANCELLED":
        return (
          <Badge variant="outline" className="text-muted-foreground flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            لغو شده
          </Badge>
        );
      default:
        return <Badge variant="secondary">در صف</Badge>;
    }
  };

  return (
    <div className="space-y-8 p-6 md:p-8 max-w-7xl mx-auto" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">رصدخانه هوش مصنوعی (Workflow Tracker)</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                نظارت بلادرنگ بر فرایندهای تولید، راستی‌آزمایی و ارزیابی مقالات هوشمند
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              fetchRuns();
            }}
            className="gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            به‌روزرسانی
          </Button>
          <Link href="/admin/planner">
            <Button size="sm" className="gap-2">
              <Layers className="w-4 h-4" />
              تقویم محتوایی
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">در حال پردازش</p>
              <p className="text-2xl font-bold mt-1 text-amber-500">{stats.running}</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
              <Activity className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">در انتظار تایید</p>
              <p className="text-2xl font-bold mt-1 text-blue-500">{stats.waiting}</p>
            </div>
            <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">مجموع توکن‌ها</p>
              <p className="text-2xl font-bold mt-1 text-primary">
                {stats.totalTokens > 1000 ? `${(stats.totalTokens / 1000).toFixed(1)}k` : stats.totalTokens}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-primary/10 text-primary">
              <Cpu className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">هزینه تقریبی</p>
              <p className="text-2xl font-bold mt-1 text-emerald-500">${stats.totalCost.toFixed(3)}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
              <DollarSign className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <Tabs
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          className="w-full md:w-auto"
        >
          <TabsList className="grid grid-cols-5 w-full md:w-auto">
            <TabsTrigger value="ALL">همه</TabsTrigger>
            <TabsTrigger value="RUNNING">در حال اجرا</TabsTrigger>
            <TabsTrigger value="WAITING_REVIEW">منتظر تایید</TabsTrigger>
            <TabsTrigger value="SUCCEEDED">تکمیل شده</TabsTrigger>
            <TabsTrigger value="FAILED">ناموفق</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full md:w-72">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="جستجوی عنوان یا موضوع..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pr-9"
          />
        </div>
      </div>

      {/* Runs Table */}
      <Card className="border-border/50 bg-card/40 backdrop-blur-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase font-medium border-b border-border/50">
              <tr>
                <th className="px-6 py-4">موضوع و عنوان مقاله</th>
                <th className="px-6 py-4">وضعیت</th>
                <th className="px-6 py-4">پیشرفت فرایند</th>
                <th className="px-6 py-4">گام فعلی</th>
                <th className="px-6 py-4">توکن / هزینه</th>
                <th className="px-6 py-4">زمان ثبت</th>
                <th className="px-6 py-4 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {loading && runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                    در حال بارگذاری فرایندها...
                  </td>
                </tr>
              ) : runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                    هیچ فرایند هوشمندی در این وضعیت یافت نشد.
                  </td>
                </tr>
              ) : (
                runs.map((run) => {
                  const activeStep = run.steps.find((s) => s.key === run.currentStepKey) || run.steps[run.steps.length - 1];
                  const totalTokens = run.inputTokens + run.outputTokens;

                  return (
                    <tr key={run.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-6 py-4 font-medium">
                        <Link
                          href={`/admin/ai/runs/${run.id}`}
                          className="hover:text-primary transition-colors block max-w-sm truncate"
                        >
                          {run.title || run.topic || "بدون عنوان"}
                        </Link>
                        <span className="text-xs text-muted-foreground block mt-0.5">
                          شناسه: <code className="font-mono text-[10px]">{run.id.slice(0, 8)}...</code> • منبع: {run.triggerSource}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(run.status)}</td>
                      <td className="px-6 py-4 min-w-[180px]">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-muted-foreground">{run.progressPercent}%</span>
                          {run.status === "RUNNING" && (
                            <span className="text-[10px] text-amber-500 animate-pulse">زنده</span>
                          )}
                        </div>
                        <Progress
                          value={run.progressPercent}
                          className="h-2 bg-muted/60"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {activeStep ? (
                          <div className="text-xs">
                            <p className="font-medium">{activeStep.name}</p>
                            {activeStep.progressMessage && (
                              <p className="text-[11px] text-muted-foreground truncate max-w-[200px] mt-0.5">
                                {activeStep.progressMessage}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs">
                        <span className="font-mono">{totalTokens > 0 ? totalTokens.toLocaleString("fa-IR") : "-"}</span>
                        <span className="text-muted-foreground block text-[10px]">
                          ${Number(run.totalCost || 0).toFixed(4)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(run.createdAt).toLocaleTimeString("fa-IR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        <span className="block text-[10px]">
                          {new Date(run.createdAt).toLocaleDateString("fa-IR")}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/admin/ai/runs/${run.id}`}>
                            <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                              مشاهده جزئیات
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                          {run.postActionId && (
                            <Link href={`/admin/blog/actions/${run.postActionId}/review`}>
                              <Button variant="outline" size="sm" className="h-8 gap-1 text-xs text-primary border-primary/30">
                                بررسی تحریریه
                              </Button>
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
