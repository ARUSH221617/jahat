"use client";

import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  Eye,
  EyeOff,
  Sun,
  Moon,
  Columns2,
  Droplets,
  Image as ImageIcon,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Slider } from "@/components/ui/admin/slider";
import { Skeleton } from "@/components/ui/admin/skeleton";
import { Badge } from "@/components/ui/admin/badge";
import { cn } from "@/lib/utils";
import {
  ROADMAP_GEOMETRY,
  clampTintOpacity,
  svgToDataUrl,
} from "./types";

interface BiomePreviewCanvasProps {
  lightImageUrl?: string | null;
  darkImageUrl?: string | null;
  lightSvg?: string | null;
  darkSvg?: string | null;
  isDark: boolean;
  onToggleDark: (dark: boolean) => void;
  tintColor: string;
  onTintColorChange: (color: string) => void;
  tintOpacity: number;
  onTintOpacityChange: (opacity: number) => void;
  isLoading?: boolean;
  loadingLabel?: string;
  emptyLabel?: string;
  className?: string;
}

/**
 * Shared live preview canvas for Biome Studio (Mode A, Mode B, Upload/Reset).
 * Renders raster URL/base64 or safe SVG data URL inside the exact 1659×948 ratio
 * with toggleable Flutter RoadmapGeometrySpec overlay, seamless 2× tile seam view,
 * light/dark switch, and clamped ambient tint (0.00–0.14).
 */
export function BiomePreviewCanvas({
  lightImageUrl,
  darkImageUrl,
  lightSvg,
  darkSvg,
  isDark,
  onToggleDark,
  tintColor,
  onTintColorChange,
  tintOpacity,
  onTintOpacityChange,
  isLoading = false,
  loadingLabel = "در حال آماده‌سازی پیش‌نمایش بایوم...",
  emptyLabel = "هنوز پس‌زمینه‌ای انتخاب یا تولید نشده است.",
  className,
}: BiomePreviewCanvasProps) {
  const [showOverlay, setShowOverlay] = useState(true);
  const [showSeamMode, setShowSeamMode] = useState(false);
  const [scrollPercent, setScrollPercent] = useState(50);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const clampedOpacity = clampTintOpacity(tintOpacity);

  const activeSrc = useMemo(() => {
    if (isDark) {
      if (darkImageUrl) return darkImageUrl;
      if (darkSvg?.trim()) return svgToDataUrl(darkSvg);
    }
    if (lightImageUrl) return lightImageUrl;
    if (lightSvg?.trim()) return svgToDataUrl(lightSvg);
    return null;
  }, [isDark, darkImageUrl, darkSvg, lightImageUrl, lightSvg]);

  const isFallbackToLight =
    isDark && !darkImageUrl && !darkSvg?.trim() && Boolean(activeSrc);

  // Sync horizontal scrubber with seam scroll container
  useEffect(() => {
    if (!showSeamMode || !scrollerRef.current) return;
    const el = scrollerRef.current;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll > 0) {
      el.scrollLeft = (scrollPercent / 100) * maxScroll;
    }
  }, [scrollPercent, showSeamMode]);

  const handleContainerScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    setScrollPercent(Math.round((el.scrollLeft / maxScroll) * 100));
  };

  // Precomputed geometry overlay coordinates in canonical 1659×948 space
  const overlayData = useMemo(() => {
    const W = ROADMAP_GEOMETRY.canonicalWidth;
    const H = ROADMAP_GEOMETRY.canonicalHeight;
    const { safeZones, baselineYRatio, nodeWaveOffsetY, nodeHitboxSize } =
      ROADMAP_GEOMETRY;
    const baseY = H * baselineYRatio;
    const nodeCount = 9;
    const startX = W * 0.08;
    const stepX = (W * 0.84) / (nodeCount - 1);

    const nodes = Array.from({ length: nodeCount }, (_, i) => ({
      x: startX + i * stepX,
      y: baseY + (i % 2 === 0 ? nodeWaveOffsetY : -nodeWaveOffsetY),
    }));

    let pathD = `M ${nodes[0].x.toFixed(1)} ${nodes[0].y.toFixed(1)}`;
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      const midX = (prev.x + curr.x) / 2;
      pathD += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }

    return {
      W,
      H,
      baseY,
      hudH: safeZones.hud.yMax,
      corridorTop: safeZones.corridor.yMin,
      corridorHeight: safeZones.corridor.yMax - safeZones.corridor.yMin,
      bottomTop: safeZones.bottomSafe.yMin,
      bottomHeight: safeZones.bottomSafe.yMax - safeZones.bottomSafe.yMin,
      petCenterY: H - ROADMAP_GEOMETRY.petBottomOffset,
      nodeR: nodeHitboxSize / 2,
      nodes,
      pathD,
    };
  }, []);

  const renderOverlaySvg = () => (
    <svg
      viewBox={`0 0 ${overlayData.W} ${overlayData.H}`}
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Top HUD Safe Zone (y: 0..160) */}
      <rect
        x={0}
        y={0}
        width={overlayData.W}
        height={overlayData.hudH}
        fill="rgba(59, 130, 246, 0.14)"
        stroke="rgba(59, 130, 246, 0.7)"
        strokeWidth={2.5}
        strokeDasharray="10 6"
      />
      <rect
        x={44}
        y={36}
        width={260}
        height={64}
        rx={18}
        fill="rgba(255,255,255,0.55)"
        stroke="rgba(59,130,246,0.75)"
        strokeWidth={2}
      />
      <rect
        x={overlayData.W - 430}
        y={36}
        width={386}
        height={64}
        rx={18}
        fill="rgba(255,255,255,0.55)"
        stroke="rgba(59,130,246,0.75)"
        strokeWidth={2}
      />

      {/* Stepping-Stone Corridor (y: 310..490) */}
      <rect
        x={0}
        y={overlayData.corridorTop}
        width={overlayData.W}
        height={overlayData.corridorHeight}
        fill="rgba(16, 185, 129, 0.12)"
        stroke="rgba(16, 185, 129, 0.85)"
        strokeWidth={2.5}
        strokeDasharray="12 8"
      />
      <line
        x1={0}
        y1={overlayData.baseY}
        x2={overlayData.W}
        y2={overlayData.baseY}
        stroke="rgba(16, 185, 129, 0.65)"
        strokeWidth={1.8}
        strokeDasharray="6 6"
      />

      {/* Bezier Track & Progress Path */}
      <path
        d={overlayData.pathD}
        fill="none"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth={10}
        strokeLinecap="round"
      />
      <path
        d={overlayData.pathD}
        fill="none"
        stroke="#2D38C8"
        strokeWidth={5}
        strokeLinecap="round"
      />

      {/* 80x80 Node Hitboxes at ±18.75 wave */}
      {overlayData.nodes.map((node, i) => (
        <g key={i}>
          <circle
            cx={node.x}
            cy={node.y}
            r={overlayData.nodeR}
            fill="rgba(255, 255, 255, 0.25)"
            stroke="#2D38C8"
            strokeWidth={3}
            strokeDasharray="6 4"
          />
          <circle
            cx={node.x}
            cy={node.y}
            r={overlayData.nodeR * 0.42}
            fill={i < 3 ? "#10B981" : "#2D38C8"}
            fillOpacity={0.75}
          />
        </g>
      ))}

      {/* Bottom Pet & Nav Safe Zone (y: 790..948) */}
      <rect
        x={0}
        y={overlayData.bottomTop}
        width={overlayData.W}
        height={overlayData.bottomHeight}
        fill="rgba(245, 158, 11, 0.14)"
        stroke="rgba(245, 158, 11, 0.8)"
        strokeWidth={2.5}
        strokeDasharray="10 6"
      />
      {/* Companion Pet Anchor (bottom: 84) */}
      <circle
        cx={overlayData.W - 140}
        cy={overlayData.petCenterY}
        r={34}
        fill="rgba(245, 158, 11, 0.45)"
        stroke="#B45309"
        strokeWidth={3}
      />
    </svg>
  );

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 border border-border/70 rounded-xl px-3 py-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            type="button"
            variant={showOverlay ? "default" : "outline"}
            size="sm"
            onClick={() => setShowOverlay((v) => !v)}
            className="h-8 text-xs gap-1.5"
          >
            {showOverlay ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>راهنمای هندسی</span>
          </Button>

          <Button
            type="button"
            variant={showSeamMode ? "default" : "outline"}
            size="sm"
            onClick={() => setShowSeamMode((v) => !v)}
            className="h-8 text-xs gap-1.5"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>تست درز (tile | tile)</span>
          </Button>

          <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => onToggleDark(false)}
              className={cn(
                "px-2 py-1 rounded-md text-xs flex items-center gap-1 transition-colors",
                !isDark
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sun className="w-3 h-3" />
              <span>روشن</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleDark(true)}
              className={cn(
                "px-2 py-1 rounded-md text-xs flex items-center gap-1 transition-colors",
                isDark
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Moon className="w-3 h-3" />
              <span>تاریک</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Badge variant="outline" className="text-[10px] font-mono" dir="ltr">
            <bdi>1659 × 948</bdi>
          </Badge>
          {isFallbackToLight && (
            <Badge
              variant="outline"
              className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400"
            >
              نمایش نسخه روشن (نسخه تاریک موجود نیست)
            </Badge>
          )}
        </div>
      </div>

      {/* Main Preview Viewport */}
      <div
        className={cn(
          "relative w-full rounded-xl overflow-hidden border border-border shadow-inner",
          isDark ? "bg-slate-950" : "bg-muted/30"
        )}
      >
        {isLoading ? (
          <div className="relative w-full aspect-[1659/948]">
            <Skeleton className="w-full h-full rounded-none" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground bg-background/30 backdrop-blur-[2px]">
              <Layers className="w-6 h-6 text-primary animate-pulse" />
              <span className="font-medium">{loadingLabel}</span>
            </div>
          </div>
        ) : !activeSrc ? (
          <div className="w-full aspect-[1659/948] flex flex-col items-center justify-center gap-2 text-muted-foreground p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center border border-border/60">
              <ImageIcon className="w-6 h-6 opacity-60" />
            </div>
            <p className="text-xs font-medium">{emptyLabel}</p>
            <p className="text-[11px] opacity-75">
              از تب «تصویر هوشمند» یا «معمار برداری (SVG)» یک پس‌زمینه جدید بسازید.
            </p>
          </div>
        ) : showSeamMode ? (
          <div className="flex flex-col">
            <div
              ref={scrollerRef}
              onScroll={handleContainerScroll}
              className="relative w-full overflow-x-auto scrollbar-thin"
              dir="ltr"
            >
              <div className="relative flex w-[200%] aspect-[3318/948]">
                <div className="relative w-1/2 h-full shrink-0">
                  <img
                    src={activeSrc}
                    alt="Biome tile left"
                    className="w-full h-full object-cover block"
                    draggable={false}
                  />
                  {showOverlay && renderOverlaySvg()}
                </div>
                <div className="relative w-1/2 h-full shrink-0">
                  <img
                    src={activeSrc}
                    alt="Biome tile right"
                    className="w-full h-full object-cover block"
                    draggable={false}
                  />
                  {showOverlay && renderOverlaySvg()}
                </div>

                {/* Ambient Tint Overlay across both tiles */}
                {clampedOpacity > 0 && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: tintColor,
                      opacity: clampedOpacity,
                    }}
                  />
                )}

                {/* Seam marker line at exact 50% boundary */}
                <div
                  className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] border-l-2 border-dashed border-rose-500 pointer-events-none z-10"
                  aria-hidden="true"
                >
                  <span
                    className="absolute top-2 left-2 bg-rose-600 text-white text-[10px] font-mono px-1.5 py-0.5 rounded shadow"
                    dir="ltr"
                  >
                    SEAM x=1659 | x=0
                  </span>
                </div>
              </div>
            </div>

            {/* RTL horizontal scroll scrubber */}
            <div className="flex items-center gap-3 px-3 py-2 bg-muted/40 border-t border-border/60">
              <span className="text-[11px] text-muted-foreground shrink-0">
                اسکرول افقی (تست درز):
              </span>
              <div className="flex-1" dir="rtl">
                <Slider
                  value={[scrollPercent]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={([v]) => setScrollPercent(v)}
                />
              </div>
              <span
                className="text-[11px] font-mono text-muted-foreground w-10 text-center"
                dir="ltr"
              >
                <bdi>{scrollPercent}%</bdi>
              </span>
            </div>
          </div>
        ) : (
          <div className="relative w-full aspect-[1659/948]">
            <img
              src={activeSrc}
              alt="Biome preview"
              className="w-full h-full object-cover block"
              draggable={false}
            />
            {clampedOpacity > 0 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundColor: tintColor,
                  opacity: clampedOpacity,
                }}
              />
            )}
            {showOverlay && renderOverlaySvg()}
          </div>
        )}
      </div>

      {/* Overlay legend + Ambient Tint controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center bg-muted/30 border border-border/60 rounded-xl px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500/40 border border-blue-500" />
            <span>HUD (<bdi dir="ltr">0–160</bdi>)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/40 border border-emerald-500" />
            <span>کریدور نود (<bdi dir="ltr">310–490</bdi>)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600/70" />
            <span>نود <bdi dir="ltr">80×80</bdi></span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/40 border border-amber-500" />
            <span>پت (<bdi dir="ltr">bottom: 84</bdi>)</span>
          </span>
        </div>

        {/* Ambient Tint Picker + Clamped Slider (0.00 - 0.14) */}
        <div className="flex items-center gap-2.5 justify-end">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
            <Droplets className="w-3.5 h-3.5 text-primary" />
            <span>تینت محیطی:</span>
          </div>
          <label className="flex items-center gap-1.5 cursor-pointer shrink-0">
            <input
              type="color"
              value={tintColor}
              onChange={(e) => onTintColorChange(e.target.value)}
              className="w-6 h-6 rounded border border-border cursor-pointer bg-transparent p-0"
              aria-label="رنگ تینت محیطی"
            />
            <span className="text-[10px] font-mono text-muted-foreground" dir="ltr">
              <bdi>{tintColor.toUpperCase()}</bdi>
            </span>
          </label>
          <div className="w-24 sm:w-28" dir="ltr">
            <Slider
              value={[Math.round(clampedOpacity * 100)]}
              min={0}
              max={14}
              step={1}
              onValueChange={([v]) =>
                onTintOpacityChange(clampTintOpacity(v / 100))
              }
            />
          </div>
          <span
            className="text-[11px] font-mono font-semibold text-foreground w-10 text-left"
            dir="ltr"
          >
            <bdi>{clampedOpacity.toFixed(2)}</bdi>
          </span>
        </div>
      </div>
    </div>
  );
}
