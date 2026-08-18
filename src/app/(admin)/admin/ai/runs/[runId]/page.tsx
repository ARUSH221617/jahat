"use client";

import React, { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  RefreshCw,
  Layers,
  Bot,
  Zap,
  Cpu,
  DollarSign,
  ShieldCheck,
  Search,
  ExternalLink,
  BookOpen,
  CheckSquare,
  Sparkles,
  StopCircle,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { STEP_ORDER_MAP } from "@/lib/ai/blog/orchestrator/weights";

interface StepDetail {
  id: string;
  key: string;
  name: string;
  order: number;
  status: "PENDING" | "RUNNING" | "RETRYING" | "SUCCEEDED" | "FAILED" | "SKIPPED" | "CANCELLED";
  progressPercent: number;
  progressMessage: string | null;
  model: string | null;
  promptPresetId: string | null;
  promptVersion: number | null;
  inputTokens: number;
  outputTokens: number;
  cost: number | string;
  retryCount: number;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  output: any;
}

interface SourceDetail {
  id: string;
  url: string;
  title: string;
  publisher: string | null;
  authorityScore: number;
  relevanceScore: number;
  snippet: string | null;
}

interface ClaimDetail {
  id: string;
  claim: string;
  status: "SUPPORTED" | "PARTIALLY_SUPPORTED" | "UNVERIFIED" | "CONTRADICTED";
  confidence: number;
  sourceIds: any;
  sectionId: string | null;
  notes: string | null;
}

interface QualityDetail {
  overall: number;
  accuracy: number;
  searchIntent: number;
  informationGain: number;
  readability: number;
  semanticCoverage: number;
  structure: number;
  brandCompliance: number;
  citationQuality: number;
  internalLinkQuality: number;
  conversionQuality: number;
  originality: number;
  critique: any;
}

interface RunFullDetail {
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
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export default function WorkflowRunDetailPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = use(params);

  const [run, setRun] = useState<RunFullDetail | null>(null);
  const [steps, setSteps] = useState<StepDetail[]>([]);
  const [sources, setSources] = useState<SourceDetail[]>([]);
  const [claims, setClaims] = useState<ClaimDetail[]>([]);
  const [quality, setQuality] = useState<QualityDetail | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchRunDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}`);
      if (!res.ok) throw new Error("فرایند پیدا نشد.");
      const data = await res.json();
      setRun(data.run);
      setSteps(data.steps || []);
      setSources(data.sources || []);
      setClaims(data.claimVerifications || []);
      setQuality(data.qualityEvaluation || null);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "خطا در بارگذاری جزئیات فرایند");
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    fetchRunDetail();
  }, [fetchRunDetail]);

  // Live SSE connection for real-time progress stream
  useEffect(() => {
    const eventSource = new EventSource(`/api/admin/ai/runs/${runId}/events`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setEvents((prev) => [data, ...prev].slice(0, 50));

        // Re-fetch run status on key lifecycle events
        if (
          data.type === "STEP_COMPLETED" ||
          data.type === "STEP_STARTED" ||
          data.type === "RUN_COMPLETED" ||
          data.type === "RUN_FAILED"
        ) {
          fetchRunDetail();
        }
      } catch (e) {}
    };

    eventSource.onerror = () => {
      // Fallback polling if SSE disconnects
      fetchRunDetail();
    };

    return () => {
      eventSource.close();
    };
  }, [runId, fetchRunDetail]);

  const handleCancel = async () => {
    if (!confirm("آیا از لغو این فرایند هوشمند اطمینان دارید؟")) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "لغو دستی توسط مدیر" }),
      });
      if (!res.ok) throw new Error("خطا در لغو فرایند");
      toast.success("فرایند لغو شد.");
      fetchRunDetail();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetry = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}/retry`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("خطا در تلاش مجدد");
      toast.success("تلاش مجدد فرایند آغاز شد.");
      fetchRunDetail();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !run) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3" dir="rtl">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">در حال بارگذاری اطلاعات رصدخانه فرایند...</p>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="text-center py-16" dir="rtl">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold">فرایند یافت نشد</h2>
        <Link href="/admin/ai/runs" className="mt-4 inline-block">
          <Button variant="outline">بازگشت به لیست فرایندها</Button>
        </Link>
      </div>
    );
  }

  const durationStr =
    run.startedAt && run.completedAt
      ? `${Math.round((new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()) / 1000)} ثانیه`
      : run.startedAt
      ? `${Math.round((Date.now() - new Date(run.startedAt).getTime()) / 1000)} ثانیه (در حال اجرا)`
      : "-";

  return (
    <div className="space-y-8 p-6 md:p-8 max-w-7xl mx-auto" dir="rtl">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between gap-4 border-b border-border/40 pb-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/admin/ai/runs" className="hover:text-foreground transition-colors">
            رصدخانه فرایندها
          </Link>
          <span>/</span>
          <span className="font-mono text-foreground">{runId.slice(0, 10)}...</span>
        </div>

        <div className="flex items-center gap-2">
          {run.status === "RUNNING" && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCancel}
              disabled={actionLoading}
              className="gap-1.5"
            >
              <StopCircle className="w-4 h-4" />
              توقف فرایند
            </Button>
          )}

          {run.status === "FAILED" && (
            <Button
              variant="default"
              size="sm"
              onClick={handleRetry}
              disabled={actionLoading}
              className="gap-1.5 bg-amber-600 hover:bg-amber-700"
            >
              <RotateCcw className="w-4 h-4" />
              تلاش مجدد از گام ناموفق
            </Button>
          )}

          {run.postActionId && (
            <Link href={`/admin/blog/actions/${run.postActionId}/review`}>
              <Button size="sm" className="gap-1.5">
                <CheckSquare className="w-4 h-4" />
                بررسی تحریریه
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Hero Run Card */}
      <Card className="bg-card/60 backdrop-blur-sm border-border/50 shadow-sm overflow-hidden">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">
                  {run.type}
                </Badge>
                <Badge
                  className={
                    run.status === "RUNNING"
                      ? "bg-amber-500/10 text-amber-500 border-amber-500/20 animate-pulse"
                      : run.status === "SUCCEEDED"
                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      : run.status === "WAITING_REVIEW"
                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                      : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                  }
                >
                  {run.status}
                </Badge>
              </div>
              <h1 className="text-xl md:text-2xl font-bold">{run.title || run.topic || "مقاله هوشمند جهت"}</h1>
              <p className="text-xs text-muted-foreground font-mono">
                موضوع: {run.topic} • محرک: {run.triggerSource} • زمان کل: {durationStr}
              </p>
            </div>

            {/* Quick Metrics */}
            <div className="flex items-center gap-6 bg-muted/30 p-4 rounded-xl border border-border/40">
              <div className="text-center">
                <p className="text-[11px] text-muted-foreground">پیشرفت</p>
                <p className="text-xl font-bold text-primary">{run.progressPercent}%</p>
              </div>
              <div className="w-px h-8 bg-border/50" />
              <div className="text-center">
                <p className="text-[11px] text-muted-foreground">توکن‌ها</p>
                <p className="text-xl font-bold font-mono">
                  {(run.inputTokens + run.outputTokens).toLocaleString("fa-IR")}
                </p>
              </div>
              <div className="w-px h-8 bg-border/50" />
              <div className="text-center">
                <p className="text-[11px] text-muted-foreground">هزینه کل</p>
                <p className="text-xl font-bold text-emerald-500 font-mono">
                  ${Number(run.totalCost || 0).toFixed(4)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <Progress value={run.progressPercent} className="h-2.5 bg-muted/60" />
          </div>
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="timeline" className="space-y-6">
        <TabsList className="grid grid-cols-4 w-full md:w-auto">
          <TabsTrigger value="timeline" className="gap-2">
            <Layers className="w-4 h-4" />
            خط زمانی گام‌ها ({steps.length})
          </TabsTrigger>
          <TabsTrigger value="quality" className="gap-2">
            <Sparkles className="w-4 h-4" />
            ارزیابی کیفیت {quality ? `(${quality.overall})` : ""}
          </TabsTrigger>
          <TabsTrigger value="sources" className="gap-2">
            <BookOpen className="w-4 h-4" />
            منابع معتبر ({sources.length})
          </TabsTrigger>
          <TabsTrigger value="claims" className="gap-2">
            <ShieldCheck className="w-4 h-4" />
            راستی‌آزمایی ({claims.length})
          </TabsTrigger>
        </TabsList>

        {/* 1. Timeline Tab */}
        <TabsContent value="timeline" className="space-y-4">
          <div className="space-y-3">
            {steps.map((step, idx) => {
              const isRunning = step.status === "RUNNING";
              const isSucceeded = step.status === "SUCCEEDED";
              const isFailed = step.status === "FAILED";
              const isSkipped = step.status === "SKIPPED";

              const stepDuration =
                step.startedAt && step.completedAt
                  ? `${((new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime()) / 1000).toFixed(1)}s`
                  : null;

              return (
                <Card
                  key={step.id}
                  className={`border transition-all ${
                    isRunning
                      ? "border-amber-500/50 bg-amber-500/5 shadow-md"
                      : isFailed
                      ? "border-rose-500/50 bg-rose-500/5"
                      : isSucceeded
                      ? "border-border/60 bg-card/40"
                      : "border-border/30 opacity-60 bg-card/20"
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full border">
                          {isSucceeded && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                          {isRunning && <Activity className="w-5 h-5 text-amber-500 animate-spin" />}
                          {isFailed && <AlertCircle className="w-5 h-5 text-rose-500" />}
                          {isSkipped && <CheckCircle2 className="w-5 h-5 text-muted-foreground" />}
                          {!isSucceeded && !isRunning && !isFailed && !isSkipped && (
                            <span className="text-xs font-mono text-muted-foreground">{step.order}</span>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm">{step.name}</h3>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              ({step.key})
                            </span>
                            {step.model && (
                              <Badge variant="outline" className="text-[10px] font-mono py-0 h-5">
                                {step.model}
                              </Badge>
                            )}
                          </div>
                          {step.progressMessage && (
                            <p className="text-xs text-muted-foreground mt-0.5">{step.progressMessage}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs">
                        {stepDuration && (
                          <span className="font-mono text-muted-foreground">{stepDuration}</span>
                        )}
                        {step.inputTokens + step.outputTokens > 0 && (
                          <span className="font-mono text-muted-foreground">
                            {(step.inputTokens + step.outputTokens).toLocaleString("fa-IR")} tok
                          </span>
                        )}
                        {Number(step.cost || 0) > 0 && (
                          <span className="font-mono text-emerald-500">
                            ${Number(step.cost).toFixed(4)}
                          </span>
                        )}
                      </div>
                    </div>

                    {step.errorMessage && (
                      <div className="mt-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
                        خطا: {step.errorMessage}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* 2. Quality Evaluation Tab */}
        <TabsContent value="quality" className="space-y-4">
          {quality ? (
            <div className="space-y-6">
              <Card className="bg-card/50 border-border/50">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">ماتریس کیفیت ۱۲ بعدی (Content Quality Evaluation)</CardTitle>
                      <CardDescription>
                        ارزیابی جامع هوش مصنوعی بر مبنای معیارهای دقت، خوانایی، سئو معنایی و هویت برند
                      </CardDescription>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-primary/10 border border-primary/20">
                      <p className="text-xs font-medium text-muted-foreground">امتیاز کل</p>
                      <p className="text-2xl font-bold text-primary">{quality.overall}/100</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "دقت علمی و فکت‌ها", score: quality.accuracy },
                      { label: "انطباق با قصد کاربر", score: quality.searchIntent },
                      { label: "ارزش افزوده محتوا", score: quality.informationGain },
                      { label: "خوانایی و نگارش", score: quality.readability },
                      { label: "پوشش سئوی معنایی", score: quality.semanticCoverage },
                      { label: "ساختار و سلسله‌مراتب", score: quality.structure },
                      { label: "انطباق با لحن برند", score: quality.brandCompliance },
                      { label: "کیفیت استناد به منابع", score: quality.citationQuality },
                      { label: "لینک‌سازی هوشمند", score: quality.internalLinkQuality },
                      { label: "پتانسیل تبدیل و معرفی", score: quality.conversionQuality },
                      { label: "اصالت و جذابیت", score: quality.originality },
                    ].map((item, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-muted/30 border border-border/40">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-muted-foreground">{item.label}</span>
                          <span className="font-bold font-mono">{item.score}%</span>
                        </div>
                        <Progress value={item.score} className="h-1.5" />
                      </div>
                    ))}
                  </div>

                  {quality.critique && (
                    <div className="p-4 rounded-xl bg-muted/40 border border-border/50 text-xs space-y-2 mt-4">
                      <p className="font-bold">گزارش نقادانه تحریریه هوش مصنوعی:</p>
                      <pre className="whitespace-pre-wrap font-sans text-muted-foreground">
                        {typeof quality.critique === "string"
                          ? quality.critique
                          : JSON.stringify(quality.critique, null, 2)}
                      </pre>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card className="p-8 text-center text-muted-foreground">
              ارزیابی کیفیت هنوز برای این مقاله تکمیل نشده است.
            </Card>
          )}
        </TabsContent>

        {/* 3. Sources Tab */}
        <TabsContent value="sources" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sources.map((source) => (
              <Card key={source.id} className="bg-card/40 border-border/50">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-sm leading-snug">{source.title}</h4>
                    <Badge variant="secondary" className="text-[10px] font-mono shrink-0">
                      اعتبار: {Math.round(source.authorityScore * 100)}%
                    </Badge>
                  </div>

                  {source.snippet && (
                    <p className="text-xs text-muted-foreground line-clamp-3 bg-muted/30 p-2.5 rounded-lg">
                      {source.snippet}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-border/30">
                    <span className="text-muted-foreground">{source.publisher || "منبع علمی"}</span>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      مشاهده منبع
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* 4. Claims Verification Tab */}
        <TabsContent value="claims" className="space-y-3">
          {claims.map((claim) => (
            <Card key={claim.id} className="bg-card/40 border-border/50">
              <CardContent className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Badge
                      className={
                        claim.status === "SUPPORTED"
                          ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                          : claim.status === "PARTIALLY_SUPPORTED"
                          ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                          : claim.status === "UNVERIFIED"
                          ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                          : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                      }
                    >
                      {claim.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground font-mono">
                      اطمینان: {Math.round(claim.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-sm font-medium leading-relaxed">{claim.claim}</p>
                  {claim.notes && (
                    <p className="text-xs text-muted-foreground">{claim.notes}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
