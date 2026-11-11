"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, use } from "react";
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
  Radio,
  Wifi,
  WifiOff,
  Compass,
  FastForward,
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
  status: "PENDING" | "RUNNING" | "RETRYING" | "WAITING_REVIEW" | "SUCCEEDED" | "FAILED" | "SKIPPED" | "CANCELLED";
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
  metadata?: any;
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
    const mdImageRegex = /!\[([^\]]*)\]\((https?:\/\/[^\s\)]+|\/api\/media\/[^\s\)]+)\)/g;
    let match;
    while ((match = mdImageRegex.exec(output)) !== null) {
      checkAndAdd(match[2], match[1] || "تصویر درون‌متنی مقاله");
    }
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

  // Real-time Connection State
  const [streamConnected, setStreamConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "live" | "reconnecting" | "offline">("connecting");
  const [lastStreamPing, setLastStreamPing] = useState<Date | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Human-Touch review states
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [isEditingStepOutput, setIsEditingStepOutput] = useState(false);
  const [editedOutputText, setEditedOutputText] = useState("");

  // Determine which step is waiting for review
  const waitingReviewStep = useMemo(() => {
    return steps.find((s) => s.status === "WAITING_REVIEW") || null;
  }, [steps]);

  // Determine the active agent / current executing or paused step
  const activeAgentStep = useMemo(() => {
    if (waitingReviewStep) return waitingReviewStep;
    if (run?.currentStepKey) {
      const match = steps.find((s) => s.key === run.currentStepKey);
      if (match) return match;
    }
    const runningStep = steps.find((s) => s.status === "RUNNING" || s.status === "RETRYING");
    if (runningStep) return runningStep;
    return steps[0] || null;
  }, [steps, run?.currentStepKey, waitingReviewStep]);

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

  const fetchRunDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/ai/runs/${runId}`, { credentials: "include" });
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
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    fetchRunDetail();
  }, [fetchRunDetail]);

  // Dual Real-Time SSE Stream with Automatic Fallback & Direct Agent State Processing
  useEffect(() => {
    let isCancelled = false;

    const connectSSE = () => {
      if (isCancelled) return;

      try {
        setConnectionStatus("connecting");
        const es = new EventSource(`/api/admin/ai/runs/${runId}/events`, { withCredentials: true });
        eventSourceRef.current = es;

        es.onopen = () => {
          if (isCancelled) return;
          setStreamConnected(true);
          setConnectionStatus("live");
          setLastStreamPing(new Date());
        };

        es.onmessage = (event) => {
          if (isCancelled) return;
          try {
            setLastStreamPing(new Date());
            setStreamConnected(true);
            setConnectionStatus("live");

            const data = JSON.parse(event.data);

            // 1. Direct Agent State Snapshot / Sync
            if (data.type === "AGENT_STATE_SNAPSHOT" || data.type === "AGENT_STATE_SYNC") {
              if (data.run) {
                setRun((prev) => ({
                  ...(prev || ({} as any)),
                  ...data.run,
                }));
              }
              if (data.steps && Array.isArray(data.steps)) {
                setSteps((prev) => {
                  const map = new Map(prev.map((s) => [s.key, s]));
                  data.steps.forEach((s: any) => {
                    const existing = map.get(s.key);
                    map.set(s.key, { ...existing, ...s });
                  });
                  return Array.from(map.values()).sort((a, b) => (a.order || 0) - (b.order || 0));
                });
              }
              return;
            }

            // 2. Generation Events
            setEvents((prev) => {
              if (data.id && prev.some((e) => e.id === data.id)) return prev;
              return [data, ...prev].slice(0, 150);
            });

            // 3. Live Step Progress Updates
            if (data.stepKey && data.type === "STEP_PROGRESS") {
              setSteps((prev) =>
                prev.map((s) =>
                  s.key === data.stepKey
                    ? {
                        ...s,
                        progressPercent: data.progress ?? s.progressPercent,
                        progressMessage: data.message ?? s.progressMessage,
                      }
                    : s
                )
              );
              if (data.progress !== undefined) {
                setRun((prev) => (prev ? { ...prev, progressPercent: data.progress } : prev));
              }
            }

            // 4. Auto-expand running or waiting step
            if (data.stepKey && (data.type === "STEP_STARTED" || data.type === "STEP_FAILED")) {
              setExpandedStepKeys((prev) => new Set([...prev, data.stepKey]));
              setSteps((prev) =>
                prev.map((s) =>
                  s.key === data.stepKey
                    ? {
                        ...s,
                        status: data.type === "STEP_STARTED" ? "RUNNING" : "FAILED",
                        progressMessage: data.message ?? s.progressMessage,
                      }
                    : s
                )
              );
            }

            // 5. Lifecycle refresh triggers
            if (
              data.type === "STEP_COMPLETED" ||
              data.type === "STEP_STARTED" ||
              data.type === "RUN_COMPLETED" ||
              data.type === "RUN_FAILED" ||
              data.type === "RUN_CANCELLED"
            ) {
              fetchRunDetail();
            }
          } catch {
            // Heartbeat ping (: ping) or non-JSON message
          }
        };

        es.onerror = () => {
          if (isCancelled) return;
          setStreamConnected(false);
          setConnectionStatus("reconnecting");
          es.close();

          // Auto-reconnect after 3 seconds
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = setTimeout(() => {
            if (!isCancelled) connectSSE();
          }, 3000);

          // Trigger fallback sync fetch
          fetchRunDetail();
        };
      } catch (err) {
        setStreamConnected(false);
        setConnectionStatus("offline");
      }
    };

    connectSSE();

    // High-frequency polling safety net while run is actively running or waiting review
    const pollInterval = setInterval(() => {
      if (run?.status === "RUNNING" || run?.status === "WAITING_REVIEW") {
        fetchRunDetail();
      }
    }, 2500);

    return () => {
      isCancelled = true;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      clearInterval(pollInterval);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [runId, run?.status, fetchRunDetail]);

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
      toast.success(`اجرای مجدد ایجنت در گام ${stepKey} آغاز گردید.`);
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
          ? `گام ${stepKey} تایید شد و کلیه مراحل بعدی با استریم زنده اجرا می‌شوند.`
          : `گام ${stepKey} تایید شد؛ ایجنت مرحله بعد شروع به کار کرد.`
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

  if (loading && !run) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3" dir="rtl">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">در حال برقراری اتصال مستقیم با رصدخانه ایجنت‌های هوش مصنوعی...</p>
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
      {/* Top Navigation & Live Connection Stream Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/admin/ai/runs" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            رصدخانه فرایندها
          </Link>
          <span className="text-muted-foreground">/</span>
          <span className="font-mono text-sm font-bold text-foreground">{runId.slice(0, 14)}...</span>

          {/* Real-time Streaming Beacon */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border transition-all duration-300 shadow-xs bg-background">
            {connectionStatus === "live" ? (
              <>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold text-[11px]">
                  <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-500" />
                  پخش زنده مستقیم (Real-Time Live)
                </span>
              </>
            ) : connectionStatus === "reconnecting" ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin text-amber-500" />
                <span className="text-amber-500 text-[11px] font-bold">در حال اتصال مجدد استریم...</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3 text-rose-500" />
                <span className="text-rose-500 text-[11px] font-bold">اتصال زنده قطع است</span>
              </>
            )}
          </div>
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

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchRunDetail()}
            className="h-8 gap-1.5 text-xs"
            title="به‌روزرسانی دستی اطلاعات"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            همگام‌سازی
          </Button>
        </div>
      </div>

      {/* AI AGENT LIVE RADAR & LOCATION TRACKER ("Where is AI Agent Right Now") */}
      <Card className="rounded-[28px] border border-primary/20 bg-gradient-to-r from-primary/[0.06] via-card to-background shadow-md overflow-hidden relative">
        <div className="absolute top-0 right-0 w-36 h-36 bg-primary/10 rounded-full blur-3xl -z-10 pointer-events-none" />
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Direct Active Agent Information */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Compass className="w-5 h-5 animate-spin duration-1000" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                    موقعیت زنده ایجنت هوش مصنوعی (Live Agent Radar)
                  </span>
                  <h2 className="text-xl font-extrabold text-foreground flex items-center gap-2 mt-0.5">
                    {activeAgentStep ? (
                      <>
                        <span>{activeAgentStep.name}</span>
                        <span className="text-xs font-mono font-normal text-muted-foreground">({activeAgentStep.key})</span>
                      </>
                    ) : (
                      "در حال آماده‌سازی ایجنت..."
                    )}
                  </h2>
                </div>
              </div>

              {/* Real-time Thought / Action Bubble */}
              <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-card/80 border border-border/60 text-xs font-mono">
                <Bot className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1 w-full">
                  <p className="font-sans text-foreground/90 font-medium">
                    {activeAgentStep?.progressMessage || "ایجنت در حال رصد خط لوله و اجرای دستورات است..."}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1 border-t border-border/30">
                    <span>مدل: <strong className="text-foreground">{activeAgentStep?.model || "Router Dynamic"}</strong></span>
                    <span>پیشرفت ایجنت: <strong className="text-primary">{activeAgentStep?.progressPercent || 0}%</strong></span>
                    <span>توکن‌های مصرفی: <strong className="text-foreground">{(activeAgentStep ? activeAgentStep.inputTokens + activeAgentStep.outputTokens : 0).toLocaleString("fa-IR")}</strong></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Overall Pipeline Telemetry Box */}
            <div className="grid grid-cols-3 gap-3 bg-muted/30 p-4 rounded-2xl border border-border/50 shrink-0 text-center">
              <div>
                <p className="text-[10px] text-muted-foreground">وضعیت کل خط لوله</p>
                <p className="text-sm font-extrabold mt-0.5">
                  <Badge
                    className={
                      run.status === "RUNNING"
                        ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                        : run.status === "SUCCEEDED"
                        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                        : run.status === "WAITING_REVIEW"
                        ? "bg-blue-500/10 text-blue-500 border-blue-500/20 animate-pulse"
                        : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                    }
                  >
                    {run.status === "WAITING_REVIEW" ? "منتظر بازبینی مدیر" : run.status}
                  </Badge>
                </p>
              </div>
              <div className="border-r border-border/40">
                <p className="text-[10px] text-muted-foreground">پیشرفت تجمیعی</p>
                <p className="text-lg font-extrabold text-primary mt-0.5">{run.progressPercent}%</p>
              </div>
              <div className="border-r border-border/40">
                <p className="text-[10px] text-muted-foreground">هزینه کل اجرا</p>
                <p className="text-sm font-bold text-emerald-500 font-mono mt-0.5">
                  ${Number(run.totalCost || 0).toFixed(4)}
                </p>
              </div>
            </div>
          </div>

          {/* Visual Interactive Agent Route (Where is AI Agents along the whole pipeline) */}
          <div className="space-y-2 pt-2 border-t border-border/40">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-bold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" />
                مسیر و موقعیت گام‌به‌گام ایجنت‌ها در این جریان ({steps.length} ایجنت):
              </span>
              <span className="font-mono text-[11px]">
                {steps.filter((s) => s.status === "SUCCEEDED").length} از {steps.length} گام تکمیل شده
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {steps.map((s, idx) => {
                const isCurrentActive = s.key === activeAgentStep?.key;
                const isSucceeded = s.status === "SUCCEEDED";
                const isWaitingReview = s.status === "WAITING_REVIEW";
                const isRunning = s.status === "RUNNING" || s.status === "RETRYING";
                const isFailed = s.status === "FAILED";

                return (
                  <div
                    key={s.id || s.key}
                    onClick={() => {
                      toggleStepExpanded(s.key);
                    }}
                    className={`cursor-pointer p-2.5 rounded-xl border transition-all duration-200 text-right relative overflow-hidden ${
                      isCurrentActive && isWaitingReview
                        ? "bg-[#ffb703]/15 border-[#ffb703] ring-2 ring-[#ffb703]/30 shadow-md scale-[1.02]"
                        : isCurrentActive && isRunning
                        ? "bg-primary/10 border-primary ring-2 ring-primary/30 shadow-md animate-pulse scale-[1.02]"
                        : isSucceeded
                        ? "bg-muted/20 border-emerald-500/30 hover:border-emerald-500/60 text-muted-foreground"
                        : isFailed
                        ? "bg-rose-500/10 border-rose-500/40 text-rose-500"
                        : "bg-muted/10 border-border/30 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[10px] font-mono text-muted-foreground">#{idx + 1}</span>
                      {isSucceeded && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                      {isWaitingReview && <UserCheck className="w-3.5 h-3.5 text-[#ffb703] animate-bounce" />}
                      {isRunning && <Activity className="w-3.5 h-3.5 text-primary animate-spin" />}
                      {isFailed && <AlertCircle className="w-3.5 h-3.5 text-rose-500" />}
                      {!isSucceeded && !isWaitingReview && !isRunning && !isFailed && (
                        <Clock className="w-3 h-3 text-muted-foreground/60" />
                      )}
                    </div>
                    <p className="text-xs font-bold truncate text-foreground" title={s.name}>
                      {s.name}
                    </p>
                    <p className="text-[9px] font-mono text-muted-foreground truncate mt-0.5">
                      {s.key}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* PROMINENT REAL-TIME HUMAN-TOUCH REVIEW COCKPIT */}
      {waitingReviewStep && (
        <Card className="border-2 border-[#ffb703] bg-gradient-to-b from-[#ffb703]/15 via-card to-card shadow-xl rounded-[28px] overflow-hidden animate-in fade-in-50 duration-300 ring-4 ring-[#ffb703]/10">
          <CardHeader className="pb-3 border-b border-[#ffb703]/30 bg-[#ffb703]/5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-[20px] bg-[#ffb703] text-black shrink-0 shadow-md">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg font-extrabold text-foreground">
                      میزکار بازبینی و نظارت بلادرنگ مدیر (Human-Touch Review Gate)
                    </CardTitle>
                    <Badge className="bg-[#ffb703] text-black font-extrabold text-xs px-2.5 py-0.5 animate-pulse">
                      منتظر تصمیم و بازبینی شما
                    </Badge>
                  </div>
                  <CardDescription className="text-xs text-muted-foreground mt-1">
                    ایجنت هوش مصنوعی در گام «{waitingReviewStep.name}» ({waitingReviewStep.key}) متوقف شده و خروجی جهت بررسی، بازخورد یا تایید مدیر استریم گردیده است.
                  </CardDescription>
                </div>
              </div>

              {/* Fast Forward Option */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleAcceptStep(waitingReviewStep.key, undefined, true)}
                disabled={stepActionLoading[waitingReviewStep.key]}
                className="text-xs font-bold border-[#ffb703]/50 hover:bg-[#ffb703]/20 text-[#ffb703] gap-1.5 shadow-xs"
              >
                <FastForward className="w-4 h-4" />
                <span>تایید و اجرای خودکار کلیه مراحل تا انتها</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {/* Step Specific Analysis View */}
            {waitingReviewStep.key === "title_guard" && waitingReviewStep.output && (
              <div className="p-4 rounded-2xl bg-muted/40 border border-border/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#ffb703]" />
                    نتیجه تحلیل ایجنت بررسی تکرار عنوان (Title Collision Guard):
                  </span>
                  <Badge
                    className={
                      waitingReviewStep.output?.decision === "ALLOW"
                        ? "bg-emerald-500/20 text-emerald-600 border-emerald-500/30 font-bold"
                        : "bg-amber-500/20 text-amber-600 border-amber-500/30 font-bold"
                    }
                  >
                    {waitingReviewStep.output?.decision === "ALLOW" ? "تایید عدم تداخل (ALLOW)" : "نیاز به بررسی (REVIEW)"}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-background border border-border/40 space-y-1">
                    <span className="text-muted-foreground text-[11px] block">موضوع و عنوان مقاله:</span>
                    <strong className="text-foreground text-sm block">{run.title || run.topic}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-background border border-border/40 space-y-1">
                    <span className="text-muted-foreground text-[11px] block">درصد شباهت به محتواهای پیشین:</span>
                    <strong className="text-primary text-sm font-mono block">
                      {waitingReviewStep.output?.similarityScore !== undefined ? `${waitingReviewStep.output.similarityScore}%` : "0%"}
                    </strong>
                  </div>
                </div>

                {waitingReviewStep.output?.reason && (
                  <div className="text-xs p-3 rounded-xl bg-background/80 border border-border/40">
                    <span className="text-muted-foreground font-bold block mb-1">توضیحات و منطق ایجنت:</span>
                    <p className="text-foreground leading-relaxed">{waitingReviewStep.output.reason}</p>
                  </div>
                )}
              </div>
            )}

            {/* Step Output Preview & Inline Edit Mode */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#ffb703]" />
                  خروجی ثبت‌شده در گام «{waitingReviewStep.name}»:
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
                    rows={8}
                    value={editedOutputText}
                    onChange={(e) => setEditedOutputText(e.target.value)}
                    className="w-full p-4 rounded-[18px] bg-muted/40 border border-[#ffb703]/50 focus:border-[#ffb703] focus:ring-1 focus:ring-[#ffb703] text-xs font-mono outline-none transition leading-relaxed"
                  />
                  <span className="text-[11px] text-muted-foreground block">
                    نکته: در صورت ویرایش، تغییرات شما به عنوان خروجی نهایی این گام ثبت و به ورودی گام‌های بعدی منتقل خواهد شد.
                  </span>
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto rounded-[20px] bg-muted/30 border border-border/70 p-4 text-xs font-mono leading-relaxed dir-ltr text-left">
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
                دستورات و بازخورد اصلاحی برای بازتولید ایجنت (Replay Directive):
              </label>
              <Input
                placeholder="مثال: لحن آموزشی را صمیمی‌تر کن و تمرکز را روی نمونه‌سوالات امتحانی نوبت دوم بگذار..."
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
                  className="gap-2 rounded-[20px] text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-7 shadow-md"
                >
                  {stepActionLoading[waitingReviewStep.key] ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>تایید و استریم گام بعد (Accept & Stream)</span>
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

          <div className="mt-6">
            <Progress value={run.progressPercent} className="h-2.5 bg-muted/60" />
          </div>
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="timeline" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <TabsList className="grid grid-cols-2 sm:grid-cols-6 w-full sm:w-auto h-auto p-1 gap-1">
            <TabsTrigger value="timeline" className="gap-2 text-xs font-bold">
              <Layers className="w-4 h-4" />
              خط زمانی گام‌ها ({steps.length})
            </TabsTrigger>
            <TabsTrigger value="livestream" className="gap-2 text-xs font-bold">
              <Radio className="w-4 h-4 text-emerald-500" />
              استریم زنده ایجنت‌ها ({events.length})
            </TabsTrigger>
            <TabsTrigger value="media" className="gap-2 text-xs font-bold">
              <ImageIcon className="w-4 h-4 text-sky-500" />
              رسانه‌ها ({generatedMedia.length})
            </TabsTrigger>
            <TabsTrigger value="quality" className="gap-2 text-xs font-bold">
              <Sparkles className="w-4 h-4 text-purple-500" />
              کیفیت {quality ? `(${quality.overall})` : ""}
            </TabsTrigger>
            <TabsTrigger value="sources" className="gap-2 text-xs font-bold">
              <BookOpen className="w-4 h-4 text-emerald-500" />
              منابع ({sources.length})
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
              باز کردن همه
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
              const isWaitingReview = step.status === "WAITING_REVIEW";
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

              const detectedImageUrl =
                isLikelyImageUrl(step.output) ||
                isLikelyImageUrl(step.output?.imageUrl) ||
                isLikelyImageUrl(step.output?.heroImageUrl) ||
                isLikelyImageUrl(step.output?.url) ||
                isLikelyImageUrl(step.output?.content);

              const stepEvents = step.events || events.filter((e) => e.stepKey === step.key);

              return (
                <Card
                  key={step.id || step.key}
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
                      {step.errorMessage && (
                        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="font-bold">خطای اجرای گام ({step.errorCode || "ERROR"}):</p>
                            <p className="font-mono whitespace-pre-wrap">{step.errorMessage}</p>
                          </div>
                        </div>
                      )}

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

                      {activeTab === "output" && (
                        <div className="space-y-3">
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

        {/* 2. Real-time Live Stream & Event Console Tab */}
        <TabsContent value="livestream" className="space-y-4">
          <Card className="rounded-[24px] border border-border/70 bg-card overflow-hidden">
            <CardHeader className="p-4 border-b border-border/40 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-5 h-5 text-emerald-500" />
                <CardTitle className="text-sm font-bold">کنسول استریم مستقیم رویدادهای ایجنت‌ها</CardTitle>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {events.length} رویداد دریافتی
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span>پخش مستقیم بلادرنگ</span>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <div className="space-y-2 max-h-[500px] overflow-y-auto font-mono text-xs dir-ltr text-left">
                {events.length > 0 ? (
                  events.map((evt, idx) => (
                    <div
                      key={evt.id || idx}
                      className="p-3 rounded-xl bg-muted/30 border border-border/40 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            className={
                              evt.type?.includes("COMPLETED")
                                ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/30 text-[10px]"
                                : evt.type?.includes("FAILED")
                                ? "bg-rose-500/20 text-rose-500 border-rose-500/30 text-[10px]"
                                : evt.type?.includes("PROGRESS")
                                ? "bg-sky-500/20 text-sky-500 border-sky-500/30 text-[10px]"
                                : "bg-primary/20 text-primary border-primary/30 text-[10px]"
                            }
                          >
                            {evt.type}
                          </Badge>
                          {evt.stepKey && (
                            <span className="text-[11px] font-bold text-foreground">[{evt.stepKey}]</span>
                          )}
                          {evt.progress !== null && evt.progress !== undefined && (
                            <span className="text-[11px] text-primary">{evt.progress}%</span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(evt.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      {evt.message && (
                        <p className="text-foreground/90 font-sans text-xs dir-rtl text-right">
                          {evt.message}
                        </p>
                      )}
                      {evt.metadata && Object.keys(evt.metadata).length > 0 && (
                        <details className="text-[10px] text-muted-foreground mt-1 cursor-pointer">
                          <summary>مشاهده متادیتا</summary>
                          <pre className="mt-1 p-2 rounded bg-background border border-border/40 overflow-x-auto">
                            {JSON.stringify(evt.metadata, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-center text-muted-foreground py-8">در انتظار رویدادهای زنده ایجنت...</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Media Tab */}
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

        {/* 4. Quality Evaluation Tab */}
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

        {/* 5. Sources Tab */}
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

        {/* 6. Claim Verification Tab */}
        <TabsContent value="claims" className="space-y-4">
          <div className="grid gap-3">
            {claims.map((claim, i) => {
              const isSupported = claim.status === "SUPPORTED";
              const isContradicted = claim.status === "CONTRADICTED";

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
