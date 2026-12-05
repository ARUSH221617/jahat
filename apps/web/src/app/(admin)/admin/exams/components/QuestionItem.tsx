"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, GripVertical, Pencil, Play, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { QUESTION_TYPES } from "@/lib/constants/bosses";
import type { QuestionFormData } from "./exam-form.types";
import { formatTimestampFa, toFaNumber } from "./exam-form.utils";
import { ink, surface } from "./form-tokens";

/**
 * One row of the question bank. The drag handle is a real button so the
 * row can be reordered with the keyboard as well as the pointer.
 */
export function QuestionItem({
  question,
  position,
  error,
  mode = "exam",
  onEdit,
  onRemove,
  onSeek,
}: {
  question: QuestionFormData;
  /** 1-based, shown to the author. */
  position: number;
  /** Validation message for this question, if any. */
  error?: string;
  /** Exam questions show score and damage; checkpoints show time and XP. */
  mode?: "exam" | "video";
  onEdit: () => void;
  onRemove: () => void;
  /** Brings the lesson's video to a checkpoint's moment (video mode). */
  onSeek?: (timestampSec: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: question.localId });

  const typeLabel =
    QUESTION_TYPES.find((t) => t.value === question.type)?.label ?? question.type;
  const isVideo = mode === "video";
  const isPaper = !isVideo && question.submissionType === "PAPER_UPLOAD";
  const hasMedia = !isVideo && Boolean(question.mediaUrl);

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 50 : undefined,
      }}
      className={cn(
        "rounded-[22px] border bg-card p-3 transition-shadow sm:p-4",
        error
          ? "border-destructive"
          : isDragging
            ? "border-[#0381fe] shadow-lg ring-2 ring-[#0381fe]/20"
            : "border-border/70 shadow-xs",
      )}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-describedby={KEYBOARD_HELP_ID}
          className="mt-0.5 flex size-12 shrink-0 cursor-grab items-center justify-center rounded-[16px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 outline-none"
        >
          <GripVertical className="size-4" />
        </button>

        <span
          aria-hidden="true"
          className="mt-1.5 flex size-8 shrink-0 items-center justify-center rounded-[12px] bg-[#e8f2ff] text-xs font-black tabular-nums text-[#0381fe]"
        >
          {toFaNumber(position)}
        </span>

        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="line-clamp-2 text-sm font-bold leading-relaxed text-foreground">
            {question.questionText.trim() || (
              <span className="font-normal text-muted-foreground">بدون متن</span>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
            <span className="rounded-[10px] border border-border/60 bg-muted/60 px-2.5 py-0.5 font-medium text-muted-foreground">
              {typeLabel}
            </span>
            {isVideo ? (
              <button
                type="button"
                onClick={() => onSeek?.(question.timestampSec ?? 0)}
                disabled={!onSeek}
                title="پخش ویدیو از این لحظه"
                aria-label={`پرش ویدیو به ${formatTimestampFa(question.timestampSec ?? 0)}`}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1 rounded-[10px] border border-[#0381fe]/30 bg-[#e8f2ff] px-2.5 py-0.5 font-bold tabular-nums text-[#0381fe] transition-colors outline-none hover:bg-[#0381fe]/15 focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 disabled:cursor-default",
                )}
              >
                <Clock className="size-3" aria-hidden="true" />
                {formatTimestampFa(question.timestampSec ?? 0)}
              </button>
            ) : null}
            {isPaper ? (
              <span
                className={cn(
                  "rounded-[10px] border border-[#ffa100]/30 px-2.5 py-0.5 font-bold",
                  surface.warning,
                  ink.warning,
                )}
              >
                ارسال عکس دست‌نویس
              </span>
            ) : null}
            {hasMedia ? (
              <span className="rounded-[10px] border border-border/60 bg-muted/60 px-2.5 py-0.5 font-medium text-muted-foreground">
                دارای تصویر
              </span>
            ) : null}
            <span className="ms-auto inline-flex items-center gap-3 font-medium tabular-nums">
              {isVideo ? (
                <span>
                  <span className="font-black text-foreground">{toFaNumber(question.score)}</span>{" "}
                  <span className="text-muted-foreground">امتیاز</span>
                </span>
              ) : (
                <>
                  <span>
                    <span className="font-black text-foreground">{toFaNumber(question.score)}</span>{" "}
                    <span className="text-muted-foreground">نمره</span>
                  </span>
                  <span>
                    <span className={cn("font-black", ink.danger)}>
                      {toFaNumber(question.damagePoints)}
                    </span>{" "}
                    <span className="text-muted-foreground">ضربه</span>
                  </span>
                </>
              )}
            </span>
          </div>

          {question.rubric ? (
            <p className="line-clamp-2 rounded-[14px] bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              <span className="font-bold text-foreground">
                {isVideo ? "توضیح پاسخ: " : "راهنمای تصحیح: "}
              </span>
              {question.rubric}
            </p>
          ) : null}

          {error ? <p className={cn("text-[11px] font-medium", ink.danger)}>{error}</p> : null}
        </div>

        {isVideo ? (
          <div className="flex shrink-0 flex-col gap-1">
            <IconButton
              label="پرش ویدیو به این آزمونک"
              onClick={() => onSeek?.(question.timestampSec ?? 0)}
            >
              <Play className="size-4" />
            </IconButton>
            <IconButton label="ویرایش آزمونک" onClick={onEdit}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label="حذف آزمونک"
              onClick={onRemove}
              danger
            >
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        ) : (
          <div className="flex shrink-0 flex-col gap-1">
            <IconButton label="ویرایش سوال" onClick={onEdit}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label="حذف سوال"
              onClick={onRemove}
              danger
            >
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        )}
      </div>
    </li>
  );
}

function IconButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-12 cursor-pointer items-center justify-center rounded-[16px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0381fe]/40",
        danger
          ? cn(ink.danger, "hover:bg-[#ff647c]/10")
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** id of the keyboard instructions QuestionList renders for screen readers. */
export const KEYBOARD_HELP_ID = "question-list-keyboard-help";
