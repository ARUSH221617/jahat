"use client";

import React, { useState, useEffect, useCallback, useMemo, use } from "react";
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
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Image as ImageIcon,
  FileCode,
  Terminal,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  UserCheck,
  Edit3,
  Loader2,
  Play,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Progress } from "@/components/ui/admin/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import { Input } from "@/components/ui/admin/input";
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
  input?: any;
  events?: Array<{
    id: string;
    type: string;
    message: string | null;
    progress: number | null;
    metadata: any;
    createdAt: string;
  }>;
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

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(label ? `${label} کپی شد` : "کپی شد");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleCopy}
      className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {label || (copied ? "کپی شد" : "کپی")}
    </Button>
  );
}

function isLikelyImageUrl(str: any): string | null {
  if (typeof str !== "string") return null;
  const clean = str.trim();
  if (clean.startsWith("data:image/")) return clean;
  if (
    clean.startsWith("http://") ||
    clean.startsWith("https://") ||
    clean.startsWith("/api/media/")
  ) {
    if (
      clean.match(/\.(png|jpg|jpeg|webp|gif|svg)(\?.*)?$/i) ||
      clean.includes("/images/") ||
      clean.includes("hero-") ||
      clean.includes("storage.jahatedu.ir") ||
      clean.includes("placehold.co") ||
      clean.includes("oaidalleapiprodscus")
    ) {
      return clean;
    }
  }
  return null;
}

function extractMediaFromOutput(output: any): Array<{ url: string; title: string; stepKey?: string }> {
  const mediaList: Array<{ url: string; title: string; stepKey?: string }> = [];
  if (!output) return mediaList;

  const checkAndAdd = (urlCandidate: any, title = "تصویر تولید شده") => {
    const verified = isLikelyImageUrl(urlCandidate);
    if (verified && !mediaList.some((m) => m.url === verified)) {
      mediaList.push({ url: verified, title });
    }
  };

  if (typeof output === "string") {
    checkAndAdd(output);
    // Find all markdown images: ![alt](url)
    const mdImageRegex = /!\[([^\]]*)\]\((https?:\/\/[^\s\)]+|\/api\/media\/[^\s\)]+)\)/g;
    let match;
    while ((match = mdImageRegex.exec(output)) !== null) {
      checkAndAdd(match[2], match[1] || "تصویر درون‌متنی مقاله");
    }
    // Find HTML images: <img src="..." />
    const htmlImgRegex = /<img\b[^>]*?src=["'](https?:\/\/[^"'\s]+|\/api\/media\/[^"'\s]+)["'][^>]*>/gi;
    while ((match = htmlImgRegex.exec(output)) !== null) {
      checkAndAdd(match[1], "تصویر درون‌متنی HTML");
    }
  } else if (typeof output === "object") {
    if (output.imageUrl) checkAndAdd(output.imageUrl, "تصویر شاخص Hero");
    if (output.heroImageUrl) checkAndAdd(output.heroImageUrl, "تصویر شاخص Hero");
    if (output.url) checkAndAdd(output.url, "فایل رسانه");
    if (output.content) {
      const nested = extractMediaFromOutput(output.content);
      nested.forEach((n) => checkAndAdd(n.url, n.title));
    }
    if (Array.isArray(output.images)) {
      output.images.forEach((img: any) => {
        if (typeof img === "string") checkAndAdd(img, "تصویر بخش");
        else if (img?.url) checkAndAdd(img.url, img.alt || "تصویر بخش");
      });
    }
  }

  return mediaList;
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
  const [expandedStepKeys, setExpandedStepKeys] = useState<Set<string>>(new Set());
  const [activeStepTabs, setActiveStepTabs] = useState<Record<string, "output" | "input" | "logs">>({});
  const [stepActionLoading, setStepActionLoading] = useState<Record<string, boolean>>({});

  // Human-Touch review states
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [isEditingStepOutput, setIsEditingStepOutput] = useState(false);
  const [editedOutputText, setEditedOutputText] = useState("");

  const waitingReviewStep = useMemo(() => {
    return steps.find((s) => (s.status as string) === "WAITING_REVIEW") || null;
  }, [steps]);

  useEffect(() => {
    if (waitingReviewStep) {
      setExpandedStepKeys((prev) => new Set([...prev, waitingReviewStep.key]));
      if (!isEditingStepOutput) {
        setEditedOutputText(
          typeof waitingReviewStep.output === "string"
            ? waitingReviewStep.output
            : JSON.stringify(waitingReviewStep.output, null, 2)
        );
      }
    }
  }, [waitingReviewStep?.id, waitingReviewStep?.key]);

  const handleCancelStep = async (stepKey: string) => {
    setStepActionLoading((prev) => ({ ...prev, [stepKey]: true }));
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}/steps/${stepKey}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "توسط مدیر متوقف شد" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "خطا در توقف گام");
      }
      toast.success(`گام ${stepKey} با موفقیت متوقف شد.`);
      fetchRunDetail();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStepActionLoading((prev) => ({ ...prev, [stepKey]: false }));
    }
  };

  const handleRerunStep = async (stepKey: string, feedback?: string) => {
    setStepActionLoading((prev) => ({ ...prev, [stepKey]: true }));
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}/steps/${stepKey}/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: feedback || reviewFeedback }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "خطا در اجرای مجدد گام");
      }
      toast.success(`اجرای مجدد گام ${stepKey} آغاز شد.`);
      setReviewFeedback("");
      setIsEditingStepOutput(false);
      setExpandedStepKeys((prev) => new Set([...prev, stepKey]));
      fetchRunDetail();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStepActionLoading((prev) => ({ ...prev, [stepKey]: false }));
    }
  };

  const handleAcceptStep = async (
    stepKey: string,
    modifiedOutput?: any,
    autoApproveRemaining = false
  ) => {
    setStepActionLoading((prev) => ({ ...prev, [stepKey]: true }));
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}/steps/${stepKey}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modifiedOutput, autoApproveRemaining }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "خطا در تایید گام");
      }
      toast.success(
        autoApproveRemaining
          ? `گام ${stepKey} تایید شد و سایر مراحل به صورت خودکار اجرا می‌شوند.`
          : `گام ${stepKey} با موفقیت تایید شد و مرحله بعد آغاز گردید.`
      );
      setIsEditingStepOutput(false);
      setReviewFeedback("");
      fetchRunDetail();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStepActionLoading((prev) => ({ ...prev, [stepKey]: false }));
    }
  };

  const generatedMedia = useMemo(() => {
    const items: Array<{ url: string; title: string; stepKey?: string; stepName?: string }> = [];
    steps.forEach((s) => {
      const extracted = extractMediaFromOutput(s.output);
      extracted.forEach((e) => {
        if (!items.some((i) => i.url === e.url)) {
          items.push({
            ...e,
            stepKey: s.key,
            stepName: s.name,
          });
        }
      });
    });
    return items;
  }, [steps]);

  const toggleStepExpanded = (key: string) => {
    setExpandedStepKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const expandAllSteps = () => {
    setExpandedStepKeys(new Set(steps.map((s) => s.key)));
  };

  const collapseAllSteps = () => {
    setExpandedStepKeys(new Set());
  };

  const setStepActiveTab = (key: string, tab: "output" | "input" | "logs") => {
    setActiveStepTabs((prev) => ({ ...prev, [key]: tab }));
  };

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
      if (data.events) {
        setEvents(data.events);
      }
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
        setEvents((prev) => [data, ...prev].slice(0, 100));

        // Auto-expand running step
        if (data.stepKey && (data.type === "STEP_STARTED" || data.type === "STEP_FAILED")) {
          setExpandedStepKeys((prev) => new Set([...prev, data.stepKey]));
        }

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

      {/* HUMAN-TOUCH STEP REVIEW COCKPIT BANNER */}
      {waitingReviewStep && (
        <Card className="border-2 border-[#ffb703] bg-gradient-to-b from-[#ffb703]/15 via-card to-card shadow-lg rounded-[28px] overflow-hidden animate-in fade-in-50 duration-300">
          <CardHeader className="pb-3 border-b border-[#ffb703]/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-[18px] bg-[#ffb703] text-black shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base font-bold text-foreground">
                      میزکار نظارت انسانی (Human-Touch Review Gate)
                    </CardTitle>
                    <Badge className="bg-[#ffb703] text-black font-extrabold text-[11px] px-2.5 py-0.5">
                      منتظر تصمیم مدیر
                    </Badge>
                  </div>
                  <CardDescription className="text-xs text-muted-foreground mt-1">
                    گام «{waitingReviewStep.name}» ({waitingReviewStep.key}) تکمیل شده و نیازمند تایید، بازتولید یا لغو توسط شما است.
                  </CardDescription>
                </div>
              </div>

              {/* Fast Forward Action */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleAcceptStep(waitingReviewStep.key, undefined, true)}
                disabled={stepActionLoading[waitingReviewStep.key]}
                className="text-xs font-bold border-[#ffb703]/40 hover:bg-[#ffb703]/15 text-[#ffb703] gap-1.5"
              >
                <span>⏩ تایید و اجرای خودکار سایر مراحل</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {/* Step Output Preview & Edit Mode */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#ffb703]" />
                  خروجی تولید شده در گام «{waitingReviewStep.name}»:
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditingStepOutput(!isEditingStepOutput)}
                  className="text-xs text-[#0381fe] hover:text-[#0381fe]/80 h-7 gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isEditingStepOutput ? "مشاهده پیش‌نمایش خروجی" : "ویرایش دستی خروجی این گام"}</span>
                </Button>
              </div>

              {isEditingStepOutput ? (
                <div className="space-y-2">
                  <textarea
                    rows={10}
                    value={editedOutputText}
                    onChange={(e) => setEditedOutputText(e.target.value)}
                    className="w-full p-4 rounded-[18px] bg-muted/40 border border-[#ffb703]/50 focus:border-[#ffb703] focus:ring-1 focus:ring-[#ffb703] text-xs font-mono outline-none transition leading-relaxed"
                  />
                  <span className="text-[11px] text-muted-foreground block">
                    نکته: در صورت ویرایش، تغییرات شما به عنوان خروجی نهایی این گام ثبت و به ورودی گام‌های بعدی منتقل خواهد شد.
                  </span>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto rounded-[20px] bg-muted/30 border border-border/70 p-4 text-xs font-mono leading-relaxed dir-ltr text-left">
                  <pre className="whitespace-pre-wrap break-all text-xs font-mono">
                    {typeof waitingReviewStep.output === "string"
                      ? waitingReviewStep.output
                      : JSON.stringify(waitingReviewStep.output, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Replay feedback input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground block">
                دستورات و بازخورد اصلاحی برای بازتولید (Replay Directive):
              </label>
              <Input
                placeholder="مثال: لحن بخش اول صمیمی‌تر شود، نمونه کدهای بیشتری به متن افزوده شود..."
                value={reviewFeedback}
                onChange={(e) => setReviewFeedback(e.target.value)}
                className="text-xs rounded-[16px] bg-muted/30"
              />
            </div>

            {/* 3 Main Action Buttons: Accept / Replay / Deny */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/40">
              <Button
                variant="destructive"
                onClick={() => handleCancelStep(waitingReviewStep.key)}
                disabled={stepActionLoading[waitingReviewStep.key]}
                className="gap-2 rounded-[18px] text-xs font-bold px-4"
              >
                <XCircle className="w-4 h-4" />
                <span>رد و لغو فرایند (Deny)</span>
              </Button>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => handleRerunStep(waitingReviewStep.key, reviewFeedback)}
                  disabled={stepActionLoading[waitingReviewStep.key]}
                  className="gap-2 rounded-[18px] text-xs font-bold border-amber-500/40 text-amber-600 hover:bg-amber-500/10 px-5"
                >
                  {stepActionLoading[waitingReviewStep.key] ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCcw className="w-4 h-4" />
                  )}
                  <span>بازتولید با بازخورد (Replay)</span>
                </Button>

                <Button
                  onClick={() => {
                    let parsedOutput: any = undefined;
                    if (isEditingStepOutput && editedOutputText.trim()) {
                      try {
                        parsedOutput = JSON.parse(editedOutputText);
                      } catch {
                        parsedOutput = editedOutputText.trim();
                      }
                    }
                    handleAcceptStep(waitingReviewStep.key, parsedOutput);
                  }}
                  disabled={stepActionLoading[waitingReviewStep.key]}
                  className="gap-2 rounded-[20px] text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-7 shadow-xs"
                >
                  {stepActionLoading[waitingReviewStep.key] ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>تایید و رفتن به گام بعد (Accept)</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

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

          {/* Title Collision Warning & Decision Banner */}
          {(run as any).metadata?.requiresTitleApproval && (
            <div className="mt-6 p-5 rounded-[22px] border border-amber-500/40 bg-amber-500/10 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-[14px] bg-amber-500/20 text-amber-500 shrink-0 mt-0.5">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-foreground">
                    توقف فرایند توسط ایجنت گارد عنوان (Title Collision Guard)
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {(run as any).metadata?.conflictReason || "این عنوان با مقاله دیگری در پایگاه داده یا صف تکراری است."}
                  </p>
                  {(run as any).metadata?.suggestedAlternativeTitle && (
                    <div className="pt-2">
                      <span className="text-xs font-bold text-foreground block mb-1">عنوان پیشنهادی جایگزین:</span>
                      <span className="text-xs font-mono font-bold px-3 py-1 bg-background/80 border border-border/80 rounded-full text-foreground inline-block">
                        {(run as any).metadata?.suggestedAlternativeTitle}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-amber-500/20">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                  className="text-xs rounded-[16px] text-rose-500 hover:bg-rose-500/10 border-rose-500/30"
                >
                  رد و لغو این مقاله (Deny)
                </Button>
                <Button
                  size="sm"
                  onClick={handleRetry}
                  className="text-xs rounded-[16px] bg-amber-600 hover:bg-amber-700 text-white font-bold"
                >
                  تایید و ادامه با عنوان فعلی / جایگزین (Approve & Continue)
                </Button>
              </div>
            </div>
          )}

          <div className="mt-6">
            <Progress value={run.progressPercent} className="h-2.5 bg-muted/60" />
          </div>
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="timeline" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <TabsList className="grid grid-cols-2 sm:grid-cols-5 w-full sm:w-auto h-auto p-1 gap-1">
            <TabsTrigger value="timeline" className="gap-2 text-xs font-bold">
              <Layers className="w-4 h-4" />
              خط زمانی گام‌ها ({steps.length})
            </TabsTrigger>
            <TabsTrigger value="media" className="gap-2 text-xs font-bold">
              <ImageIcon className="w-4 h-4 text-sky-500" />
              رسانه‌های تولید شده ({generatedMedia.length})
            </TabsTrigger>
            <TabsTrigger value="quality" className="gap-2 text-xs font-bold">
              <Sparkles className="w-4 h-4 text-purple-500" />
              ارزیابی کیفیت {quality ? `(${quality.overall})` : ""}
            </TabsTrigger>
            <TabsTrigger value="sources" className="gap-2 text-xs font-bold">
              <BookOpen className="w-4 h-4 text-emerald-500" />
              منابع معتبر ({sources.length})
            </TabsTrigger>
            <TabsTrigger value="claims" className="gap-2 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-amber-500" />
              راستی‌آزمایی ({claims.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={expandAllSteps}
              className="text-xs h-8 gap-1.5"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              باز کردن همه گام‌ها
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={collapseAllSteps}
              className="text-xs h-8 gap-1.5"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              بستن همه
            </Button>
          </div>
        </div>

        {/* 1. Timeline Tab with Collapsible Step Request/Response Inspector */}
        <TabsContent value="timeline" className="space-y-4">
          <div className="space-y-3">
            {steps.map((step) => {
              const isWaitingReview = (step.status as string) === "WAITING_REVIEW";
              const isRunning = step.status === "RUNNING";
              const isSucceeded = step.status === "SUCCEEDED";
              const isFailed = step.status === "FAILED";
              const isSkipped = step.status === "SKIPPED";
              const isExpanded = expandedStepKeys.has(step.key);
              const activeTab = activeStepTabs[step.key] || "output";

              const stepDuration =
                step.startedAt && step.completedAt
                  ? `${((new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime()) / 1000).toFixed(1)}s`
                  : null;

              // Detect image output
              const detectedImageUrl =
                isLikelyImageUrl(step.output) ||
                isLikelyImageUrl(step.output?.imageUrl) ||
                isLikelyImageUrl(step.output?.heroImageUrl) ||
                isLikelyImageUrl(step.output?.url) ||
                isLikelyImageUrl(step.output?.content);

              const stepEvents = step.events || events.filter((e) => e.stepKey === step.key);

              return (
                <Card
                  key={step.id}
                  className={`border transition-all duration-200 overflow-hidden ${
                    isWaitingReview
                      ? "border-[#ffb703] bg-[#ffb703]/5 shadow-md ring-1 ring-[#ffb703]/30"
                      : isRunning
                      ? "border-amber-500/50 bg-amber-500/[0.03] shadow-md ring-1 ring-amber-500/20"
                      : isFailed
                      ? "border-rose-500/50 bg-rose-500/[0.03] ring-1 ring-rose-500/20"
                      : isSucceeded
                      ? "border-border/60 bg-card/60 hover:border-primary/30"
                      : "border-border/30 opacity-65 bg-card/30"
                  }`}
                >
                  {/* Collapsible Card Header */}
                  <div
                    onClick={() => toggleStepExpanded(step.key)}
                    className="p-4 flex items-center justify-between gap-4 cursor-pointer select-none hover:bg-muted/20 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full border shrink-0 bg-background/80 shadow-xs">
                        {isWaitingReview && <UserCheck className="w-5 h-5 text-[#ffb703]" />}
                        {isSucceeded && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                        {isRunning && <Activity className="w-5 h-5 text-amber-500 animate-spin" />}
                        {isFailed && <AlertCircle className="w-5 h-5 text-rose-500" />}
                        {isSkipped && <CheckCircle2 className="w-5 h-5 text-muted-foreground" />}
                        {!isWaitingReview && !isSucceeded && !isRunning && !isFailed && !isSkipped && (
                          <span className="text-xs font-mono text-muted-foreground">{step.order}</span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-sm text-foreground">{step.name}</h3>
                          <span className="text-[11px] text-muted-foreground font-mono bg-muted/40 px-1.5 py-0.5 rounded">
                            {step.key}
                          </span>
                          {step.model && (
                            <Badge variant="outline" className="text-[10px] font-mono py-0 h-5 bg-background">
                              {step.model}
                            </Badge>
                          )}
                          {isWaitingReview && (
                            <Badge className="text-[10px] bg-[#ffb703]/20 text-amber-600 border-[#ffb703]/40 font-bold">
                              منتظر تایید مدیر
                            </Badge>
                          )}
                          {detectedImageUrl && (
                            <Badge className="text-[10px] bg-sky-500/10 text-sky-600 border-sky-500/20 gap-1">
                              <ImageIcon className="w-3 h-3" />
                              تصویر تولید شده
                            </Badge>
                          )}
                        </div>
                        {step.progressMessage && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-xl">
                            {step.progressMessage}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs shrink-0">
                      {/* Step Action Buttons */}
                      {isWaitingReview ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            onClick={() => handleAcceptStep(step.key)}
                            disabled={stepActionLoading[step.key]}
                            className="h-7 px-3 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
                            title="تایید این گام و رفتن به گام بعدی (Accept)"
                          >
                            {stepActionLoading[step.key] ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>تایید (Accept)</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRerunStep(step.key)}
                            disabled={stepActionLoading[step.key]}
                            className="h-7 px-2.5 text-xs gap-1 border-amber-500/40 text-amber-600 hover:bg-amber-500/10"
                            title="بازتولید گام با بازخورد (Replay)"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Replay</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancelStep(step.key)}
                            disabled={stepActionLoading[step.key]}
                            className="h-7 px-2 text-xs text-rose-500 hover:bg-rose-500/10"
                            title="رد و لغو گام (Deny)"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ) : isRunning || step.status === "RETRYING" ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancelStep(step.key);
                          }}
                          disabled={stepActionLoading[step.key]}
                          className="h-7 px-2.5 text-xs gap-1 bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
                          title="توقف فوری اجرای این گام"
                        >
                          {stepActionLoading[step.key] ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <StopCircle className="w-3.5 h-3.5" />
                          )}
                          <span>توقف گام</span>
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRerunStep(step.key);
                          }}
                          disabled={stepActionLoading[step.key]}
                          className="h-7 px-2.5 text-xs gap-1 text-primary hover:bg-primary/10 border-primary/30"
                          title="اجرای مجدد این گام و مراحل بعدی"
                        >
                          {stepActionLoading[step.key] ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          <span>اجرای مجدد</span>
                        </Button>
                      )}

                      {stepDuration && (
                        <span className="font-mono text-muted-foreground hidden sm:inline-block">
                          {stepDuration}
                        </span>
                      )}
                      {step.inputTokens + step.outputTokens > 0 && (
                        <span className="font-mono text-muted-foreground hidden md:inline-block">
                          {(step.inputTokens + step.outputTokens).toLocaleString("fa-IR")} tok
                        </span>
                      )}
                      {Number(step.cost || 0) > 0 && (
                        <span className="font-mono text-emerald-500 font-bold hidden sm:inline-block">
                          ${Number(step.cost).toFixed(4)}
                        </span>
                      )}

                      <div className="flex items-center gap-1 text-muted-foreground font-medium text-xs">
                        <span className="hidden sm:inline">{isExpanded ? "بستن لاگ" : "مشاهده لاگ"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-primary" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Inspector Content */}
                  {isExpanded && (
                    <div className="border-t border-border/40 bg-muted/[0.15] p-4 space-y-4">
                      {/* Error Banner if any */}
                      {step.errorMessage && (
                        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="font-bold">خطای اجرای گام ({step.errorCode || "ERROR"}):</p>
                            <p className="font-mono whitespace-pre-wrap">{step.errorMessage}</p>
                          </div>
                        </div>
                      )}

                      {/* Sub-tabs: Response Output, Request Input, Live Logs */}
                      <div className="flex items-center justify-between border-b border-border/40 pb-2">
                        <div className="flex items-center gap-1">
                          <Button
                            variant={activeTab === "output" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setStepActiveTab(step.key, "output")}
                            className="h-7 text-xs gap-1.5"
                          >
                            <FileCode className="w-3.5 h-3.5" />
                            خروجی / Response
                          </Button>
                          <Button
                            variant={activeTab === "input" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setStepActiveTab(step.key, "input")}
                            className="h-7 text-xs gap-1.5"
                          >
                            <Terminal className="w-3.5 h-3.5" />
                            ورودی / Request
                          </Button>
                          <Button
                            variant={activeTab === "logs" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setStepActiveTab(step.key, "logs")}
                            className="h-7 text-xs gap-1.5"
                          >
                            <Activity className="w-3.5 h-3.5" />
                            رویدادها ({stepEvents.length})
                          </Button>
                        </div>

                        <div className="flex items-center gap-2">
                          {isRunning || step.status === "RETRYING" ? (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleCancelStep(step.key)}
                              disabled={stepActionLoading[step.key]}
                              className="h-7 px-2 text-xs gap-1"
                            >
                              {stepActionLoading[step.key] ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <StopCircle className="w-3.5 h-3.5" />
                              )}
                              توقف این گام
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRerunStep(step.key)}
                              disabled={stepActionLoading[step.key]}
                              className="h-7 px-2 text-xs gap-1 text-primary border-primary/30"
                            >
                              {stepActionLoading[step.key] ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              اجرای مجدد این گام
                            </Button>
                          )}

                          {activeTab === "output" && step.output !== undefined && step.output !== null && (
                            <CopyButton
                              text={
                                typeof step.output === "string"
                                  ? step.output
                                  : JSON.stringify(step.output, null, 2)
                              }
                              label="کپی خروجی"
                            />
                          )}
                          {activeTab === "input" && step.input !== undefined && step.input !== null && (
                            <CopyButton
                              text={
                                typeof step.input === "string"
                                  ? step.input
                                  : JSON.stringify(step.input, null, 2)
                              }
                              label="کپی ورودی"
                            />
                          )}
                        </div>
                      </div>

                      {/* 1. Response Output Panel */}
                      {activeTab === "output" && (
                        <div className="space-y-3">
                          {/* Visual Image Preview if detected */}
                          {detectedImageUrl && (
                            <div className="p-4 rounded-xl bg-background border border-border/60 shadow-xs space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <ImageIcon className="w-4 h-4 text-sky-500" />
                                  <span className="text-xs font-bold">پیش‌نمایش تصویر خروجی ۱۶:۹</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <CopyButton text={detectedImageUrl} label="کپی آدرس تصویر" />
                                  <a
                                    href={detectedImageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    مشاهده اندازه اصلی
                                  </a>
                                </div>
                              </div>

                              <div className="relative rounded-lg overflow-hidden border border-border/40 bg-muted/20 aspect-video flex items-center justify-center max-h-80">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={detectedImageUrl}
                                  alt={step.name}
                                  className="w-full h-full object-contain"
                                  loading="lazy"
                                />
                              </div>

                              <p className="text-[11px] font-mono text-muted-foreground break-all bg-muted/40 p-2 rounded">
                                {detectedImageUrl}
                              </p>
                            </div>
                          )}

                          {/* Raw/Structured Output View */}
                          {step.output !== undefined && step.output !== null ? (
                            <div className="rounded-xl border border-border/50 bg-background overflow-hidden">
                              <div className="p-2.5 bg-muted/30 border-b border-border/40 text-[11px] font-mono text-muted-foreground flex items-center justify-between">
                                <span>Output Payload ({typeof step.output})</span>
                                <span className="text-[10px]">
                                  {typeof step.output === "string"
                                    ? `${step.output.length} کاراکتر`
                                    : `${Object.keys(step.output || {}).length} کلید`}
                                </span>
                              </div>
                              <pre className="p-4 text-xs font-mono text-foreground/90 whitespace-pre-wrap break-all max-h-96 overflow-y-auto leading-relaxed select-text" dir="ltr">
                                {typeof step.output === "string"
                                  ? step.output
                                  : JSON.stringify(step.output, null, 2)}
                              </pre>
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground py-4 text-center">
                              {isRunning ? "گام در حال اجرا است و خروجی هنوز آماده نشده است..." : "خروجی ثبت نشده است."}
                            </p>
                          )}
                        </div>
                      )}

                      {/* 2. Request Input Panel */}
                      {activeTab === "input" && (
                        <div className="space-y-3">
                          {step.input !== undefined && step.input !== null ? (
                            <div className="rounded-xl border border-border/50 bg-background overflow-hidden">
                              <div className="p-2.5 bg-muted/30 border-b border-border/40 text-[11px] font-mono text-muted-foreground flex items-center justify-between">
                                <span>Input Payload ({typeof step.input})</span>
                                <span className="text-[10px]">
                                  {typeof step.input === "string"
                                    ? `${step.input.length} کاراکتر`
                                    : `${Object.keys(step.input || {}).length} کلید`}
                                </span>
                              </div>
                              <pre className="p-4 text-xs font-mono text-foreground/90 whitespace-pre-wrap break-all max-h-96 overflow-y-auto leading-relaxed select-text" dir="ltr">
                                {typeof step.input === "string"
                                  ? step.input
                                  : JSON.stringify(step.input, null, 2)}
                              </pre>
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground py-4 text-center">
                              ورودی به صورت مستقیم ثبت نشده است.
                            </p>
                          )}
                        </div>
                      )}

                      {/* 3. Step Events & Logs Panel */}
                      {activeTab === "logs" && (
                        <div className="space-y-2">
                          {stepEvents.length > 0 ? (
                            stepEvents.map((evt, eIdx) => (
                              <div
                                key={evt.id || eIdx}
                                className="p-2.5 rounded-lg bg-background border border-border/40 text-xs flex items-center justify-between gap-3 font-mono"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Badge variant="outline" className="text-[10px] py-0 h-5 shrink-0">
                                    {evt.type}
                                  </Badge>
                                  <span className="text-foreground truncate font-sans">
                                    {evt.message || "بدون پیام"}
                                  </span>
                                </div>
                                <span className="text-[10px] text-muted-foreground shrink-0">
                                  {new Date(evt.createdAt).toLocaleTimeString("fa-IR")}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-muted-foreground py-4 text-center">
                              رویدادی برای این گام یافت نشد.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* 2. Media Tab */}
        <TabsContent value="media" className="space-y-4">
          {generatedMedia.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {generatedMedia.map((media, i) => (
                <Card
                  key={i}
                  className="rounded-[24px] border border-border/70 bg-card overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div className="relative aspect-video w-full bg-muted/40 overflow-hidden flex items-center justify-center">
                    <img
                      src={media.url}
                      alt={media.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8 rounded-full shadow-md bg-background/90"
                        asChild
                      >
                        <a href={media.url} target="_blank" rel="noopener noreferrer" title="مشاهده تصویر بزرگ">
                          <Eye className="w-4 h-4" />
                        </a>
                      </Button>
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8 rounded-full shadow-md bg-background/90"
                        asChild
                      >
                        <a href={media.url} download title="دانلود تصویر">
                          <Download className="w-4 h-4" />
                        </a>
                      </Button>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-foreground truncate" title={media.title}>
                        {media.title}
                      </span>
                      {media.stepName && (
                        <Badge variant="outline" className="text-[9px] font-mono shrink-0">
                          {media.stepName}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-border/40">
                      <Input
                        readOnly
                        value={media.url}
                        className="h-8 text-[11px] font-mono text-left bg-muted/30"
                        dir="ltr"
                      />
                      <CopyButton text={media.url} label="" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="rounded-[28px] p-12 text-center text-muted-foreground border-dashed">
              <div className="w-12 h-12 rounded-[20px] bg-sky-500/10 text-sky-500 flex items-center justify-center mx-auto mb-3">
                <ImageIcon className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-foreground text-sm">تصویر یا رسانه‌ای یافت نشد</h3>
              <p className="text-xs text-muted-foreground mt-1">
                هنوز تصویری در خروجی این فرایند تولید و ذخیره نشده است.
              </p>
            </Card>
          )}
        </TabsContent>

        {/* 3. Quality Evaluation Tab */}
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
            <Card className="p-8 text-center text-muted-foreground border-dashed">
              <Sparkles className="w-8 h-8 mx-auto mb-2 text-muted-foreground/60" />
              <p>ارزیابی کیفیت برای این فرایند هنوز ثبت نشده است.</p>
            </Card>
          )}
        </TabsContent>

        {/* 3. Sources Tab */}
        <TabsContent value="sources" className="space-y-4">
          <div className="grid gap-3">
            {sources.map((source, i) => (
              <Card key={source.id || i} className="bg-card/50 border-border/50">
                <CardContent className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm">{source.title}</h4>
                      {source.publisher && (
                        <Badge variant="outline" className="text-xs">
                          {source.publisher}
                        </Badge>
                      )}
                    </div>
                    {source.snippet && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{source.snippet}</p>
                    )}
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-primary hover:underline flex items-center gap-1 mt-1 font-mono"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {source.url}
                    </a>
                  </div>

                  <div className="text-left shrink-0">
                    <Badge variant="secondary" className="font-mono text-xs">
                      اعتبار: {Math.round(source.authorityScore * 100)}%
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}

            {sources.length === 0 && (
              <Card className="p-8 text-center text-muted-foreground border-dashed">
                <BookOpen className="w-8 h-8 mx-auto mb-2 text-muted-foreground/60" />
                <p>منبع خارجی برای این فرایند استخراج نشده است.</p>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* 4. Claim Verification Tab */}
        <TabsContent value="claims" className="space-y-4">
          <div className="grid gap-3">
            {claims.map((claim, i) => {
              const isSupported = claim.status === "SUPPORTED";
              const isContradicted = claim.status === "CONTRADICTED";
              const isPartially = claim.status === "PARTIALLY_SUPPORTED";

              return (
                <Card
                  key={claim.id || i}
                  className={`border ${
                    isSupported
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : isContradicted
                      ? "border-rose-500/30 bg-rose-500/5"
                      : "border-amber-500/30 bg-amber-500/5"
                  }`}
                >
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        className={
                          isSupported
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                            : isContradicted
                            ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                            : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                        }
                      >
                        {claim.status}
                      </Badge>
                      <span className="text-xs font-mono text-muted-foreground">
                        اطمینان: {Math.round(claim.confidence * 100)}%
                      </span>
                    </div>

                    <p className="text-sm font-medium">{claim.claim}</p>

                    {claim.notes && (
                      <p className="text-xs text-muted-foreground bg-background/50 p-2 rounded border">
                        یادداشت بررسی: {claim.notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}

            {claims.length === 0 && (
              <Card className="p-8 text-center text-muted-foreground border-dashed">
                <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-muted-foreground/60" />
                <p>هیچ ادعایی برای راستی‌آزمایی ثبت نشده است.</p>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
