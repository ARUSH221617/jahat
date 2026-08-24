'use client';

import React, { useRef, useState } from 'react';
import { type CodeBlockEditorProps, useCodeBlockEditorContext } from '@mdxeditor/editor';
import Mermaid from '@/components/mdx/Mermaid';

interface DiagramTemplate {
  label: string;
  symbol: string;
  value: string;
}

const DIAGRAM_TEMPLATES: DiagramTemplate[] = [
  {
    label: 'Flowchart (فلوچارت)',
    symbol: '⬇️',
    value: `graph TD
    A[شروع] --> B{تصمیم}
    B -->|بله| C[انجام]
    B -->|خیر| D[پایان]`,
  },
  {
    label: 'Flowchart LR (چپ به راست)',
    symbol: '➡️',
    value: `graph LR
    A[ورودی] --> B[پردازش] --> C[خروجی]`,
  },
  {
    label: 'Sequence (توالی)',
    symbol: '🔄',
    value: `sequenceDiagram
    participant A as کاربر
    participant B as سرور
    A->>B: درخواست
    B-->>A: پاسخ`,
  },
  {
    label: 'Class (کلاس)',
    symbol: '🏗️',
    value: `classDiagram
    class Animal {
      +String name
      +move()
    }
    class Dog {
      +bark()
    }
    Animal <|-- Dog`,
  },
  {
    label: 'Pie (دایره‌ای)',
    symbol: '🥧',
    value: `pie title نمودار دایره‌ای
    "بخش اول" : 40
    "بخش دوم" : 30
    "بخش سوم" : 30`,
  },
  {
    label: 'Gantt (گانت)',
    symbol: '📅',
    value: `gantt
    title برنامه پروژه
    dateFormat YYYY-MM-DD
    section فاز ۱
    طراحی :a1, 2024-01-01, 30d
    section فاز ۲
    توسعه :a2, after a1, 40d`,
  },
  {
    label: 'ER (موجودیت)',
    symbol: '🗄️',
    value: `erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ITEM : contains`,
  },
  {
    label: 'State (وضعیت)',
    symbol: '🔵',
    value: `stateDiagram-v2
    [*] --> Idle
    Idle --> Processing : start
    Processing --> Done : finish
    Done --> [*]`,
  },
  {
    label: 'Mindmap (نقشه ذهن)',
    symbol: '🧠',
    value: `mindmap
  root((موضوع))
    شاخه ۱
      زیرشاخه
    شاخه ۲
      زیرشاخه`,
  },
];

// Snippet helpers to insert partial syntax
const SNIPPET_HELPERS = [
  { label: 'گره مستطیلی', symbol: 'A', value: 'A[متن]' },
  { label: 'گره گرد', symbol: '(A)', value: 'A(متن)' },
  { label: 'الماس (تصمیم)', symbol: '◇', value: 'A{تصمیم}' },
  { label: 'پیکان ساده', symbol: '→', value: ' --> ' },
  { label: 'پیکان خط‌چین', symbol: '⇢', value: ' -.-> ' },
  { label: 'پیکان با برچسب', symbol: '→|x|', value: ' -->|برچسب| ' },
  { label: 'شرکت‌کننده', symbol: '👤', value: 'participant X as نام' },
  { label: 'پیام ترتیبی', symbol: '💬', value: 'A->>B: پیام' },
  { label: 'زیرگروه (Subgraph)', symbol: '📦', value: 'subgraph عنوان\n    \nend' },
];

export const MermaidBlockEditor: React.FC<CodeBlockEditorProps> = ({ code }) => {
  const { setCode } = useCodeBlockEditorContext();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(!code?.trim());

  const insertAt = (val: string) => {
    const ta = textareaRef.current;
    if (!ta) { setCode((code || '') + val); return; }
    const s = ta.selectionStart, e = ta.selectionEnd;
    setCode(ta.value.substring(0, s) + val + ta.value.substring(e));
    setTimeout(() => { ta.focus(); ta.setSelectionRange(s + val.length, s + val.length); }, 30);
  };

  const openEditor = () => {
    setEditing(true);
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  // Preview-only mode
  if (!editing && code?.trim()) {
    return (
      <div
        className="rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 p-3 my-2 cursor-pointer hover:border-primary/50 transition-colors group"
        onClick={openEditor}
        title="برای ویرایش کلیک کنید"
      >
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs text-neutral-400 font-semibold">📊 Mermaid</span>
          <span className="text-[10px] text-neutral-400 group-hover:text-primary select-none">✎ ویرایش</span>
        </div>
        <div className="flex justify-center overflow-auto">
          <Mermaid chart={code} />
        </div>
      </div>
    );
  }

  // Edit mode
  return (
    <div className="rounded border border-primary/40 bg-neutral-50 dark:bg-neutral-900 p-3 my-2 space-y-2 shadow-sm" dir="ltr">
      {/* Header */}
      <div className="flex justify-between items-center">
        <span className="text-xs font-semibold text-neutral-500">📊 ویرایش نمودار Mermaid</span>
        {code?.trim() && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-[10px] text-neutral-400 hover:text-primary cursor-pointer select-none"
          >
            بستن ✕
          </button>
        )}
      </div>

      {/* Template quick-start buttons */}
      <div className="space-y-1">
        <span className="block text-[10px] text-neutral-400">قالب آماده:</span>
        <div className="flex flex-wrap gap-1">
          {DIAGRAM_TEMPLATES.map((t, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCode(t.value)}
              title={t.label}
              className="px-2 py-0.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
            >
              {t.symbol} {t.label.split('(')[0].trim()}
            </button>
          ))}
        </div>
      </div>

      {/* Snippet helpers */}
      <div className="space-y-1">
        <span className="block text-[10px] text-neutral-400">درج سریع:</span>
        <div className="flex flex-wrap gap-0.5">
          {SNIPPET_HELPERS.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => insertAt(s.value)}
              title={s.label}
              className="px-1.5 py-0.5 text-[11px] font-mono bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
            >
              {s.symbol}
            </button>
          ))}
        </div>
      </div>

      {/* Code + Preview side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <textarea
          ref={textareaRef}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full h-48 font-mono text-xs p-2 border border-neutral-200 dark:border-neutral-700 rounded bg-white dark:bg-black text-black dark:text-white outline-none focus:ring-1 focus:ring-primary resize-none"
          placeholder="graph TD&#10;    A --> B"
          dir="ltr"
        />
        <div className="border border-neutral-200 dark:border-neutral-700 rounded p-2 bg-white dark:bg-neutral-950 flex justify-center items-center overflow-auto h-48">
          {code?.trim() ? (
            <Mermaid chart={code} />
          ) : (
            <span className="text-neutral-400 text-xs">یک قالب انتخاب کنید یا کد بنویسید</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MermaidBlockEditor;
