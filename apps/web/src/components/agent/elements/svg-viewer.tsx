"use client";

import React, { useState, useMemo } from "react";
import {
  Copy,
  Check,
  Download,
  ZoomIn,
  ZoomOut,
  Code2,
  Eye,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { sanitizeSvg } from "@/lib/ai/svg-sanitize";

export interface SvgViewerProps {
  svg: string;
  url?: string;
  title?: string;
  className?: string;
}

export function SvgViewer({ svg, url, title, className = "" }: SvgViewerProps) {
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [bgStyle, setBgStyle] = useState<"grid" | "light" | "dark">("grid");
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");

  const cleanSvg = useMemo(() => {
    try {
      return sanitizeSvg(svg);
    } catch {
      return "";
    }
  }, [svg]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanSvg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error("Failed to copy SVG:", e);
    }
  };

  const handleDownload = () => {
    try {
      const blob = new Blob([cleanSvg], { type: "image/svg+xml;charset=utf-8" });
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      const filename = (title || "vector-graphic")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      a.download = `${filename || "vector"}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
    } catch (e) {
      console.error("Failed to download SVG:", e);
    }
  };

  const zoomIn = () => setZoom((z) => Math.min(Number((z + 0.25).toFixed(2)), 3));
  const zoomOut = () => setZoom((z) => Math.max(Number((z - 0.25).toFixed(2)), 0.5));
  const resetZoom = () => setZoom(1);

  return (
    <div
      className={`my-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all ${className}`}
      dir="rtl"
    >
      {/* Top Header / Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <div className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Sparkles className="size-3.5" />
          </div>
          <span className="truncate max-w-[200px] md:max-w-xs">{title || "وکتور گرافیکی SVG"}</span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1" dir="ltr">
          {/* Zoom Controls */}
          {viewMode === "preview" && (
            <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 0.5}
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
                disabled={zoom >= 3}
                title="Zoom In"
                className="flex size-7 items-center justify-center rounded-md hover:bg-muted disabled:opacity-40"
              >
                <ZoomIn className="size-3.5" />
              </button>
            </div>
          )}

          {/* Background Toggle */}
          {viewMode === "preview" && (
            <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setBgStyle("grid")}
                title="Transparent Grid"
                className={`flex size-7 items-center justify-center rounded-md transition-colors ${
                  bgStyle === "grid" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"
                }`}
              >
                <div className="size-3.5 rounded border border-border bg-[linear-gradient(45deg,#ccc_25%,transparent_25%),linear-gradient(-45deg,#ccc_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#ccc_75%),linear-gradient(-45deg,transparent_75%,#ccc_75%)] bg-[size:4px_4px] dark:bg-[linear-gradient(45deg,#444_25%,transparent_25%),linear-gradient(-45deg,#444_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#444_75%),linear-gradient(-45deg,transparent_75%,#444_75%)]" />
              </button>
              <button
                type="button"
                onClick={() => setBgStyle("light")}
                title="Light Background"
                className={`flex size-7 items-center justify-center rounded-md transition-colors ${
                  bgStyle === "light" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"
                }`}
              >
                <div className="size-3.5 rounded border border-neutral-300 bg-white" />
              </button>
              <button
                type="button"
                onClick={() => setBgStyle("dark")}
                title="Dark Background"
                className={`flex size-7 items-center justify-center rounded-md transition-colors ${
                  bgStyle === "dark" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50"
                }`}
              >
                <div className="size-3.5 rounded border border-neutral-700 bg-neutral-900" />
              </button>
            </div>
          )}

          {/* View Toggle */}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === "preview" ? "code" : "preview"))}
            title={viewMode === "preview" ? "مشاهده کد SVG" : "مشاهده پیش‌نمایش گرافیکی"}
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
                <span className="text-[11px] font-sans">تصویر</span>
              </>
            )}
          </button>

          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            title="کپی کد SVG"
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

          {/* Download Button */}
          <button
            type="button"
            onClick={handleDownload}
            title="دانلود فایل SVG"
            className="flex size-7 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted text-foreground"
          >
            <Download className="size-3.5" />
          </button>

          {/* Open URL if available */}
          {url && !url.startsWith("data:") && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title="مشاهده آدرس فایل"
              className="flex size-7 items-center justify-center rounded-lg border border-border bg-background hover:bg-muted text-foreground"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Main Content Canvas */}
      {viewMode === "preview" ? (
        <div
          className={`relative flex min-h-[260px] max-h-[520px] w-full items-center justify-center overflow-auto p-6 transition-colors ${
            bgStyle === "grid"
              ? "bg-[linear-gradient(45deg,#f0f0f0_25%,transparent_25%),linear-gradient(-45deg,#f0f0f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f0f0f0_75%),linear-gradient(-45deg,transparent_75%,#f0f0f0_75%)] bg-[size:16px_16px] dark:bg-[linear-gradient(45deg,#1f1f23_25%,transparent_25%),linear-gradient(-45deg,#1f1f23_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1f1f23_75%),linear-gradient(-45deg,transparent_75%,#1f1f23_75%)]"
              : bgStyle === "light"
              ? "bg-white text-neutral-900"
              : "bg-neutral-950 text-neutral-100"
          }`}
          dir="ltr"
        >
          {cleanSvg ? (
            <div
              className="transition-transform duration-150 ease-out flex items-center justify-center w-full max-w-2xl [&>svg]:w-full [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:max-h-[460px] [&>svg]:drop-shadow-sm [&>svg]:block"
              style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
              dangerouslySetInnerHTML={{ __html: cleanSvg }}
            />
          ) : (
            <div className="text-xs text-muted-foreground font-sans">
              کد SVG نامعتبر است یا قابل نمایش نیست.
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-[400px] overflow-auto bg-neutral-950 p-4 font-mono text-xs text-neutral-200" dir="ltr">
          <pre className="whitespace-pre-wrap leading-relaxed break-all">
            <code>{cleanSvg}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
export default SvgViewer;
