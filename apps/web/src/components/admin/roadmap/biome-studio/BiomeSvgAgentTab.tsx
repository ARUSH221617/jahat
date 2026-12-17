"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Play,
  Square,
  RotateCcw,
  Save,
  Code2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Wand2,
  ShieldCheck,
  TestTube2,
  Sun,
  Moon,
  History,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Textarea } from "@/components/ui/admin/textarea";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Badge } from "@/components/ui/admin/badge";
import { Skeleton } from "@/components/ui/admin/skeleton";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  BIOME_STYLE_PRESETS,
  type BiomeValidationReport,
} from "./types";
import {
  BiomeModelSelector,
  GLOBAL_MODEL_VALUE,
} from "./BiomeModelSelector";
import type { ModelOption } from "@/lib/ai/model-discovery";

interface TimelineEntry {
  id: string;
  type: "status" | "iteration" | "tool_result" | "preview" | "done" | "error";
  label: string;
  detail?: string;
  pass?: boolean;
  iteration?: number;
  timestamp: string;
}

interface SvgCandidate {
  id: string;
  lightSvg: string;
  darkSvg: string;
  score: number | null;
  report: BiomeValidationReport | null;
  summary?: string;
  modelUsed?: string;
  createdAt: string;
}

export interface SavedSvgArtifact {
  svgUrl: string;
  rasterUrl: string;
  darkSvgUrl: string | null;
  darkRasterUrl: string | null;
  previewUrl: string;
  score: number | null;
  report: BiomeValidationReport | null;
  prompt: string;
}

interface BiomeSvgAgentTabProps {
  courseId: string;
  chapterId?: string | null;
  courseTitle?: string;
  chapterTitle?: string;
  tintColor: string;
  tintOpacity: number;
  isDarkPreview: boolean;
  models?: ModelOption[];
  defaultModelName?: string | null;
  modelsLoading?: boolean;
  modelsError?: string | null;
  onRetryModels?: () => void;
  onSvgChange: (payload: {
    lightSvg: string;
    darkSvg: string;
    report: BiomeValidationReport | null;
    score: number | null;
  }) => void;
  onArtifactSaved: (artifact: SavedSvgArtifact) => void;
  onPresetTintSelect?: (tintColor: string) => void;
  onLoadingChange?: (loading: boolean, label?: string) => void;
}

const TOOL_LABELS: Record<string, string> = {
  get_roadmap_geometry: "خواندن قرارداد هندسی نقشه راه",
  validate_svg: "اعتبارسنجی XML و امنیت SVG",
  test_seamless_edges: "تست درز و تکراری‌سازی افقی",
  test_corridor_readability: "تست خوانایی کریدور و HUD",
  test_dark_and_tint: "تست حالت تاریک و تینت محیطی",
  render_preview: "رندر پیش‌نمایش باینری",
};

export function BiomeSvgAgentTab({
  courseId,
  chapterId,
  courseTitle,
  chapterTitle,
  tintColor,
  tintOpacity,
  isDarkPreview,
  models = [],
  defaultModelName = null,
  modelsLoading = false,
  modelsError = null,
  onRetryModels,
  onSvgChange,
  onArtifactSaved,
  onPresetTintSelect,
  onLoadingChange,
}: BiomeSvgAgentTabProps) {
  const [prompt, setPrompt] = useState("");
  const [stylePreset, setStylePreset] = useState("valley");
  const [selectedModel, setSelectedModel] = useState<string>(GLOBAL_MODEL_VALUE);
  const [editInstruction, setEditInstruction] = useState("");

  const [lightSvg, setLightSvg] = useState("");
  const [darkSvg, setDarkSvg] = useState("");
  const [editorMode, setEditorMode] = useState<"light" | "dark">("light");
  const [report, setReport] = useState<BiomeValidationReport | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [summary, setSummary] = useState<string>("");

  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [candidates, setCandidates] = useState<SvgCandidate[]>([]);
  const [activeCandidateId, setActiveCandidateId] = useState<string | null>(null);
  const [savedUrls, setSavedUrls] = useState<{
    svgUrl: string;
    rasterUrl: string;
    darkSvgUrl: string | null;
    darkRasterUrl: string | null;
  } | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<"generate" | "edit" | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const pushTimeline = (entry: Omit<TimelineEntry, "id" | "timestamp">) => {
    setTimeline((prev) => [
      ...prev,
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString("fa-IR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      },
    ]);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    onLoadingChange?.(false);
    pushTimeline({
      type: "status",
      label: "اجرای ایجنت توسط کاربر متوقف شد.",
    });
  };

  const runAgentStream = async (action: "generate" | "edit") => {
    const activePrompt =
      action === "edit" ? editInstruction.trim() : prompt.trim();
    if (!activePrompt) {
      toast.error(
        action === "edit"
          ? "لطفاً دستور ویرایش را وارد کنید."
          : "لطفاً توصیف بایوم مورد نظر را وارد کنید."
      );
      return;
    }
    if (action === "edit" && !lightSvg.trim()) {
      toast.error("ابتدا یک SVG تولید یا وارد کنید.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const explicitModel =
      selectedModel !== GLOBAL_MODEL_VALUE ? selectedModel : undefined;
    const activeModelUsed = explicitModel || defaultModelName || undefined;

    setError(null);
    setLastAction(action);
    setSavedUrls(null);
    setTimeline([]);
    setIsRunning(true);
    pushTimeline({
      type: "status",
      label: explicitModel
        ? "شروع اجرا با مدل انتخابی"
        : "شروع اجرا با مدل پیش‌فرض سیستم",
      detail: activeModelUsed || "System Default",
    });
    onLoadingChange?.(
      true,
      action === "edit"
        ? "ایجنت SVG در حال اصلاح کد و اجرای تست‌ها..."
        : "ایجنت SVG در حال طراحی و اعتبارسنجی بایوم..."
    );

    const payload: Record<string, unknown> = {
      action,
      prompt: activePrompt,
      courseTitle,
      chapterTitle,
      chapterId: chapterId || undefined,
      stylePreset,
      tintColor,
      tintOpacity,
      ...(explicitModel ? { model: explicitModel } : {}),
      ...(action === "edit" ? { svg: lightSvg, darkSvg: darkSvg || lightSvg } : {}),
    };

    try {
      const res = await fetch(`/api/admin/courses/${courseId}/roadmap/biome`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text();
        let message = "خطا در اجرای ایجنت SVG";
        try {
          const parsed = JSON.parse(text);
          message = parsed.error || message;
        } catch {
          if (text) message = text;
        }
        throw new Error(message);
      }

      if (!res.body) {
        throw new Error("پاسخ جریانی (SSE) از سرور دریافت نشد.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      const processEventBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = "message";
        const dataLines: string[] = [];

        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trim());
          }
        }

        if (dataLines.length === 0) return;
        let data: Record<string, any>;
        try {
          data = JSON.parse(dataLines.join("\n"));
        } catch {
          return;
        }

        if (eventName === "status") {
          pushTimeline({
            type: "status",
            label: data.message || "به‌روزرسانی وضعیت ایجنت",
            iteration: data.iteration,
          });
        } else if (eventName === "iteration") {
          pushTimeline({
            type: "iteration",
            label: `تکرار ${data.iteration} از ${data.maxIterations}`,
            detail: data.message,
            iteration: data.iteration,
          });
        } else if (eventName === "tool_result") {
          const toolName = String(data.tool || "tool");
          pushTimeline({
            type: "tool_result",
            label: TOOL_LABELS[toolName] || toolName,
            detail: toolName,
            pass: typeof data.pass === "boolean" ? data.pass : undefined,
            iteration: data.iteration,
          });
        } else if (eventName === "preview") {
          if (data.report) {
            setReport(data.report as BiomeValidationReport);
          }
          if (typeof data.score === "number") {
            setScore(data.score);
          }
          pushTimeline({
            type: "preview",
            label: `پیش‌نمایش تکرار ${data.iteration ?? ""} آماده شد`,
            detail:
              typeof data.score === "number" ? `Score: ${data.score}/100` : undefined,
            iteration: data.iteration,
            pass: data.report?.valid,
          });
        } else if (eventName === "done") {
          const nextLight = String(data.svg || "");
          const nextDark = String(data.darkSvg || nextLight);
          const nextReport = (data.report || null) as BiomeValidationReport | null;
          const nextScore = typeof data.score === "number" ? data.score : null;
          const nextSummary = String(data.summary || "");

          setLightSvg(nextLight);
          setDarkSvg(nextDark);
          setReport(nextReport);
          setScore(nextScore);
          setSummary(nextSummary);

          const candId = `svg-${Date.now()}`;
          setCandidates((prev) =>
            [
              {
                id: candId,
                lightSvg: nextLight,
                darkSvg: nextDark,
                score: nextScore,
                report: nextReport,
                summary: nextSummary,
                modelUsed: activeModelUsed,
                createdAt: new Date().toISOString(),
              },
              ...prev,
            ].slice(0, 8)
          );
          setActiveCandidateId(candId);

          onSvgChange({
            lightSvg: nextLight,
            darkSvg: nextDark,
            report: nextReport,
            score: nextScore,
          });

          if (action === "edit") {
            setEditInstruction("");
          }

          pushTimeline({
            type: "done",
            label: "تولید و بررسی نهایی به پایان رسید",
            detail: nextScore !== null ? `Score: ${nextScore}/100` : undefined,
            pass: nextReport?.valid ?? true,
          });

          toast.success(
            nextScore !== null
              ? `SVG بایوم با امتیاز ${nextScore}/100 آماده شد.`
              : "SVG بایوم آماده شد."
          );
        } else if (eventName === "error") {
          const msg = String(data.error || "خطای نامشخص در ایجنت SVG");
          setError(msg);
          pushTimeline({
            type: "error",
            label: "خطا در اجرای ایجنت",
            detail: msg,
            pass: false,
          });
          toast.error(msg);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() || "";

        for (const part of parts) {
          if (part.trim()) {
            processEventBlock(part);
          }
        }
      }

      if (buffer.trim()) {
        processEventBlock(buffer);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      const message =
        err instanceof Error ? err.message : "خطا در ارتباط با ایجنت SVG";
      setError(message);
      pushTimeline({
        type: "error",
        label: "خطا در اتصال",
        detail: message,
        pass: false,
      });
      toast.error(message);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsRunning(false);
      onLoadingChange?.(false);
    }
  };

  const handleRerunTests = async () => {
    if (!lightSvg.trim()) {
      toast.error("کد SVG روشن خالی است.");
      return;
    }

    setError(null);
    setIsValidating(true);

    try {
      const res = await fetch(`/api/admin/courses/${courseId}/roadmap/biome`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "validate",
          svg: lightSvg,
          darkSvg: darkSvg.trim() ? darkSvg : undefined,
          tintColor,
          tintOpacity,
          includePreview: false,
          isDark: isDarkPreview,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "خطا در اجرای تست‌های اعتبارسنجی");
      }

      const nextReport: BiomeValidationReport = {
        valid: Boolean(data.valid),
        score: typeof data.score === "number" ? data.score : undefined,
        errors: Array.isArray(data.errors) ? data.errors : [],
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        stats: data.stats,
        seam: data.seam,
        corridor: data.corridor,
        darkAndTint: data.darkAndTint,
        darkValidation: data.darkValidation || null,
        darkSeam: data.darkSeam || null,
        darkCorridor: data.darkCorridor || null,
      };

      const nextScore = typeof data.score === "number" ? data.score : null;
      const sanitizedLight = data.sanitizedSvg || lightSvg;
      const sanitizedDark = data.sanitizedDarkSvg || darkSvg;

      setLightSvg(sanitizedLight);
      setDarkSvg(sanitizedDark);
      setReport(nextReport);
      setScore(nextScore);

      onSvgChange({
        lightSvg: sanitizedLight,
        darkSvg: sanitizedDark,
        report: nextReport,
        score: nextScore,
      });

      if (nextReport.valid) {
        toast.success(`تست مجدد انجام شد. امتیاز: ${nextScore ?? "-"}/100`);
      } else {
        toast.warning("اعتبارسنجی خطاهایی را گزارش کرد. لطفاً گزارش تست را بررسی کنید.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در تست مجدد";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsValidating(false);
    }
  };

  const handleSaveArtifact = async () => {
    if (!lightSvg.trim()) {
      toast.error("کد SVG برای ذخیره وجود ندارد.");
      return;
    }
    if (report && !report.valid) {
      toast.error("تا زمانی که خطاهای اعتبارسنجی SVG برطرف نشوند، امکان ذخیره وجود ندارد.");
      return;
    }

    setError(null);
    setIsSaving(true);

    try {
      const res = await fetch(`/api/admin/courses/${courseId}/roadmap/biome`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          svg: lightSvg,
          darkSvg: darkSvg.trim() ? darkSvg : undefined,
          metadata: {
            chapterId: chapterId || undefined,
            prompt: prompt.trim() || undefined,
            tintColor,
            tintOpacity,
          },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.rasterUrl) {
        throw new Error(data.error || "خطا در ذخیره فایل‌های SVG و WebP روی S3");
      }

      setSavedUrls({
        svgUrl: data.svgUrl,
        rasterUrl: data.rasterUrl,
        darkSvgUrl: data.darkSvgUrl || null,
        darkRasterUrl: data.darkRasterUrl || null,
      });

      onArtifactSaved({
        svgUrl: data.svgUrl,
        rasterUrl: data.rasterUrl,
        darkSvgUrl: data.darkSvgUrl || null,
        darkRasterUrl: data.darkRasterUrl || null,
        previewUrl: data.previewUrl || data.rasterUrl,
        score,
        report,
        prompt: prompt.trim(),
      });

      toast.success("فایل‌های SVG و WebP (روشن و تاریک) با موفقیت در فضای ذخیره‌سازی ثبت شدند.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در ذخیره آرتیفکت";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleManualCodeChange = (value: string) => {
    if (editorMode === "light") {
      setLightSvg(value);
      onSvgChange({ lightSvg: value, darkSvg, report, score });
    } else {
      setDarkSvg(value);
      onSvgChange({ lightSvg, darkSvg: value, report, score });
    }
    setSavedUrls(null);
  };

  const handlePickCandidate = (cand: SvgCandidate) => {
    setActiveCandidateId(cand.id);
    setLightSvg(cand.lightSvg);
    setDarkSvg(cand.darkSvg);
    setReport(cand.report);
    setScore(cand.score);
    setSummary(cand.summary || "");
    setSavedUrls(null);
    onSvgChange({
      lightSvg: cand.lightSvg,
      darkSvg: cand.darkSvg,
      report: cand.report,
      score: cand.score,
    });
  };

  const isBusy = isRunning || isValidating || isSaving;

  return (
    <div className="space-y-4">
      {/* Preset & Prompt */}
      {/* Per-Run AI Model Selector */}
      <BiomeModelSelector
        models={models}
        value={selectedModel}
        onChange={setSelectedModel}
        defaultModelName={defaultModelName}
        loading={modelsLoading}
        error={modelsError}
        onRetry={onRetryModels ?? (() => {})}
        disabled={isRunning}
        label="مدل هوش مصنوعی ایجنت SVG (فقط برای همین اجرا)"
      />

      <div className="space-y-2">
        <Label className="text-xs font-semibold">سبک و حال‌وهوای بایوم</Label>
        <div className="flex flex-wrap gap-1.5">
          {BIOME_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              disabled={isRunning}
              onClick={() => {
                setStylePreset(preset.key);
                onPresetTintSelect?.(preset.defaultTint);
                if (!prompt.trim()) setPrompt(preset.promptHint);
              }}
              className={cn(
                "px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all flex items-center gap-1.5",
                stylePreset === preset.key
                  ? "bg-primary/10 border-primary text-primary"
                  : "bg-background border-border hover:border-primary/40 text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: preset.defaultTint }}
              />
              <span>{preset.labelFa}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Per-Run AI Model Selector */}
      <BiomeModelSelector
        models={models}
        value={selectedModel}
        onChange={setSelectedModel}
        defaultModelName={defaultModelName}
        loading={modelsLoading}
        error={modelsError}
        onRetry={onRetryModels ?? (() => {})}
        disabled={isRunning}
        label="مدل هوش مصنوعی ایجنت SVG (فقط برای همین اجرا)"
      />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="biome-svg-prompt" className="text-xs font-semibold">
            دستور طراحی برای ایجنت معمار SVG
          </Label>
          <span className="text-[10px] text-muted-foreground" dir="ltr">
            <bdi>Light + Dark • 1659×948 • Auto-Tested</bdi>
          </span>
        </div>
        <Textarea
          id="biome-svg-prompt"
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={isRunning}
          placeholder="مثال: بندر ساحلی ایرانی در سپیده‌دم با صخره‌های لایه‌لایه نرم، آسمان آرام برای HUD و کریدور فیروزه‌ای بی‌هیاهو..."
          className="text-xs resize-none"
        />
      </div>

      {/* Generate / Stop Buttons */}
      <div className="flex items-center gap-2">
        {isRunning ? (
          <Button
            type="button"
            variant="destructive"
            onClick={handleStop}
            className="gap-1.5 text-xs h-9 flex-1"
          >
            <Square className="w-3.5 h-3.5" />
            <span>توقف ایجنت</span>
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => runAgentStream("generate")}
            disabled={isBusy || !prompt.trim()}
            className="gap-1.5 text-xs h-9 flex-1"
          >
            <Sparkles className="w-4 h-4" />
            <span>ساخت با ایجنت SVG</span>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          onClick={handleSaveArtifact}
          disabled={isBusy || !lightSvg.trim() || (report !== null && !report.valid)}
          className="gap-1.5 text-xs h-9 shrink-0 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          <span>{savedUrls ? "ذخیره مجدد در S3" : "ذخیره آرتیفکت در S3"}</span>
        </Button>
      </div>

      {savedUrls && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            نسخه‌های <bdi dir="ltr">.svg</bdi> و <bdi dir="ltr">.webp</bdi> در فضای ذخیره‌سازی ثبت شدند. اکنون می‌توانید با دکمه «اعمال پس‌زمینه» آن را روی نقشه راه قرار دهید.
          </span>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-destructive">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">خطا در ایجنت SVG</p>
              <p className="text-[11px] opacity-90">{error}</p>
            </div>
          </div>
          {lastAction && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1 shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={() => runAgentStream(lastAction)}
            >
              <RotateCcw className="w-3 h-3" />
              <span>تلاش مجدد</span>
            </Button>
          )}
        </div>
      )}

      {/* Agent Tool-Call Timeline */}
      {(timeline.length > 0 || isRunning) && (
        <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 text-primary" />
              <span>گزارش زنده اجرای ابزارهای ایجنت</span>
            </span>
            {isRunning && (
              <span className="inline-flex items-center gap-1 text-[10px] text-primary">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>در حال اجرا...</span>
              </span>
            )}
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
            {timeline.length === 0 && isRunning ? (
              <div className="space-y-1.5">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-4/5" />
              </div>
            ) : (
              timeline.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 text-[11px] bg-background/80 border border-border/50 rounded-lg px-2.5 py-1.5"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {item.pass === true ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : item.pass === false ? (
                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 text-primary/70 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {item.label}
                      </p>
                      {item.detail && (
                        <p className="text-[10px] text-muted-foreground truncate" dir="ltr">
                          <bdi>{item.detail}</bdi>
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0 font-mono" dir="ltr">
                    <bdi>{item.timestamp}</bdi>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Structured SVG Test Report */}
      {report && (
        <div className="rounded-xl border border-border/70 bg-card p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TestTube2 className="w-4 h-4 text-primary" />
              <span className="text-xs font-bold">گزارش تست و اعتبارسنجی SVG</span>
            </div>
            <div className="flex items-center gap-2">
              {score !== null && (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px] font-mono font-bold",
                    score >= 85
                      ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10"
                      : score >= 65
                        ? "border-amber-500/40 text-amber-700 dark:text-amber-400 bg-amber-500/10"
                        : "border-rose-500/40 text-rose-700 dark:text-rose-400 bg-rose-500/10"
                  )}
                  dir="ltr"
                >
                  <bdi>{score} / 100</bdi>
                </Badge>
              )}
              <Badge
                variant={report.valid ? "default" : "destructive"}
                className="text-[10px]"
              >
                {report.valid ? "معتبر و امن" : "نیازمند اصلاح"}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            {/* XML / Security & Size */}
            <div className="rounded-lg border border-border/60 bg-muted/30 p-2 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">XML و امنیت</span>
                {report.valid ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                )}
              </div>
              <p className="font-mono font-semibold text-foreground" dir="ltr">
                <bdi>
                  {report.stats
                    ? `${(report.stats.bytes / 1024).toFixed(1)} KB`
                    : "—"}
                </bdi>
              </p>
              <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">
                <bdi>
                  {report.stats
                    ? `${report.stats.elements} els • ${report.stats.paths} paths`
                    : "1659×948"}
                </bdi>
              </p>
            </div>

            {/* Seam Test */}
            <div className="rounded-lg border border-border/60 bg-muted/30 p-2 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">تست درز افقی</span>
                {report.seam?.pass ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                )}
              </div>
              <p className="font-mono font-semibold text-foreground" dir="ltr">
                <bdi>
                  Δ {report.seam ? report.seam.meanDelta.toFixed(1) : "—"}
                </bdi>
              </p>
              <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">
                <bdi>
                  max {report.seam ? report.seam.maxDelta.toFixed(1) : "—"}
                </bdi>
              </p>
            </div>

            {/* Corridor Clutter */}
            <div className="rounded-lg border border-border/60 bg-muted/30 p-2 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">شلوغی کریدور</span>
                {report.corridor?.pass ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                )}
              </div>
              <p className="font-mono font-semibold text-foreground" dir="ltr">
                <bdi>
                  {report.corridor
                    ? report.corridor.corridorClutterScore.toFixed(1)
                    : "—"}
                </bdi>
              </p>
              <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">
                <bdi>
                  HUD {report.corridor ? report.corridor.hudClutterScore.toFixed(1) : "—"}
                </bdi>
              </p>
            </div>

            {/* Dark & Tint */}
            <div className="rounded-lg border border-border/60 bg-muted/30 p-2 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">تاریک و تینت</span>
                {report.darkAndTint?.pass ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                )}
              </div>
              <p className="font-mono font-semibold text-foreground" dir="ltr">
                <bdi>tint ≤ 0.14</bdi>
              </p>
              <p className="text-[10px] text-muted-foreground">
                {report.darkAndTint?.pass ? "تایید شده" : "نیازمند بررسی"}
              </p>
            </div>
          </div>

          {summary && (
            <p className="text-[11px] text-muted-foreground leading-relaxed" dir="auto">
              {summary}
            </p>
          )}

          {(report.errors.length > 0 || report.warnings.length > 0) && (
            <div className="space-y-1 text-[11px]">
              {report.errors.map((errMsg, i) => (
                <div
                  key={`err-${i}`}
                  className="text-rose-700 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-2 py-1"
                  dir="ltr"
                >
                  <bdi>{errMsg}</bdi>
                </div>
              ))}
              {report.warnings.map((warnMsg, i) => (
                <div
                  key={`warn-${i}`}
                  className="text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-md px-2 py-1"
                  dir="ltr"
                >
                  <bdi>{warnMsg}</bdi>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Follow-up AI Edit Instruction */}
      {lightSvg.trim() && (
        <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
          <Label htmlFor="biome-svg-edit" className="text-xs font-semibold flex items-center gap-1.5">
            <Wand2 className="w-3.5 h-3.5 text-primary" />
            <span>اصلاح بعدی با ایجنت (Follow-up Edit)</span>
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="biome-svg-edit"
              value={editInstruction}
              onChange={(e) => setEditInstruction(e.target.value)}
              disabled={isBusy}
              placeholder="مثال: چند ابر لطیف به آسمان اضافه کن و کریدور میانی را کمی ساده‌تر کن..."
              className="text-xs h-9 flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  runAgentStream("edit");
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => runAgentStream("edit")}
              disabled={isBusy || !editInstruction.trim()}
              className="h-9 text-xs gap-1.5 shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>اعمال اصلاح</span>
            </Button>
          </div>
        </div>
      )}

      {/* LTR-Isolated SVG Code Inspector */}
      <div className="rounded-xl border border-border/70 bg-muted/20 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-border/60 bg-muted/40">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold">بازرس و ویرایشگر کد SVG</span>
            <div className="flex items-center rounded-md border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setEditorMode("light")}
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] flex items-center gap-1 transition-colors",
                  editorMode === "light"
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sun className="w-3 h-3" />
                <span>Light SVG</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("dark")}
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] flex items-center gap-1 transition-colors",
                  editorMode === "dark"
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Moon className="w-3 h-3" />
                <span>Dark SVG</span>
              </button>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRerunTests}
            disabled={isBusy || !lightSvg.trim()}
            className="h-7 text-[11px] gap-1"
          >
            {isValidating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <TestTube2 className="w-3 h-3" />
            )}
            <span>تست مجدد</span>
          </Button>
        </div>

        <div dir="ltr" className="p-2">
          <textarea
            value={editorMode === "light" ? lightSvg : darkSvg}
            onChange={(e) => handleManualCodeChange(e.target.value)}
            disabled={isRunning}
            spellCheck={false}
            dir="ltr"
            placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948">...</svg>'
            className="w-full h-44 font-mono text-[11px] leading-relaxed bg-slate-950 text-slate-100 border border-slate-800 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-y"
          />
        </div>
      </div>

      {/* Version History */}
      {candidates.length > 1 && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            <span>نسخه‌های قبلی SVG</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {candidates.map((cand, idx) => (
              <button
                key={cand.id}
                type="button"
                onClick={() => handlePickCandidate(cand)}
                className={cn(
                  "px-2.5 py-1 rounded-lg border text-[11px] transition-colors flex items-center gap-1.5",
                  cand.id === activeCandidateId
                    ? "bg-primary/10 border-primary text-primary font-semibold"
                    : "bg-background border-border text-muted-foreground hover:border-primary/40"
                )}
              >
                <span>نسخه {candidates.length - idx}</span>
                {cand.score !== null && (
                  <bdi dir="ltr" className="font-mono text-[10px]">
                    ({cand.score})
                  </bdi>
                )}
                {cand.modelUsed && (
                  <Badge
                    variant="secondary"
                    className="text-[9px] h-4 px-1 font-mono max-w-[120px] truncate"
                  >
                    <bdi dir="ltr">{cand.modelUsed}</bdi>
                  </Badge>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
