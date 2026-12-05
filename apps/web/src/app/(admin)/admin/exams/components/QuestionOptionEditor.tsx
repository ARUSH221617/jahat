"use client";

import * as React from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import type { QuestionOption } from "./exam-form.types";
import { createOptionId, toFaNumber } from "./exam-form.utils";
import { ink } from "./form-tokens";

const MIN_OPTIONS = 2;

export interface OptionEditorValue {
  options: QuestionOption[];
  /** The option marked correct. */
  correctId: string | null;
}

/**
 * Edits a multiple-choice question's options. The correct one is marked
 * inline, next to its text, so the two are never far apart.
 */
export function QuestionOptionEditor({
  value,
  onChange,
  error,
}: {
  value: OptionEditorValue;
  onChange: (next: OptionEditorValue) => void;
  error?: string;
}) {
  const { options, correctId } = value;
  // Shown when removing the correct option hands the mark to another.
  const [notice, setNotice] = React.useState<string | null>(null);

  const add = () => {
    setNotice(null);
    onChange({
      correctId,
      options: [...options, { id: createOptionId(options), text: "" }],
    });
  };

  const remove = (index: number) => {
    const removed = options[index];
    const next = options.filter((_, i) => i !== index);
    if (removed.id !== correctId) {
      onChange({ options: next, correctId });
      return;
    }
    // The correct option is gone: the first survivor takes over, and the
    // author is told, because that changes the answer.
    const survivor = next[0]?.id ?? null;
    onChange({ options: next, correctId: survivor });
    setNotice(
      survivor
        ? `گزینه صحیح حذف شد؛ اکنون گزینه ${toFaNumber(1)} صحیح است.`
        : "گزینه صحیح حذف شد.",
    );
  };

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="گزینه‌ها و پاسخ صحیح" className="space-y-2">
        {options.map((option, index) => {
          const isCorrect = option.id === correctId;
          const n = toFaNumber(index + 1);
          return (
            <div
              key={option.id}
              className={cn(
                "flex items-center gap-2 rounded-[18px] border p-1.5 transition-colors sm:gap-2.5 sm:p-2",
                isCorrect
                  ? "border-[#0381fe]/50 bg-[#e8f2ff]"
                  : "border-border/60 bg-card",
              )}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isCorrect}
                aria-label={`گزینه ${n} پاسخ صحیح است`}
                onClick={() => {
                  setNotice(null);
                  onChange({ options, correctId: option.id });
                }}
                className={cn(
                  "flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 sm:size-9",
                  isCorrect
                    ? "bg-[#0381fe] text-white"
                    : "border border-border text-muted-foreground hover:bg-muted",
                )}
                title="انتخاب به عنوان پاسخ صحیح"
              >
                {isCorrect ? (
                  <Check className="size-4" />
                ) : (
                  <span className="text-xs font-bold tabular-nums">{n}</span>
                )}
              </button>
              <Input
                value={option.text}
                onChange={(e) => {
                  setNotice(null);
                  onChange({
                    correctId,
                    options: options.map((o) =>
                      o.id === option.id ? { ...o, text: e.target.value } : o,
                    ),
                  });
                }}
                placeholder={`متن گزینه ${n}`}
                aria-label={`متن گزینه ${n}`}
                className="h-10 flex-1 rounded-[14px]"
              />
              {options.length > MIN_OPTIONS ? (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label={`حذف گزینه ${n}`}
                  title="حذف گزینه"
                  className={cn(
                    "flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[12px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0381fe]/40",
                    ink.danger,
                    "hover:bg-[#ff647c]/10",
                  )}
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="size-3.5" />
          افزودن گزینه
        </Button>
        {notice ? (
          <p role="status" className={cn("text-[11px] font-medium", ink.warning)}>
            {notice}
          </p>
        ) : null}
      </div>
      {error ? <p className={cn("text-[11px] font-medium", ink.danger)}>{error}</p> : null}
    </div>
  );
}
