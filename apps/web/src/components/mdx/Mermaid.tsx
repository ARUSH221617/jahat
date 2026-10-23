'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { healMermaidSyntax } from '@/lib/markdown/normalize-markdown';

// Global cache for rendered SVGs to provide instantaneous re-renders,
// avoid duplicate rendering pipelines, and eliminate race conditions on unmount/remount.
const svgCache = new Map<string, string>();

let isMermaidInitialized = false;

function ensureMermaidInitialized() {
  if (typeof window === 'undefined' || isMermaidInitialized) return;
  try {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'default',
      securityLevel: 'loose',
      // CRITICAL: suppressErrorRendering prevents Mermaid from injecting
      // error DOM nodes (#d...) into document.body which cause null reference
      // exceptions (reading 'firstChild' / 'getAttribute') during async unmounts/re-renders.
      suppressErrorRendering: true,
      fontFamily: 'inherit',
    });
    isMermaidInitialized = true;
  } catch (err) {
    console.warn('Failed to initialize Mermaid:', err);
  }
}

interface MermaidProps {
  chart?: string;
  children?: string;
}

export const Mermaid: React.FC<MermaidProps> = ({ chart, children }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rawId = useId();
  const safeId = useMemo(
    () => `mermaid-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
    [rawId]
  );

  const cleanCode = useMemo(() => {
    let text = (chart || children || '').trim();
    if (text.startsWith('```')) {
      text = text.replace(/^```[a-z0-9_-]*\n?/i, '').replace(/\n?```$/g, '');
    }
    text = text.trim();
    if (text) {
      try {
        text = healMermaidSyntax(text);
      } catch {
        // Fallback to unhealed code if healer throws
      }
    }
    return text;
  }, [chart, children]);

  const [svgContent, setSvgContent] = useState<string>(() => {
    return cleanCode ? svgCache.get(cleanCode) || '' : '';
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cleanCode) {
      setSvgContent('');
      setError(null);
      return;
    }

    ensureMermaidInitialized();

    // 1. Instant cache hit
    const cached = svgCache.get(cleanCode);
    if (cached) {
      setSvgContent(cached);
      setError(null);
      return;
    }

    let isCurrent = true;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const renderId = `${safeId}-${Math.random().toString(36).slice(2, 7)}`;

    const safeCleanup = (id: string) => {
      try {
        const el = document.getElementById(id);
        if (el) el.remove();
        const dEl = document.getElementById(`d${id}`);
        if (dEl) dEl.remove();
      } catch {
        // ignore cleanup errors
      }
    };

    const runRender = async () => {
      try {
        // 2. Validate syntax first without touching the DOM.
        // During streaming, tokens arrive progressively resulting in incomplete/invalid syntax.
        // mermaid.parse with suppressErrors: true returns false silently without throwing.
        const isValid = await mermaid.parse(cleanCode, { suppressErrors: true });
        if (!isCurrent) return;

        if (!isValid) {
          // If code is incomplete (e.g. streaming chunks), do not attempt mermaid.render.
          // Wait 600ms after text stops changing to see if it's genuinely invalid code.
          debounceTimer = setTimeout(async () => {
            if (!isCurrent) return;
            try {
              // Now parse with errors to extract the detailed parse error message for the user
              await mermaid.parse(cleanCode, { suppressErrors: false });
            } catch (parseErr: any) {
              if (isCurrent) {
                setError(parseErr?.message || String(parseErr));
              }
            }
          }, 600);
          return;
        }

        // 3. Syntax is valid, execute render safely
        const { svg } = await mermaid.render(renderId, cleanCode);
        if (!isCurrent) {
          safeCleanup(renderId);
          return;
        }

        svgCache.set(cleanCode, svg);
        setSvgContent(svg);
        setError(null);
      } catch (err: any) {
        if (!isCurrent) return;
        safeCleanup(renderId);
        const errMsg = err?.message || String(err);
        // Avoid noisy console error on transient stream race conditions
        console.warn('Mermaid rendering issue:', errMsg);
        setError(errMsg);
      }
    };

    runRender();

    return () => {
      isCurrent = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      // NOTE: NEVER synchronously remove document.getElementById(`d${renderId}`) here!
      // Mermaid's internal async pipeline uses this element. Removing it synchronously
      // during in-flight promises causes: TypeError: Cannot read properties of null (reading 'firstChild')
    };
  }, [cleanCode, safeId]);

  if (error) {
    return (
      <div
        className="my-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-xs font-sans text-destructive"
        dir="rtl"
      >
        <div className="mb-2 font-semibold flex items-center gap-2">
          <span>خطا در رسم نمودار Mermaid</span>
        </div>
        <p className="mb-2 rounded-lg bg-destructive/10 p-2.5 font-mono text-[11px] text-left dir-ltr whitespace-pre-wrap opacity-90">
          {error}
        </p>
        <pre className="max-h-40 overflow-auto rounded-lg bg-muted/50 p-2 font-mono text-[11px] text-left dir-ltr whitespace-pre-wrap opacity-75">
          {cleanCode}
        </pre>
      </div>
    );
  }

  if (!svgContent) {
    return (
      <div
        className="my-6 flex min-h-[160px] w-full flex-col items-center justify-center rounded-xl border border-border/40 bg-muted/20 p-6 animate-pulse"
        dir="rtl"
      >
        <div className="mb-2.5 size-7 rounded-full bg-muted/60" />
        <div className="mb-1.5 h-3.5 w-44 rounded bg-muted/60" />
        <div className="h-2.5 w-28 rounded bg-muted/40" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      dir="ltr"
      className="mermaid-diagram my-6 flex max-w-full min-w-0 justify-center overflow-x-auto text-left"
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  );
};

export default Mermaid;
