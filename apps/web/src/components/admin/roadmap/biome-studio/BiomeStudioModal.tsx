"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/admin/tabs";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Badge } from "@/components/ui/admin/badge";
import {
  Sparkles,
  Image as ImageIcon,
  Code2,
  Link2,
  RotateCcw,
  Layers,
  Globe,
  CheckCircle2,
  Palette,
} from "lucide-react";
import { toast } from "sonner";
import { BiomePreviewCanvas } from "./BiomePreviewCanvas";
import { BiomeImageTab } from "./BiomeImageTab";
import { BiomeSvgAgentTab, type SavedSvgArtifact } from "./BiomeSvgAgentTab";
import type { ModelOption } from "@/lib/ai/model-discovery";
import type { BiomeStudioModelsDefaults } from "@/lib/ai/biome-models";
import {
  clampTintOpacity,
  type BiomeAssetVariant,
  type BiomeScope,
  type BiomeValidationReport,
  type RoadmapBackgroundConfig,
} from "./types";

interface BiomeStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  chapters: Array<{ id: string; title: string }>;
  backgroundConfig?: RoadmapBackgroundConfig | null;
  onApply: (
    scope: BiomeScope,
    chapterId: string | null,
    variant: BiomeAssetVariant | null
  ) => void;
}

export function BiomeStudioModal({
  isOpen,
  onClose,
  courseId,
  courseTitle,
  chapters,
  backgroundConfig,
  onApply,
}: BiomeStudioModalProps) {
  const [activeTab, setActiveTab] = useState<"image" | "svg" | "custom">("image");
  const [scope, setScope] = useState<BiomeScope>("default");
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    chapters[0]?.id || ""
  );

  // Shared preview & active variant state
  const [isDarkPreview, setIsDarkPreview] = useState(false);
  const [tintColor, setTintColor] = useState("#2D38C8");
  const [tintOpacity, setTintOpacity] = useState(0.06);

  // Live preview assets
  const [lightImageUrl, setLightImageUrl] = useState<string | null>(null);
  const [darkImageUrl, setDarkImageUrl] = useState<string | null>(null);
  const [lightSvg, setLightSvg] = useState<string | null>(null);
  const [darkSvg, setDarkSvg] = useState<string | null>(null);
  const [svgReport, setSvgReport] = useState<BiomeValidationReport | null>(null);
  const [svgScore, setSvgScore] = useState<number | null>(null);
  const [savedSvgUrls, setSavedSvgUrls] = useState<{
    svgUrl: string;
    rasterUrl: string;
    darkSvgUrl: string | null;
    darkRasterUrl: string | null;
  } | null>(null);

  // Custom URL / Reset tab inputs
  const [customLightUrl, setCustomLightUrl] = useState("");
  const [customDarkUrl, setCustomDarkUrl] = useState("");

  // Metadata
  const [lastSource, setLastSource] = useState<
    "ai_image" | "svg_agent" | "upload" | "preset"
  >("ai_image");
  const [lastPrompt, setLastPrompt] = useState<string>("");
  const [lastPresetKey, setLastPresetKey] = useState<string | null>(null);

  // Shared loading state reflected on BiomePreviewCanvas
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewLoadingLabel, setPreviewLoadingLabel] = useState<string>("");

  // Scoped AI model discovery state (read-only)
  const [imageModels, setImageModels] = useState<ModelOption[]>([]);
  const [svgModels, setSvgModels] = useState<ModelOption[]>([]);
  const [modelDefaults, setModelDefaults] = useState<BiomeStudioModelsDefaults>({
    imageGen: null,
    svgGen: null,
  });
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [modelsReloadKey, setModelsReloadKey] = useState(0);

  const handleRetryModels = useCallback(() => {
    setModelsReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    let active = true;

    async function loadBiomeModels() {
      setModelsLoading(true);
      setModelsError(null);
      try {
        const res = await fetch("/api/admin/ai/biome-models", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "خطا در دریافت لیست مدل‌های هوش مصنوعی");
        }
        if (!active) return;
        setImageModels(Array.isArray(data.imageModels) ? data.imageModels : []);
        setSvgModels(Array.isArray(data.svgModels) ? data.svgModels : []);
        setModelDefaults({
          imageGen: data.defaults?.imageGen ?? null,
          svgGen: data.defaults?.svgGen ?? null,
        });
      } catch (err: unknown) {
        if (!active) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setModelsError(
          err instanceof Error ? err.message : "خطا در ارتباط با سرویس مدل‌ها"
        );
      } finally {
        if (active) {
          setModelsLoading(false);
        }
      }
    }

    loadBiomeModels();
    return () => {
      active = false;
      controller.abort();
    };
  }, [isOpen, modelsReloadKey]);

  const currentChapterTitle = useMemo(() => {
    if (scope !== "chapter" || !selectedChapterId) return undefined;
    return chapters.find((ch) => ch.id === selectedChapterId)?.title;
  }, [scope, selectedChapterId, chapters]);

  const currentSavedVariant = useMemo(() => {
    if (!backgroundConfig) return null;
    if (scope === "chapter" && selectedChapterId) {
      return backgroundConfig.chapters?.[selectedChapterId] || null;
    }
    return backgroundConfig.default || null;
  }, [backgroundConfig, scope, selectedChapterId]);

  // Sync studio preview state when modal opens or scope/chapter changes
  useEffect(() => {
    if (!isOpen) return;
    const v = currentSavedVariant;
    setLightImageUrl(v?.rasterUrl || null);
    setDarkImageUrl(v?.darkRasterUrl || null);
    setLightSvg(null);
    setDarkSvg(null);
    setSavedSvgUrls(
      v?.svgUrl && v?.rasterUrl
        ? {
            svgUrl: v.svgUrl,
            rasterUrl: v.rasterUrl,
            darkSvgUrl: v.darkSvgUrl || null,
            darkRasterUrl: v.darkRasterUrl || null,
          }
        : null
    );
    setCustomLightUrl(v?.rasterUrl || "");
    setCustomDarkUrl(v?.darkRasterUrl || "");
    setTintColor(v?.tintColor || "#2D38C8");
    setTintOpacity(
      typeof v?.tintOpacity === "number" ? clampTintOpacity(v.tintOpacity) : 0.06
    );
    setLastPrompt(v?.prompt || "");
    setLastPresetKey(v?.presetKey || null);
    setLastSource(v?.source || "ai_image");
    setSvgScore(v?.validationScore ?? null);
    setSvgReport(v?.validationReport ?? null);
    if (v?.source === "svg_agent") {
      setActiveTab("svg");
    } else if (v?.source === "upload") {
      setActiveTab("custom");
    }
  }, [isOpen, scope, selectedChapterId, currentSavedVariant]);

  const handleLoadingChange = (loading: boolean, label?: string) => {
    setPreviewLoading(loading);
    if (label) setPreviewLoadingLabel(label);
  };

  const handleImageSelected = (
    url: string,
    meta: { prompt: string; presetKey?: string }
  ) => {
    setLightImageUrl(url);
    setLightSvg(null);
    setDarkSvg(null);
    setSavedSvgUrls(null);
    setLastSource("ai_image");
    setLastPrompt(meta.prompt);
    setLastPresetKey(meta.presetKey || null);
    setCustomLightUrl(url);
  };

  const handleSvgChange = (payload: {
    lightSvg: string;
    darkSvg: string;
    report: BiomeValidationReport | null;
    score: number | null;
  }) => {
    setLightSvg(payload.lightSvg);
    setDarkSvg(payload.darkSvg);
    // Show live SVG in preview canvas rather than stale raster URL
    setLightImageUrl(null);
    setDarkImageUrl(null);
    setSvgReport(payload.report);
    setSvgScore(payload.score);
    setLastSource("svg_agent");
    setSavedSvgUrls(null);
  };

  const handleSvgArtifactSaved = (artifact: SavedSvgArtifact) => {
    setSavedSvgUrls({
      svgUrl: artifact.svgUrl,
      rasterUrl: artifact.rasterUrl,
      darkSvgUrl: artifact.darkSvgUrl,
      darkRasterUrl: artifact.darkRasterUrl,
    });
    setLightImageUrl(artifact.rasterUrl);
    setDarkImageUrl(artifact.darkRasterUrl);
    setCustomLightUrl(artifact.rasterUrl);
    setCustomDarkUrl(artifact.darkRasterUrl || "");
    setSvgScore(artifact.score);
    setSvgReport(artifact.report);
    setLastPrompt(artifact.prompt);
    setLastSource("svg_agent");
  };

  const handleApplyCustomUrls = () => {
    const light = customLightUrl.trim();
    const dark = customDarkUrl.trim();
    if (!light) {
      toast.error("لطفاً آدرس تصویر اصلی (روشن) را وارد کنید.");
      return;
    }
    try {
      new URL(light);
      if (dark) new URL(dark);
    } catch {
      toast.error("فرمت URL واردشده معتبر نیست.");
      return;
    }
    setLightImageUrl(light);
    setDarkImageUrl(dark || null);
    setLightSvg(null);
    setDarkSvg(null);
    setSavedSvgUrls(null);
    setLastSource("upload");
    toast.success("لینک سفارشی در پیش‌نمایش بارگذاری شد.");
  };

  const handleResetScope = () => {
    onApply(scope, scope === "chapter" ? selectedChapterId : null, null);
    setLightImageUrl(null);
    setDarkImageUrl(null);
    setLightSvg(null);
    setDarkSvg(null);
    setSavedSvgUrls(null);
    setCustomLightUrl("");
    setCustomDarkUrl("");
    toast.info(
      scope === "chapter"
        ? "تنظیمات سفارشی این فصل پاک شد و به پیش‌فرض نقشه راه بازگشت."
        : "پس‌زمینه پیش‌فرض نقشه راه به حالت اولیه بازگردانده شد."
    );
    onClose();
  };

  const handleApplyToRoadmap = () => {
    if (scope === "chapter" && !selectedChapterId) {
      toast.error("لطفاً یک فصل را انتخاب کنید.");
      return;
    }

    const effectiveRasterUrl = savedSvgUrls?.rasterUrl || lightImageUrl;
    const effectiveDarkRasterUrl =
      savedSvgUrls?.darkRasterUrl || darkImageUrl || null;

    if (activeTab === "svg" && lightSvg && !savedSvgUrls?.rasterUrl) {
      toast.error(
        "برای استفاده در اپلیکیشن، ابتدا روی «ذخیره آرتیفکت در S3» کلیک کنید تا فایل‌های SVG و WebP آپلود شوند."
      );
      return;
    }

    if (!effectiveRasterUrl) {
      toast.error("ابتدا یک پس‌زمینه بسازید، انتخاب کنید یا آدرس معتبر وارد نمایید.");
      return;
    }

    const nextVersion = (currentSavedVariant?.version || 0) + 1;
    const variant: BiomeAssetVariant = {
      source: lastSource,
      presetKey: lastPresetKey,
      svgUrl: savedSvgUrls?.svgUrl || currentSavedVariant?.svgUrl || null,
      rasterUrl: effectiveRasterUrl,
      darkSvgUrl:
        savedSvgUrls?.darkSvgUrl || currentSavedVariant?.darkSvgUrl || null,
      darkRasterUrl: effectiveDarkRasterUrl,
      tintColor,
      tintOpacity: clampTintOpacity(tintOpacity),
      prompt: lastPrompt || null,
      validationScore: svgScore,
      validationReport: svgReport,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };

    onApply(scope, scope === "chapter" ? selectedChapterId : null, variant);
    toast.success(
      scope === "chapter"
        ? `پس‌زمینه فصل «${currentChapterTitle || ""}» اعمال شد. برای ثبت نهایی، «ذخیره نقشه راه» را بزنید.`
        : "پس‌زمینه پیش‌فرض نقشه راه اعمال شد. برای ثبت نهایی، «ذخیره نقشه راه» را بزنید."
    );
    onClose();
  };

  const canApply =
    Boolean(savedSvgUrls?.rasterUrl || lightImageUrl) &&
    !(activeTab === "svg" && lightSvg && !savedSvgUrls?.rasterUrl);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl sm:max-w-6xl xl:max-w-7xl w-[95vw] max-h-[92vh] overflow-hidden flex flex-col p-0 gap-0">
        {/* Header */}
        <DialogHeader className="px-6 py-4 rtl:pl-14 ltr:pr-14 border-b border-border/70 bg-card/80 shrink-0 text-right">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                  <Palette className="w-5 h-5" />
                </div>
                <DialogTitle className="text-base font-bold">
                  استودیوی پس‌زمینه و بایوم نقشه راه
                </DialogTitle>
                <Badge variant="outline" className="text-[10px]">
                  دوحالته: AI Image + SVG Agent
                </Badge>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                ساخت و تست پس‌زمینه پیوسته (Seamless) با تطابق دقیق هندسی با اپلیکیشن فلاتر (<bdi dir="ltr" className="font-mono">1659×948</bdi>)
              </DialogDescription>
            </div>

            {/* Target Scope Switcher */}
            <div className="flex flex-wrap items-center gap-2 bg-muted/50 border border-border/70 rounded-xl p-1.5">
              <button
                type="button"
                onClick={() => setScope("default")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  scope === "default"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>کل نقشه راه (پیش‌فرض)</span>
              </button>

              <button
                type="button"
                disabled={chapters.length === 0}
                onClick={() => {
                  setScope("chapter");
                  if (!selectedChapterId && chapters[0]) {
                    setSelectedChapterId(chapters[0].id);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                  scope === "chapter"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>فصل مشخص (Override)</span>
              </button>

              {scope === "chapter" && chapters.length > 0 && (
                <select
                  value={selectedChapterId}
                  onChange={(e) => setSelectedChapterId(e.target.value)}
                  className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  {chapters.map((ch) => {
                    const hasOverride = Boolean(
                      backgroundConfig?.chapters?.[ch.id]?.rasterUrl
                    );
                    return (
                      <option key={ch.id} value={ch.id}>
                        {ch.title}
                        {hasOverride ? " ✓" : ""}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Body: Split View (Controls + Shared Live Preview Canvas) */}
        <div className="flex-1 overflow-y-auto px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Controls Column */}
          <div className="lg:col-span-5 flex flex-col gap-4 min-w-0">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as "image" | "svg" | "custom")}
              className="w-full"
            >
              <TabsList className="grid grid-cols-3 w-full h-10">
                <TabsTrigger value="image" className="text-xs gap-1.5 whitespace-nowrap">
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>تصویر AI</span>
                </TabsTrigger>
                <TabsTrigger value="svg" className="text-xs gap-1.5 whitespace-nowrap">
                  <Code2 className="w-3.5 h-3.5 shrink-0" />
                  <span>ایجنت SVG</span>
                </TabsTrigger>
                <TabsTrigger value="custom" className="text-xs gap-1.5 whitespace-nowrap">
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span>لینک / ریست</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="image" className="mt-4">
                <BiomeImageTab
                  currentImageUrl={lightImageUrl}
                  initialPrompt={lastPrompt}
                  models={imageModels}
                  defaultModelName={modelDefaults.imageGen}
                  modelsLoading={modelsLoading}
                  modelsError={modelsError}
                  onRetryModels={handleRetryModels}
                  onSelectImage={handleImageSelected}
                  onPresetTintSelect={setTintColor}
                  onLoadingChange={handleLoadingChange}
                />
              </TabsContent>

              <TabsContent value="svg" className="mt-4">
                <BiomeSvgAgentTab
                  courseId={courseId}
                  chapterId={scope === "chapter" ? selectedChapterId : null}
                  courseTitle={courseTitle}
                  chapterTitle={currentChapterTitle}
                  tintColor={tintColor}
                  tintOpacity={tintOpacity}
                  isDarkPreview={isDarkPreview}
                  models={svgModels}
                  defaultModelName={modelDefaults.svgGen}
                  modelsLoading={modelsLoading}
                  modelsError={modelsError}
                  onRetryModels={handleRetryModels}
                  onSvgChange={handleSvgChange}
                  onArtifactSaved={handleSvgArtifactSaved}
                  onPresetTintSelect={setTintColor}
                  onLoadingChange={handleLoadingChange}
                />
              </TabsContent>

              <TabsContent value="custom" className="mt-4 space-y-4">
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="custom-light-url" className="text-xs font-semibold">
                      آدرس تصویر حالت روشن (Light WebP / PNG)
                    </Label>
                    <Input
                      id="custom-light-url"
                      dir="ltr"
                      value={customLightUrl}
                      onChange={(e) => setCustomLightUrl(e.target.value)}
                      placeholder="https://s3.../biome-light.webp"
                      className="text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="custom-dark-url" className="text-xs font-semibold">
                      آدرس تصویر حالت تاریک (اختیاری)
                    </Label>
                    <Input
                      id="custom-dark-url"
                      dir="ltr"
                      value={customDarkUrl}
                      onChange={(e) => setCustomDarkUrl(e.target.value)}
                      placeholder="https://s3.../biome-dark.webp"
                      className="text-xs font-mono"
                    />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleApplyCustomUrls}
                    className="w-full h-9 text-xs gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>بارگذاری در پیش‌نمایش</span>
                  </Button>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2.5">
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      بازنشانی به بایوم پیش‌فرض اپلیکیشن
                    </h4>
                    <p className="text-[11px] text-amber-700/90 dark:text-amber-400/90 leading-relaxed">
                      {scope === "chapter"
                        ? "با بازنشانی این فصل، تصویر اختصاصی آن حذف شده و از پس‌زمینه پیش‌فرض کل نقشه راه استفاده می‌شود."
                        : "با بازنشانی پیش‌فرض کل نقشه راه، اپلیکیشن فلاتر از تصاویر داخلی بایوم استفاده خواهد کرد."}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResetScope}
                    className="w-full h-9 text-xs gap-1.5 border-amber-500/50 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {scope === "chapter"
                        ? "حذف Override این فصل"
                        : "بازنشانی پس‌زمینه پیش‌فرض"}
                    </span>
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Shared Preview Canvas Column */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
            <div className="sticky top-0 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">
                  پیش‌نمایش زنده ({scope === "chapter" ? `فصل: ${currentChapterTitle || ""}` : "کل نقشه راه"})
                </span>
                {currentSavedVariant?.rasterUrl && (
                  <Badge
                    variant="outline"
                    className="text-[10px] border-emerald-500/40 text-emerald-700 dark:text-emerald-400 gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>دارای پس‌زمینه ذخیره‌شده</span>
                  </Badge>
                )}
              </div>

              <BiomePreviewCanvas
                lightImageUrl={lightImageUrl}
                darkImageUrl={darkImageUrl}
                lightSvg={lightSvg}
                darkSvg={darkSvg}
                isDark={isDarkPreview}
                onToggleDark={setIsDarkPreview}
                tintColor={tintColor}
                onTintColorChange={setTintColor}
                tintOpacity={tintOpacity}
                onTintOpacityChange={setTintOpacity}
                isLoading={previewLoading}
                loadingLabel={previewLoadingLabel}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-3.5 border-t border-border/70 bg-card/80 flex items-center justify-between sm:justify-between gap-3 shrink-0">
          <p className="text-[11px] text-muted-foreground hidden sm:block">
            تغییرات پس از کلیک روی «اعمال به نقشه راه» در پیش‌نویس قرار گرفته و با دکمه «ذخیره نقشه راه» ثبت نهایی می‌شوند.
          </p>
          <div className="flex items-center gap-2 mr-auto sm:mr-0">
            <Button type="button" variant="outline" onClick={onClose}>
              بستن
            </Button>
            <Button
              type="button"
              onClick={handleApplyToRoadmap}
              disabled={!canApply}
              className="gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>اعمال پس‌زمینه</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
