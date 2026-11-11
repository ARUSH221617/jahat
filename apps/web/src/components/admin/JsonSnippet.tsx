"use client";

import React, { useState } from "react";
import { Copy, Check, FileCode, Code, Terminal, CheckCircle2, XCircle } from "lucide-react";
import { CodeBlock } from "@/components/agent/elements/code-block";
import { Badge } from "@/components/ui/admin/badge";

export interface JsonSnippetProps {
  code: string;
  filename?: string;
  language?: string;
  showLineNumbers?: boolean;
  maxHeight?: string;
  className?: string;
  statusBadge?: {
    label: string;
    variant?: "success" | "error" | "info" | "warning";
  };
}

export function JsonSnippet({
  code,
  filename = "config.json",
  language = "json",
  showLineNumbers = true,
  maxHeight,
  className = "",
  statusBadge,
}: JsonSnippetProps) {
  const [copied, setCopied] = useState(false);

  const lineCount = (code.match(/\n/g) || []).length + 1;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if navigator.clipboard is unavailable
    }
  };

  return (
    <div
      className={`rounded-[20px] border border-border/80 bg-card overflow-hidden shadow-xs flex flex-col font-sans text-right ${className}`}
      dir="rtl"
    >
      {/* Snippet Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 border-b border-border/70 text-xs">
        {/* Left in RTL: File & Meta */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1 rounded-[8px] bg-[#7122fa]/10 text-[#7122fa] shrink-0">
            {language === "bash" || language === "sh" ? (
              <Terminal className="w-3.5 h-3.5" />
            ) : (
              <FileCode className="w-3.5 h-3.5" />
            )}
          </div>
          <span className="font-mono text-xs font-bold text-foreground truncate ltr text-left">
            {filename}
          </span>
          <Badge
            variant="outline"
            className="text-[9px] font-mono px-1.5 py-0 uppercase bg-muted/60 text-muted-foreground border-border/60 shrink-0"
          >
            {language}
          </Badge>
          <span className="text-[10px] text-muted-foreground font-mono shrink-0 hidden sm:inline">
            {lineCount} خط
          </span>

          {statusBadge && (
            <Badge
              variant="outline"
              className={`text-[10px] font-mono px-2 py-0.5 flex items-center gap-1 shrink-0 ${
                statusBadge.variant === "success"
                  ? "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30"
                  : statusBadge.variant === "error"
                  ? "bg-[#ff647c]/10 text-[#ff647c] border-[#ff647c]/30"
                  : "bg-muted text-muted-foreground border-border/60"
              }`}
            >
              {statusBadge.variant === "success" && <CheckCircle2 className="w-3 h-3" />}
              {statusBadge.variant === "error" && <XCircle className="w-3 h-3" />}
              <span>{statusBadge.label}</span>
            </Badge>
          )}
        </div>

        {/* Copy Button */}
        <button
          type="button"
          onClick={handleCopy}
          className={`px-3 py-1 rounded-[12px] text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            copied
              ? "bg-[#00c9a7]/15 text-[#00c9a7] border border-[#00c9a7]/30 shadow-2xs"
              : "bg-card hover:bg-muted border border-border/80 text-muted-foreground hover:text-foreground shadow-2xs"
          }`}
          title="کپی کردن متن در کلیپ‌بورد"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#00c9a7]" />
              <span>کپی شد</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>کپی کد</span>
            </>
          )}
        </button>
      </div>

      {/* Code Body */}
      <div
        className="ltr text-left overflow-x-auto"
        style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}
      >
        <CodeBlock
          code={code}
          language={language}
          showLineNumbers={showLineNumbers}
          className="border-0 rounded-none bg-transparent"
        />
      </div>
    </div>
  );
}
