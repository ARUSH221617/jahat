"use client";

import React from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { normalizeMathDigits } from "@/lib/markdown/normalize-math";

export interface MathRendererProps {
  code: string;
  inline?: boolean;
  className?: string;
}

export function MathRenderer({
  code,
  inline = false,
  className = "",
}: MathRendererProps) {
  const cleanCode = React.useMemo(() => {
    let text = (code || "").trim();
    if (text.startsWith("```")) {
      text = text.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/g, "");
    }
    // Clean surrounding delimiters if present
    if (text.startsWith("$$") && text.endsWith("$$") && text.length >= 4) {
      text = text.slice(2, -2).trim();
    } else if (text.startsWith("\\[") && text.endsWith("\\]") && text.length >= 4) {
      text = text.slice(2, -2).trim();
    } else if (text.startsWith("\\(") && text.endsWith("\\)") && text.length >= 4) {
      text = text.slice(2, -2).trim();
    } else if (text.startsWith("$") && text.endsWith("$") && text.length >= 2) {
      text = text.slice(1, -1).trim();
    }
    return normalizeMathDigits(text.trim());
  }, [code]);

  const html = React.useMemo(() => {
    try {
      return katex.renderToString(cleanCode, {
        displayMode: !inline,
        throwOnError: false,
      });
    } catch (err) {
      console.error("KaTeX rendering error:", err);
      return null;
    }
  }, [cleanCode, inline]);

  if (!html) {
    return (
      <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded" dir="ltr">
        {cleanCode}
      </code>
    );
  }

  if (inline) {
    return (
      <span
        dir="ltr"
        className={`inline-flex items-center my-0.5 mx-1 ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <div
      dir="ltr"
      className={`my-3 overflow-x-auto rounded-lg border border-border bg-muted/20 px-4 py-3 text-center ${className}`}
    >
      <div
        className="inline-block"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
export default MathRenderer;
