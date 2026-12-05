"use client";

import * as React from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import type { QuestionFormData } from "./exam-form.types";
import { sortCheckpointsByTime, toFaNumber } from "./exam-form.utils";
import { KEYBOARD_HELP_ID, QuestionItem } from "./QuestionItem";

/**
 * Error keys for a question look like `questions.3.questionText`; this
 * pulls out the first message for the question at `index`, if any.
 */
function errorForQuestion(
  errors: Record<string, string>,
  index: number,
): string | undefined {
  const prefix = `questions.${index}.`;
  const entry = Object.entries(errors).find(([key]) => key.startsWith(prefix));
  return entry?.[1];
}

export function QuestionList({
  questions,
  errors,
  mode = "exam",
  onAdd,
  onEdit,
  onRemove,
  onReorder,
  onSeek,
}: {
  questions: QuestionFormData[];
  errors: Record<string, string>;
  /** Question editor variant the parent assessment uses. */
  mode?: "exam" | "video";
  onAdd: () => void;
  onEdit: (localId: string) => void;
  onRemove: (localId: string) => void;
  onReorder: (activeId: string, overId: string) => void;
  /** Brings the lesson's video to a checkpoint's moment (video mode). */
  onSeek?: (timestampSec: number) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = React.useMemo(() => questions.map((q) => q.localId), [questions]);

  // Checkpoints are listed by their time, but errors are keyed by the
  // question's position in the bank, so each row remembers its own.
  const rows = React.useMemo(() => {
    const indexOf = new Map(questions.map((q, i) => [q.localId, i]));
    return mode === "video"
      ? sortCheckpointsByTime(questions).map((q) => ({ q, index: indexOf.get(q.localId) ?? 0 }))
      : questions.map((q, index) => ({ q, index }));
  }, [questions, mode]);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(String(active.id), String(over.id));
  };

  const positionOf = React.useCallback(
    (id: string) => questions.findIndex((q) => q.localId === id) + 1,
    [questions],
  );

  if (questions.length === 0) {
    return <QuestionListEmpty mode={mode} onAdd={onAdd} />;
  }

  const list = (
    <ul className="space-y-3">
      {rows.map(({ q, index }, position) => (
        <QuestionItem
          key={q.localId}
          question={q}
          position={position + 1}
          error={errorForQuestion(errors, index)}
          mode={mode}
          onEdit={() => onEdit(q.localId)}
          onRemove={() => onRemove(q.localId)}
          onSeek={onSeek}
        />
      ))}
    </ul>
  );

  // The video fixes the order of its checkpoints, so there is nothing
  // to drag; the list simply reads in the order the video plays them.
  if (mode === "video") {
    return list;
  }

  return (
    <div className="space-y-3">
      <p id={KEYBOARD_HELP_ID} className="sr-only">
        برای جابه‌جایی، دستگیره سوال را با ورود یا فاصله بردارید و با کلیدهای جهت جابه‌جا کنید؛
        با ورود یا فاصله بگذارید و با گریز لغو کنید.
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) =>
              `سوال ${toFaNumber(positionOf(String(active.id)))} برداشته شد`,
            onDragOver: ({ active, over }) =>
              over
                ? `سوال ${toFaNumber(positionOf(String(active.id)))} روی سوال ${toFaNumber(positionOf(String(over.id)))}`
                : "",
            onDragEnd: ({ active, over }) =>
              over
                ? `سوال در جای ${toFaNumber(positionOf(String(over.id)))} گذاشته شد`
                : "",
            onDragCancel: () => "جابه‌جایی لغو شد",
          },
          screenReaderInstructions: {
            draggable:
              "برای برداشتن سوال، کلید ورود یا فاصله را بزنید. با کلیدهای جهت جابه‌جا کنید و دوباره ورود یا فاصله بزنید تا گذاشته شود.",
          },
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {list}
        </SortableContext>
      </DndContext>
    </div>
  );
}

function QuestionListEmpty({
  mode,
  onAdd,
}: {
  mode: "exam" | "video";
  onAdd: () => void;
}) {
  const isVideo = mode === "video";
  return (
    <div className="flex flex-col items-center gap-4 rounded-[22px] border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
      <svg
        viewBox="0 0 96 72"
        className="w-28 text-[#0381fe]"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Three blank question slips, fanned. */}
        <rect x="26" y="6" width="44" height="30" rx="7" opacity="0.25" />
        <rect x="20" y="15" width="44" height="30" rx="7" opacity="0.5" />
        <rect x="14" y="25" width="44" height="30" rx="7" className="fill-card" />
        <path d="M23 35h26M23 43h16" />
        <circle cx="70" cy="56" r="12" className="fill-card" />
        <path d="M70 51v10M65 56h10" />
      </svg>
      <div className="space-y-1.5">
        <h3 className="text-sm font-bold text-foreground">
          {isVideo ? "هنوز آزمونکی نیست" : "بانک سوال خالی است"}
        </h3>
        <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
          {isVideo
            ? "ویدیو را به لحظه‌ای ببرید که می‌خواهید دانش‌آموز سنجیده شود، سپس آزمونک آنجا بنویسید."
            : "آزمون با اولین سوالی که می‌نویسید شکل می‌گیرد."}
        </p>
      </div>
      <Button type="button" onClick={onAdd} className="mt-1">
        <Plus className="size-4" />
        {isVideo ? "نوشتن اولین آزمونک" : "نوشتن اولین سوال"}
      </Button>
    </div>
  );
}
