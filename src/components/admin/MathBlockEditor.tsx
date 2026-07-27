'use client';

import React, { useRef, useState, useEffect } from 'react';
import { type CodeBlockEditorProps, useCodeBlockEditorContext } from '@mdxeditor/editor';
import katex from 'katex';

interface MathTemplate {
  label: string;
  symbol: string; // The display symbol on the button
  value: string; // The LaTeX code to insert
}

const MATH_TEMPLATES: MathTemplate[] = [
  // Operations & Fractions
  { label: 'Fraction (کسر)', symbol: 'a/b', value: '\\frac{a}{b}' },
  { label: 'Square Root (رادیکال)', symbol: '√x', value: '\\sqrt{x}' },
  { label: 'N-th Root (فرجه n)', symbol: 'ⁿ√x', value: '\\sqrt[n]{x}' },
  { label: 'Power (توان)', symbol: 'x²', value: 'x^{2}' },
  { label: 'Subscript (زیرنویس)', symbol: 'xᵢ', value: 'x_{i}' },
  
  // Calculus & Algebra
  { label: 'Integral (انتگرال)', symbol: '∫', value: '\\int_{a}^{b} x \\,dx' },
  { label: 'Summation (جمع)', symbol: '∑', value: '\\sum_{i=1}^{n} i' },
  { label: 'Product (ضرب)', symbol: '∏', value: '\\prod_{i=1}^{n} x_i' },
  { label: 'Limit (حد)', symbol: 'lim', value: '\\lim_{x \\to \\infty} f(x)' },
  
  // Matrices & Brackets
  { label: 'Parentheses (پرانتز)', symbol: '(x)', value: '\\left( x \\right)' },
  { label: 'Brackets (براکت)', symbol: '[x]', value: '\\left[ x \\right]' },
  { label: 'Matrix (ماتریس)', symbol: '[m]', value: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },

  // Greek & Common Symbols
  { label: 'Greek Alpha', symbol: 'α', value: '\\alpha' },
  { label: 'Greek Beta', symbol: 'β', value: '\\beta' },
  { label: 'Greek Theta', symbol: 'θ', value: '\\theta' },
  { label: 'Greek Pi', symbol: 'π', value: '\\pi' },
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

  // Update KaTeX preview
  useEffect(() => {
    try {
      const rendered = katex.renderToString(code || '\\text{فرمول خالی است}', {
        displayMode: true,
        throwOnError: false,
      });
      setPreviewHtml(rendered);
    } catch (err: any) {
      setPreviewHtml(`<span class="text-red-500 font-mono text-sm">${err?.message || 'خطا در رندر فرمول'}</span>`);
    }
  }, [code]);

  // Insert template value at cursor
  const handleInsertTemplate = (templateValue: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setCode((code || '') + templateValue);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = textarea.value;
    const newText = currentText.substring(0, start) + templateValue + currentText.substring(end);
    
    setCode(newText);

    // Reposition cursor and refocus
    setTimeout(() => {
      textarea.focus();
      const cursorPosition = start + templateValue.length;
      textarea.setSelectionRange(cursorPosition, cursorPosition);
    }, 50);
  };

  return (
    <div className="border border-neutral-300 dark:border-neutral-700 rounded-md p-4 bg-neutral-50 dark:bg-neutral-900 my-4 space-y-4 text-right" dir="rtl">
      <div className="flex justify-between items-center border-b pb-2 mb-2">
        <span className="font-semibold text-sm text-neutral-600 dark:text-neutral-300 flex items-center gap-2">
          📐 ویرایشگر فرمول ریاضی (LaTeX)
        </span>
      </div>

      {/* Symbol Templates Toolbar */}
      <div className="space-y-1">
        <span className="block text-xs font-semibold text-neutral-500 mb-1">ابزارهای درج فرمول (مشابه ورد):</span>
        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-1 p-2 bg-neutral-100 dark:bg-neutral-800 rounded border border-neutral-200 dark:border-neutral-700 max-h-32 overflow-y-auto">
          {MATH_TEMPLATES.map((tmpl, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleInsertTemplate(tmpl.value)}
              title={tmpl.label}
              className="py-1 px-2 text-sm font-mono bg-white dark:bg-neutral-900 hover:bg-primary/10 hover:text-primary border border-neutral-200 dark:border-neutral-700 rounded transition-colors text-center cursor-pointer flex justify-center items-center"
              dir="ltr"
            >
              {tmpl.symbol}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Editor Textarea */}
        <div>
          <label className="block text-xs font-semibold text-neutral-500 mb-1">کد فرمول (LaTeX):</label>
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full h-40 font-mono text-sm p-3 border rounded bg-white dark:bg-black text-black dark:text-white outline-none focus:ring-2 focus:ring-primary"
            placeholder="مثال: E = mc^2"
            dir="ltr"
          />
        </div>

        {/* Live Formatted Preview */}
        <div className="border rounded p-3 bg-white dark:bg-neutral-950 flex flex-col justify-center items-center overflow-auto h-40 relative">
          <label className="absolute top-2 right-2 text-xs font-semibold text-neutral-400">پیش‌نمایش فرمول:</label>
          <div 
            className="w-full flex justify-center items-center overflow-auto py-4"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </div>
      </div>
    </div>
  );
};

export default MathBlockEditor;
