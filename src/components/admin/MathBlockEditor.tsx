'use client';

import React, { useRef, useState, useEffect } from 'react';
import { type CodeBlockEditorProps, useCodeBlockEditorContext } from '@mdxeditor/editor';
import katex from 'katex';
import { cn } from '@/lib/utils';

interface MathTemplate {
  label: string;
  symbol: string;
  value: string;
}

const MATH_TEMPLATES: MathTemplate[] = [
  { label: 'Fraction (کسر)', symbol: 'a/b', value: '\\frac{a}{b}' },
  { label: 'Square Root (رادیکال)', symbol: '√x', value: '\\sqrt{x}' },
  { label: 'N-th Root (فرجه n)', symbol: 'ⁿ√x', value: '\\sqrt[n]{x}' },
  { label: 'Power (توان)', symbol: 'x²', value: 'x^{2}' },
  { label: 'Subscript (زیرنویس)', symbol: 'xᵢ', value: 'x_{i}' },
  { label: 'Integral (انتگرال)', symbol: '∫', value: '\\int_{a}^{b} x \\,dx' },
  { label: 'Summation (جمع)', symbol: '∑', value: '\\sum_{i=1}^{n} i' },
  { label: 'Product (ضرب)', symbol: '∏', value: '\\prod_{i=1}^{n} x_i' },
  { label: 'Limit (حد)', symbol: 'lim', value: '\\lim_{x \\to \\infty} f(x)' },
  { label: 'Parentheses (پرانتز)', symbol: '(x)', value: '\\left( x \\right)' },
  { label: 'Brackets (براکت)', symbol: '[x]', value: '\\left[ x \\right]' },
  { label: 'Matrix (ماتریس)', symbol: '[m]', value: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { label: 'Alpha', symbol: 'α', value: '\\alpha' },
  { label: 'Beta', symbol: 'β', value: '\\beta' },
  { label: 'Theta', symbol: 'θ', value: '\\theta' },
  { label: 'Pi', symbol: 'π', value: '\\pi' },
  { label: 'Infinity', symbol: '∞', value: '\\infty' },
  { label: 'Delta', symbol: 'Δ', value: '\\Delta' },
  { label: 'Plus-Minus', symbol: '±', value: '\\pm' },
  { label: 'Times', symbol: '×', value: '\\times' },
  { label: 'Division', symbol: '÷', value: '\\div' },
  { label: 'Not Equal', symbol: '≠', value: '\\neq' },
  { label: 'Approximate', symbol: '≈', value: '\\approx' },
  { label: 'Arrow Right', symbol: '→', value: '\\to' },
];

const parseMeta = (metaStr: string) => {
  const isInline = (metaStr || '').includes('inline');
  let align: 'left' | 'center' | 'right' = 'center';
  if ((metaStr || '').includes('align-left')) align = 'left';
  if ((metaStr || '').includes('align-right')) align = 'right';
  return { isInline, align };
};

const serializeMeta = (isInline: boolean, align: 'left' | 'center' | 'right') => {
  return `${isInline ? 'inline' : 'block'} align-${align}`;
};

export const MathBlockEditor: React.FC<CodeBlockEditorProps> = ({ code, meta }) => {
  const context = useCodeBlockEditorContext();
  const { setCode, setMeta } = context;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [editing, setEditing] = useState(false);

  const { isInline, align } = parseMeta(meta);

  useEffect(() => {
    try {
      const rendered = katex.renderToString(code || '\\text{...}', {
        displayMode: !isInline,
        throwOnError: false,
      });
      setPreviewHtml(rendered);
    } catch (err: any) {
      setPreviewHtml(`<span style="color:red;font-size:12px">${err?.message || 'Error'}</span>`);
    }
  }, [code, isInline]);

  const insertAt = (val: string) => {
    const ta = textareaRef.current;
    if (!ta) { setCode((code || '') + val); return; }
    const s = ta.selectionStart, e = ta.selectionEnd;
    setCode(ta.value.substring(0, s) + val + ta.value.substring(e));
    setTimeout(() => { ta.focus(); ta.setSelectionRange(s + val.length, s + val.length); }, 30);
  };

  // When clicking the preview, switch to edit mode and focus the textarea
  const openEditor = () => {
    setEditing(true);
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  // When the textarea loses focus (and controls dropdown is not open), go back to preview
  const closeEditor = (e: React.FocusEvent) => {
    const related = e.relatedTarget as HTMLElement | null;
    if (related?.closest('[data-math-toolbar]')) return;
    setEditing(false);
  };

  // Preview-only mode: click the rendered formula to start editing
  if (!editing) {
    return (
      <div
        className={cn(
          "rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 my-1.5 cursor-pointer hover:border-primary/50 transition-colors group",
          isInline ? "inline-flex items-center gap-1.5" : "flex flex-col w-full my-4",
          align === 'left' && 'text-left justify-start',
          align === 'center' && 'text-center justify-center',
          align === 'right' && 'text-right justify-end'
        )}
        dir="ltr"
        onClick={openEditor}
        title="برای ویرایش کلیک کنید"
      >
        <div className={cn("w-full overflow-auto", isInline ? "inline-block" : "block")} dangerouslySetInnerHTML={{ __html: previewHtml }} />
        {!isInline && (
          <div className="text-[10px] text-neutral-400 select-none text-right px-2 border-t border-neutral-100 dark:border-neutral-800 pt-1 mt-1 font-sans">
            فرمول ریاضی بلاک ({align === 'left' ? 'چپ‌چین' : align === 'right' ? 'راست‌چین' : 'وسط‌چین'}) - کلیک برای ویرایش
          </div>
        )}
      </div>
    );
  }

  // Edit mode: textarea + symbols + controls + live preview
  return (
    <div className={cn(
      "rounded border border-primary/40 bg-neutral-50 dark:bg-neutral-900 px-3 py-2.5 my-2 text-sm shadow-sm flex flex-col gap-2.5",
      isInline ? "inline-flex w-auto" : "flex w-full"
    )} dir="ltr" data-math-toolbar>
      
      {/* Header / Meta controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-neutral-200 dark:border-neutral-800 font-sans">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-primary">فرمت نمایش:</span>
          {/* Inline vs Block toggles */}
          <button
            type="button"
            onClick={() => setMeta(serializeMeta(true, align))}
            className={cn(
              "px-2 py-0.5 text-[10px] rounded border cursor-pointer transition-colors",
              isInline 
                ? "bg-primary text-primary-foreground border-primary" 
                : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
            )}
          >
            Inline (درون‌خطی)
          </button>
          <button
            type="button"
            onClick={() => setMeta(serializeMeta(false, align))}
            className={cn(
              "px-2 py-0.5 text-[10px] rounded border cursor-pointer transition-colors",
              !isInline 
                ? "bg-primary text-primary-foreground border-primary" 
                : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
            )}
          >
            Block (بلاک)
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-primary">ترازبندی:</span>
          {/* Alignment controls */}
          {(['left', 'center', 'right'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setMeta(serializeMeta(isInline, a))}
              className={cn(
                "px-2 py-0.5 text-[10px] rounded border cursor-pointer transition-colors",
                align === a 
                  ? "bg-primary text-primary-foreground border-primary" 
                  : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
              )}
            >
              {a === 'left' ? 'چپ‌چین' : a === 'center' ? 'وسط‌چین' : 'راست‌چین'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-start gap-2">
        {/* Live preview */}
        <div
          className="min-w-[60px] max-w-[200px] flex items-center justify-center px-2 py-1 shrink-0 cursor-pointer opacity-70 hover:opacity-100 overflow-auto"
          dangerouslySetInnerHTML={{ __html: previewHtml }}
          onClick={() => setEditing(false)}
          title="بستن ویرایشگر (تایید)"
        />

        {/* Input */}
        <textarea
          ref={textareaRef}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onBlur={closeEditor}
          onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false); }}
          rows={1}
          className="font-mono text-xs bg-transparent border-b border-neutral-300 dark:border-neutral-600 outline-none resize-none min-w-[120px] py-1 px-1 flex-1"
          placeholder="E = mc^2"
          onInput={(e) => {
            const t = e.currentTarget;
            t.style.height = 'auto';
            t.style.height = t.scrollHeight + 'px';
          }}
        />

        {/* Symbols dropdown */}
        <details className="relative shrink-0" data-math-toolbar>
          <summary className="cursor-pointer select-none px-1.5 py-0.5 rounded text-xs bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-colors" title="درج نماد">
            fx
          </summary>
          <div className="absolute top-full right-0 z-50 mt-1 grid grid-cols-6 gap-0.5 p-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded shadow-lg w-[210px]">
            {MATH_TEMPLATES.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => { insertAt(t.value); }}
                title={t.label}
                className="w-8 h-8 flex items-center justify-center text-sm hover:bg-primary/10 hover:text-primary rounded transition-colors cursor-pointer"
              >
                {t.symbol}
              </button>
            ))}
          </div>
        </details>
      </div>

      <div className="flex justify-end gap-1.5 pt-1.5 border-t border-neutral-100 dark:border-neutral-800 font-sans">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="px-2.5 py-1 text-[11px] font-medium bg-primary text-primary-foreground hover:bg-primary/90 rounded transition-colors cursor-pointer"
        >
          تایید و بستن
        </button>
      </div>
    </div>
  );
};

export default MathBlockEditor;
