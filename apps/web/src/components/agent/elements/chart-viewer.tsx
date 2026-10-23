"use client";

import React, { useState } from "react";
import {
  Copy,
  Check,
  Code2,
  Eye,
  GitGraph,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Mermaid from "@/components/mdx/Mermaid";

export interface ChartViewerProps {
  code: string;
  title?: string;
  chartType?: string;
  className?: string;
}

export function ChartViewer({
  code,
  title,
  chartType,
  className = "",
}: ChartViewerProps) {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [zoom, setZoom] = useState(1);

  const cleanCode = React.useMemo(() => {
    let text = (code || "").trim();
    if (text.startsWith("```")) {
      text = text.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/g, "");
    }
    return text.trim();
  }, [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error("Failed to copy chart code:", e);
    }
  };

  const zoomIn = () => setZoom((z) => Math.min(Number((z + 0.25).toFixed(2)), 2.5));
  const zoomOut = () => setZoom((z) => Math.max(Number((z - 0.25).toFixed(2)), 0.6));
  const resetZoom = () => setZoom(1);

  return (
    <div
      className={`my-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all ${className}`}
      dir="rtl"
    >
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <div className="flex size-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <GitGraph className="size-3.5" />
          </div>
          <span className="truncate max-w-[200px] md:max-w-xs">{title || "نمودار فرآیند و دیاگرام"}</span>
          {chartType && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono uppercase text-muted-foreground">
              {chartType}
            </span>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5" dir="ltr">
          {viewMode === "preview" && (
            <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 0.6}
                title="Zoom Out"
                className="flex size-7 items-center justify-center rounded-md hover:bg-muted disabled:opacity-40"
              >
                <ZoomOut className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                title="Reset Zoom"
                className="px-1.5 text-[11px] font-mono hover:text-foreground"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= 2.5}
                title="Zoom In"
                className="flex size-7 items-center justify-center rounded-md hover:bg-muted disabled:opacity-40"
              >
                <ZoomIn className="size-3.5" />
              </button>
            </div>
          )}

          {/* Toggle Code / Preview */}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === "preview" ? "code" : "preview"))}
            title={viewMode === "preview" ? "مشاهده کد دیاگرام" : "مشاهده پیش‌نمایش گرافیکی"}
            className="flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 hover:bg-muted"
          >
            {viewMode === "preview" ? (
              <>
                <Code2 className="size-3.5" />
                <span className="text-[11px] font-sans">کد</span>
              </>
            ) : (
              <>
                <Eye className="size-3.5" />
                <span className="text-[11px] font-sans">نمودار</span>
              </>
            )}
          </button>

          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            title="کپی کد Mermaid"
            className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-foreground hover:bg-muted transition"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-emerald-500" />
                <span className="text-[11px] font-sans text-emerald-600 dark:text-emerald-400">کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="size-3.5" />
                <span className="text-[11px] font-sans">کپی</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Canvas */}
      {viewMode === "preview" ? (
        <div
          className="relative min-h-[220px] max-h-[550px] w-full overflow-auto p-4 md:p-6 bg-card"
          dir="ltr"
        >
          <div
            className="transition-transform duration-150 ease-out origin-top flex items-center justify-center min-w-full"
            style={{ transform: `scale(${zoom})` }}
          >
            <Mermaid chart={cleanCode} />
          </div>
        </div>
      ) : (
        <div className="max-h-[400px] overflow-auto bg-neutral-950 p-4 font-mono text-xs text-neutral-200" dir="ltr">
          <pre className="whitespace-pre-wrap leading-relaxed">
            <code>{cleanCode}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
export default ChartViewer;
