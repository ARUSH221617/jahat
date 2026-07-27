'use client';

import React, { useRef, useState, useEffect } from 'react';
import { type CodeBlockEditorProps, useCodeBlockEditorContext } from '@mdxeditor/editor';
import katex from 'katex';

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

export const MathBlockEditor: React.FC<CodeBlockEditorProps> = ({ code }) => {
  const { setCode } = useCodeBlockEditorContext();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    try {
      const rendered = katex.renderToString(code || '\\text{...}', {
        displayMode: true,
        throwOnError: false,
      });
      setPreviewHtml(rendered);
    } catch (err: any) {
      setPreviewHtml(`<span style="color:red;font-size:12px">${err?.message || 'Error'}</span>`);
    }
  }, [code]);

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

  // When the textarea loses focus (and symbols dropdown is not open), go back to preview
  const closeEditor = (e: React.FocusEvent) => {
    const related = e.relatedTarget as HTMLElement | null;
    if (related?.closest('[data-math-toolbar]')) return;
    setEditing(false);
  };

  // Preview-only mode: click the rendered formula to start editing
  if (!editing) {
    return (
      <div
        className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-2 py-1 my-1 cursor-pointer hover:border-primary/50 transition-colors group"
        dir="ltr"
        onClick={openEditor}
        title="برای ویرایش کلیک کنید"
      >
        <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
        <span className="text-[10px] text-neutral-400 group-hover:text-primary ml-1 select-none">✎</span>
      </div>
    );
  }

  // Edit mode: textarea + symbols + live preview
  return (
    <div className="inline-flex items-start gap-2 rounded border border-primary/40 bg-neutral-50 dark:bg-neutral-900 px-2 py-1.5 my-1 text-sm shadow-sm" dir="ltr" data-math-toolbar>
      {/* Live preview */}
      <div
        className="min-w-[60px] flex items-center justify-center px-2 py-1 shrink-0 cursor-pointer opacity-70 hover:opacity-100"
        dangerouslySetInnerHTML={{ __html: previewHtml }}
        onClick={() => setEditing(false)}
        title="بستن ویرایشگر"
      />

      {/* Input */}
      <textarea
        ref={textareaRef}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onBlur={closeEditor}
        onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false); }}
        rows={1}
        className="font-mono text-xs bg-transparent border-b border-neutral-300 dark:border-neutral-600 outline-none resize-none min-w-[120px] max-w-[300px] py-1 px-1 flex-1"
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
        <div className="absolute top-full left-0 z-50 mt-1 grid grid-cols-6 gap-0.5 p-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded shadow-lg w-[210px]">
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
  );
};

export default MathBlockEditor;
