"use client";

import React, { useRef, useState, useMemo } from "react";
import { type CodeBlockEditorProps, useCodeBlockEditorContext } from "@mdxeditor/editor";
import { Copy, Check, Download } from "lucide-react";
import { sanitizeSvg } from "@/lib/ai/svg-sanitize";

interface SvgTemplate {
  label: string;
  symbol: string;
  value: string;
}

const SVG_TEMPLATES: SvgTemplate[] = [
  {
    label: "ستاره طلایی",
    symbol: "⭐",
    value: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <defs>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FCD34D" />
      <stop offset="100%" stop-color="#F59E0B" />
    </linearGradient>
  </defs>
  <polygon points="50,5 64,36 98,36 70,57 81,91 50,70 19,91 30,57 2,36 36,36" fill="url(#gold)" />
</svg>`,
  },
  {
    label: "چک‌مارک سبز",
    symbol: "✅",
    value: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <defs>
    <linearGradient id="grad-check" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10B981" />
      <stop offset="100%" stop-color="#059669" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="45" fill="url(#grad-check)" />
  <polyline points="28,52 42,66 72,34" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
</svg>`,
  },
  {
    label: "بج نشان جهت",
    symbol: "🎯",
    value: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60" width="100%" height="100%">
  <defs>
    <linearGradient id="jahat-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#006CFF" />
      <stop offset="100%" stop-color="#00C0FF" />
    </linearGradient>
  </defs>
  <rect x="5" y="5" width="190" height="50" rx="25" fill="url(#jahat-grad)" />
  <circle cx="30" cy="30" r="14" fill="#FFFFFF" opacity="0.2" />
  <circle cx="30" cy="30" r="8" fill="#FFFFFF" />
  <text x="110" y="36" fill="#FFFFFF" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle">آموزش مهارتی جهت</text>
</svg>`,
  },
  {
    label: "هشدار توجه",
    symbol: "⚠️",
    value: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <path d="M50 10 L92 85 A4 4 0 0 1 88 90 L12 90 A4 4 0 0 1 8 85 Z" fill="#F59E0B" />
  <rect x="47" y="38" width="6" height="24" rx="3" fill="#1E293B" />
  <circle cx="50" cy="74" r="4" fill="#1E293B" />
</svg>`,
  },
  {
    label: "فلش پیشرفت",
    symbol: "🚀",
    value: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="100%" height="100%">
  <defs>
    <linearGradient id="rocket-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#6366F1" />
      <stop offset="100%" stop-color="#A855F7" />
    </linearGradient>
  </defs>
  <rect width="120" height="120" rx="24" fill="url(#rocket-grad)" />
  <path d="M40 75 L60 35 L80 75 L60 65 Z" fill="#FFFFFF" />
  <circle cx="60" cy="54" r="4" fill="#6366F1" />
</svg>`,
  },
];

export const SvgBlockEditor: React.FC<CodeBlockEditorProps> = ({ code }) => {
  const { setCode } = useCodeBlockEditorContext();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(!code?.trim());
  const [copied, setCopied] = useState(false);
  const [bgStyle, setBgStyle] = useState<"grid" | "light" | "dark">("grid");

  const cleanSvg = useMemo(() => {
    try {
      return sanitizeSvg(code || "");
    } catch {
      return "";
    }
  }, [code]);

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
      a.download = "graphic.svg";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
    } catch (e) {
      console.error("Failed to download SVG:", e);
    }
  };

  const openEditor = () => {
    setEditing(true);
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  // Preview-only mode
  if (!editing && code?.trim()) {
    return (
      <div
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 p-4 my-3 cursor-pointer hover:border-primary/50 transition-colors group"
        onClick={openEditor}
        title="برای ویرایش وکتور کلیک کنید"
        dir="rtl"
      >
        <div className="flex justify-between items-center mb-2.5">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 font-semibold">
            <span>📐 وکتور SVG</span>
          </div>
          <span className="text-xs text-neutral-400 group-hover:text-primary transition-colors select-none font-medium">
            ✎ ویرایش کد
          </span>
        </div>
        <div
          className="flex justify-center items-center min-h-[160px] max-h-[360px] overflow-hidden p-4 rounded-lg bg-[linear-gradient(45deg,#f4f4f5_25%,transparent_25%),linear-gradient(-45deg,#f4f4f5_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f4f5_75%),linear-gradient(-45deg,transparent_75%,#f4f4f5_75%)] bg-[size:12px_12px] dark:bg-[linear-gradient(45deg,#27272a_25%,transparent_25%),linear-gradient(-45deg,#27272a_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#27272a_75%),linear-gradient(-45deg,transparent_75%,#27272a_75%)]"
          dir="ltr"
        >
          <div
            className="flex items-center justify-center w-full max-w-full max-h-[320px] [&>svg]:w-full [&>svg]:max-w-full [&>svg]:max-h-[320px] [&>svg]:h-auto [&>svg]:block"
            dangerouslySetInnerHTML={{ __html: cleanSvg }}
          />
        </div>
      </div>
    );
  }

  // Edit mode
  return (
    <div
      className="rounded-xl border border-primary/40 bg-neutral-50 dark:bg-neutral-900 p-4 my-3 space-y-3 shadow-sm font-sans"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-foreground">📐 ویرایش وکتور SVG</span>
        </div>
        <div className="flex items-center gap-2" dir="ltr">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 transition"
          >
            {copied ? (
              <>
                <Check className="size-3 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="size-3" />
                <span>کپی</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="دانلود فایل SVG"
            className="flex items-center justify-center size-7 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 text-foreground"
          >
            <Download className="size-3.5" />
          </button>
          {code?.trim() && (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs text-neutral-400 hover:text-foreground px-2 py-1 rounded"
            >
              بستن ✕
            </button>
          )}
        </div>
      </div>

      {/* Quick Templates */}
      <div className="space-y-1 text-right">
        <span className="block text-[11px] text-muted-foreground font-medium">قالب‌های آماده گرافیکی:</span>
        <div className="flex flex-wrap gap-1.5">
          {SVG_TEMPLATES.map((t, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCode(t.value)}
              className="px-2.5 py-1 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
            >
              {t.symbol} {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Code Editor and Live Preview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" dir="ltr">
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full h-56 font-mono text-xs p-3 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-foreground outline-none focus:ring-1 focus:ring-primary resize-none leading-relaxed"
            placeholder="<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>...</svg>"
            dir="ltr"
            spellCheck={false}
          />
        </div>

        <div
          className={`border border-neutral-300 dark:border-neutral-700 rounded-lg p-3 flex justify-center items-center overflow-auto h-56 transition-colors ${
            bgStyle === "grid"
              ? "bg-[linear-gradient(45deg,#f4f4f5_25%,transparent_25%),linear-gradient(-45deg,#f4f4f5_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f4f5_75%),linear-gradient(-45deg,transparent_75%,#f4f4f5_75%)] bg-[size:10px_10px] dark:bg-[linear-gradient(45deg,#27272a_25%,transparent_25%),linear-gradient(-45deg,#27272a_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#27272a_75%),linear-gradient(-45deg,transparent_75%,#27272a_75%)]"
              : bgStyle === "light"
              ? "bg-white"
              : "bg-neutral-950"
          }`}
        >
          {cleanSvg?.trim() ? (
            <div
              className="flex items-center justify-center w-full max-w-full max-h-full [&>svg]:w-full [&>svg]:max-w-full [&>svg]:max-h-48 [&>svg]:h-auto [&>svg]:block"
              dangerouslySetInnerHTML={{ __html: cleanSvg }}
            />
          ) : (
            <span className="text-muted-foreground text-xs font-sans">کد SVG وارد کنید یا از قالب‌ها انتخاب کنید</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default SvgBlockEditor;
