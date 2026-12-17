"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Wand2,
  RotateCcw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  History,
  Check,
  Loader2,
  ShieldCheck,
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
  COMPOSITION_GUARDRAILS,
  type BiomeStylePreset,
} from "./types";
import {
  BiomeModelSelector,
  GLOBAL_MODEL_VALUE,
} from "./BiomeModelSelector";
import type { ModelOption } from "@/lib/ai/model-discovery";

export interface ImageCandidate {
  id: string;
  url: string;
  prompt: string;
  editInstruction?: string;
  presetKey?: string;
  modelUsed?: string;
  createdAt: string;
}

interface BiomeImageTabProps {
  currentImageUrl?: string | null;
  initialPrompt?: string;
  models?: ModelOption[];
  defaultModelName?: string | null;
  modelsLoading?: boolean;
  modelsError?: string | null;
  onRetryModels?: () => void;
  onSelectImage: (url: string, meta: { prompt: string; presetKey?: string }) => void;
  onPresetTintSelect?: (tintColor: string) => void;
  onLoadingChange?: (loading: boolean, label?: string) => void;
}

export function BiomeImageTab({
  currentImageUrl,
  initialPrompt = "",
  models = [],
  defaultModelName = null,
  modelsLoading = false,
  modelsError = null,
  onRetryModels,
  onSelectImage,
  onPresetTintSelect,
  onLoadingChange,
}: BiomeImageTabProps) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [selectedPreset, setSelectedPreset] = useState<string>("valley");
  const [selectedModel, setSelectedModel] = useState<string>(GLOBAL_MODEL_VALUE);
  const [editInstruction, setEditInstruction] = useState("");
  const [showGuardrails, setShowGuardrails] = useState(false);

  const [candidates, setCandidates] = useState<ImageCandidate[]>(() =>
    currentImageUrl
      ? [
          {
            id: "initial",
            url: currentImageUrl,
            prompt: initialPrompt || "تصویر فعلی",
            createdAt: new Date().toISOString(),
          },
        ]
      : []
  );
  const [activeCandidateId, setActiveCandidateId] = useState<string | null>(
    currentImageUrl ? "initial" : null
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMode, setLastFailedMode] = useState<"generate" | "edit" | null>(
    null
  );

  const isBusy = isGenerating || isEditing;
  const activeUrl =
    candidates.find((c) => c.id === activeCandidateId)?.url ||
    currentImageUrl ||
    null;

  const handleSelectPreset = (preset: BiomeStylePreset) => {
    setSelectedPreset(preset.key);
    if (!prompt.trim()) {
      setPrompt(preset.promptHint);
    }
    onPresetTintSelect?.(preset.defaultTint);
  };

  const buildFullPrompt = (userText: string): string => {
    const presetObj = BIOME_STYLE_PRESETS.find((p) => p.key === selectedPreset);
    const parts = [userText.trim()];
    if (presetObj && !userText.toLowerCase().includes(presetObj.labelEn.toLowerCase())) {
      parts.push(`style: ${presetObj.labelEn} (${presetObj.promptHint})`);
    }
    parts.push(COMPOSITION_GUARDRAILS);
    return parts.filter(Boolean).join(", ");
  };

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      toast.error("لطفاً ابتدا توضیح تصویر مورد نظر را وارد کنید.");
      return;
    }

    setError(null);
    setLastFailedMode(null);
    setIsGenerating(true);
    onLoadingChange?.(true, "در حال تولید تصویر پس‌زمینه با هوش مصنوعی...");

    try {
      const fullPrompt = buildFullPrompt(trimmed);
      const effectiveModel =
        selectedModel !== GLOBAL_MODEL_VALUE ? selectedModel : undefined;
      const res = await fetch("/api/admin/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: fullPrompt,
          size: "16:9",
          outputFormat: "webp",
          ...(effectiveModel ? { model: effectiveModel } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || "خطا در تولید تصویر پس‌زمینه");
      }

      const candidate: ImageCandidate = {
        id: `img-${Date.now()}`,
        url: data.url,
        prompt: trimmed,
        presetKey: selectedPreset,
        modelUsed: effectiveModel || defaultModelName || undefined,
        createdAt: new Date().toISOString(),
      };

      setCandidates((prev) => [candidate, ...prev].slice(0, 12));
      setActiveCandidateId(candidate.id);
      onSelectImage(candidate.url, { prompt: trimmed, presetKey: selectedPreset });
      toast.success("تصویر پس‌زمینه جدید با موفقیت تولید شد.");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "خطا در ارتباط با سرویس تولید تصویر";
      setError(message);
      setLastFailedMode("generate");
      toast.error(message);
    } finally {
      setIsGenerating(false);
      onLoadingChange?.(false);
    }
  };

  const handleAiEdit = async () => {
    if (!activeUrl) {
      toast.error("ابتدا یک تصویر تولید یا انتخاب کنید تا بتوانید آن را ویرایش نمایید.");
      return;
    }
    const instruction = editInstruction.trim();
    if (!instruction) {
      toast.error("لطفاً دستور ویرایش را وارد کنید.");
      return;
    }

    setError(null);
    setLastFailedMode(null);
    setIsEditing(true);
    onLoadingChange?.(true, "در حال اعمال ویرایش هوشمند روی تصویر...");

    try {
      const basePrompt = prompt.trim() || "roadmap biome background";
      const effectiveModel =
        selectedModel !== GLOBAL_MODEL_VALUE ? selectedModel : undefined;
      const res = await fetch("/api/admin/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${basePrompt}, ${instruction}, ${COMPOSITION_GUARDRAILS}`,
          size: "16:9",
          outputFormat: "webp",
          referenceImage: activeUrl,
          editInstruction: `${instruction}. Preserve seamless horizontal edges and keep the 33%-52% middle band calm and uncluttered.`,
          ...(effectiveModel ? { model: effectiveModel } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || "خطا در ویرایش تصویر با هوش مصنوعی");
      }

      const candidate: ImageCandidate = {
        id: `edit-${Date.now()}`,
        url: data.url,
        prompt: basePrompt,
        editInstruction: instruction,
        presetKey: selectedPreset,
        modelUsed: effectiveModel || defaultModelName || undefined,
        createdAt: new Date().toISOString(),
      };

      setCandidates((prev) => [candidate, ...prev].slice(0, 12));
      setActiveCandidateId(candidate.id);
      onSelectImage(candidate.url, { prompt: basePrompt, presetKey: selectedPreset });
      setEditInstruction("");
      toast.success("ویرایش هوشمند با موفقیت اعمال شد.");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "خطا در ویرایش تصویر";
      setError(message);
      setLastFailedMode("edit");
      toast.error(message);
    } finally {
      setIsEditing(false);
      onLoadingChange?.(false);
    }
  };

  const handlePickCandidate = (candidate: ImageCandidate) => {
    setActiveCandidateId(candidate.id);
    onSelectImage(candidate.url, {
      prompt: candidate.prompt,
      presetKey: candidate.presetKey,
    });
  };

  return (
    <div className="space-y-4">
      {/* Style Presets */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-foreground">
          سبک و تم محیطی (Style Preset)
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {BIOME_STYLE_PRESETS.map((preset) => {
            const isSelected = selectedPreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                disabled={isBusy}
                onClick={() => handleSelectPreset(preset)}
                className={cn(
                  "px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-all flex items-center gap-1.5",
                  isSelected
                    ? "bg-primary/10 border-primary text-primary"
                    : "bg-background border-border hover:border-primary/40 text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: preset.defaultTint }}
                />
                <span>{preset.labelFa}</span>
              </button>
            );
          })}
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
        disabled={isBusy}
        label="مدل تولید تصویر (فقط برای همین اجرا)"
      />

      {/* Prompt Textarea */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="biome-image-prompt" className="text-xs font-semibold">
            توصیف پس‌زمینه (فارسی یا انگلیسی)
          </Label>
          <span className="text-[10px] text-muted-foreground" dir="ltr">
            <bdi>16:9 • WebP • Seamless</bdi>
          </span>
        </div>
        <Textarea
          id="biome-image-prompt"
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={isBusy}
          placeholder="مثال: دره سرسبز ایرانی در سپیده‌دم با تپه‌های نرم و افق آرام فیروزه‌ای..."
          className="text-xs resize-none"
        />

        {/* Collapsible Auto-Appended Guardrails */}
        <div className="rounded-lg border border-border/60 bg-muted/30">
          <button
            type="button"
            onClick={() => setShowGuardrails((v) => !v)}
            className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>گاردریل‌های ترکیب‌بندی خودکار (تکراری‌سازی، کریدور آرام، بدون متن)</span>
            </span>
            {showGuardrails ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          {showGuardrails && (
            <div
              className="px-3 pb-2 text-[10px] font-mono text-muted-foreground border-t border-border/40 pt-1.5"
              dir="ltr"
            >
              <bdi>{COMPOSITION_GUARDRAILS}</bdi>
            </div>
          )}
        </div>
      </div>

      {/* Primary Action */}
      <div className="flex items-center gap-2">
        <Button
          type="button"
          onClick={handleGenerate}
          disabled={isBusy || !prompt.trim()}
          className="gap-1.5 text-xs h-9 flex-1"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{isGenerating ? "در حال تولید تصویر..." : "تولید تصویر جدید"}</span>
        </Button>
      </div>

      {/* AI Edit Current Image */}
      <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2">
        <Label
          htmlFor="biome-image-edit"
          className="text-xs font-semibold flex items-center gap-1.5"
        >
          <Wand2 className="w-3.5 h-3.5 text-primary" />
          <span>ویرایش هوشمند تصویر فعلی (AI Edit)</span>
        </Label>
        <div className="flex items-center gap-2">
          <Input
            id="biome-image-edit"
            value={editInstruction}
            onChange={(e) => setEditInstruction(e.target.value)}
            disabled={isBusy || !activeUrl}
            placeholder="مثال: بخش میانی را آرام‌تر کن یا یک نسخه شبانه تیره‌تر بساز..."
            className="text-xs h-9 flex-1"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleAiEdit();
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleAiEdit}
            disabled={isBusy || !activeUrl || !editInstruction.trim()}
            className="h-9 text-xs gap-1.5 shrink-0"
          >
            {isEditing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>ویرایش با AI</span>
          </Button>
        </div>
      </div>

      {/* Error Banner with Retry */}
      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-destructive">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">عملیات با خطا مواجه شد</p>
              <p className="text-[11px] opacity-90">{error}</p>
            </div>
          </div>
          {lastFailedMode && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1 shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={() =>
                lastFailedMode === "edit" ? handleAiEdit() : handleGenerate()
              }
            >
              <RotateCcw className="w-3 h-3" />
              <span>تلاش مجدد</span>
            </Button>
          )}
        </div>
      )}

      {/* Candidate History */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
            <History className="w-3.5 h-3.5" />
            <span>تاریخچه نسخه‌های تولیدشده</span>
          </span>
          {candidates.length > 0 && (
            <Badge variant="outline" className="text-[10px]">
              <bdi>{candidates.length}</bdi> نسخه
            </Badge>
          )}
        </div>

        {isBusy && candidates.length === 0 ? (
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="aspect-[16/9] rounded-lg" />
            <Skeleton className="aspect-[16/9] rounded-lg" />
            <Skeleton className="aspect-[16/9] rounded-lg" />
          </div>
        ) : candidates.length === 0 ? (
          <p className="text-[11px] text-muted-foreground bg-muted/30 border border-dashed border-border rounded-lg p-3 text-center">
            پس از تولید تصویر، نسخه‌های قبلی برای مقایسه و بازگشت اینجا ذخیره می‌شوند.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {candidates.map((cand, idx) => {
              const isActive = cand.id === activeCandidateId;
              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => handlePickCandidate(cand)}
                  className={cn(
                    "relative group rounded-lg overflow-hidden border-2 transition-all text-right",
                    isActive
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border/70 hover:border-primary/50"
                  )}
                  title={cand.editInstruction || cand.prompt}
                >
                  <div className="aspect-[16/9] bg-muted relative">
                    <img
                      src={cand.url}
                      alt={`نسخه ${candidates.length - idx}`}
                      className="w-full h-full object-cover block"
                    />
                    {isActive && (
                      <span className="absolute top-1 right-1 bg-primary text-primary-foreground rounded-full p-0.5 shadow">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {cand.modelUsed && (
                      <span
                        className="absolute top-1 left-1 bg-black/65 text-white text-[8px] px-1 py-0.5 rounded font-mono max-w-[75%] truncate"
                        title={cand.modelUsed}
                      >
                        <bdi dir="ltr">{cand.modelUsed}</bdi>
                      </span>
                    )}
                    {cand.editInstruction && (
                      <span className="absolute bottom-1 left-1 bg-black/65 text-white text-[9px] px-1 py-0.5 rounded">
                        ویرایش AI
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
