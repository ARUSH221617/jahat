"use client";

import React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { QuestionFormData } from "./QuestionEditorModal";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { GripVertical, Edit2, Trash2, HelpCircle, FileText, Image as ImageIcon, Zap, Plus } from "lucide-react";
import { QUESTION_TYPES } from "@/lib/constants/bosses";

interface QuestionListBuilderProps {
  questions: QuestionFormData[];
  onChange: (questions: QuestionFormData[]) => void;
  onEditQuestion: (question: QuestionFormData, index: number) => void;
}

interface SortableQuestionItemProps {
  question: QuestionFormData;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
}

function SortableQuestionItem({
  question,
  index,
  onEdit,
  onDelete,
}: SortableQuestionItemProps) {
  const itemId = question.id || `q-item-${index}`;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: itemId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : "auto",
    opacity: isDragging ? 0.6 : 1,
  };

  const typeLabel =
    QUESTION_TYPES.find((t) => t.value === question.type)?.label || question.type;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-start gap-3.5 p-5 bg-card border rounded-[24px] transition-all duration-200 ${
        isDragging
          ? "border-[#0381fe] shadow-lg ring-2 ring-[#0381fe]/20"
          : "border-border/70 hover:border-border hover:shadow-xs"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="mt-1 p-2 text-muted-foreground/50 hover:text-foreground cursor-grab active:cursor-grabbing rounded-[12px] hover:bg-muted transition"
        title="جابجایی ترتیب سوال"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="w-8 h-8 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center text-xs font-bold font-mono shrink-0 mt-0.5 shadow-xs">
        {index + 1}
      </div>

      <div className="flex-1 min-w-0 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs sm:text-sm font-bold text-foreground leading-relaxed">
            {question.questionText}
          </p>

          <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={onEdit}
              className="p-2 rounded-[14px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
              title="ویرایش سوال"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="p-2 rounded-[14px] text-[#ff647c] hover:bg-[#ff647c]/10 transition"
              title="حذف سوال"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-[10px] bg-muted/60 text-muted-foreground border border-border/50">
            {typeLabel}
          </span>

          {question.submissionType === "PAPER_UPLOAD" && (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-[10px] bg-[#ffa100]/10 text-[#ffa100] border border-[#ffa100]/20 inline-flex items-center gap-1">
              <FileText className="w-3 h-3" />
              <span>ارسال دست‌نویس (Paper Upload)</span>
            </span>
          )}

          {question.mediaUrl && (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-[10px] bg-muted/60 text-muted-foreground border border-border/50 inline-flex items-center gap-1">
              <ImageIcon className="w-3 h-3" />
              <span>دارای تصویر / فایل</span>
            </span>
          )}

          <div className="mr-auto flex items-center gap-3 text-xs font-mono">
            <span className="flex items-center gap-1 font-bold text-foreground">
              {question.score} <span className="text-[10px] font-normal text-muted-foreground">نمره</span>
            </span>
            <span className="flex items-center gap-1 text-rose-500 font-bold">
              <Zap className="w-3.5 h-3.5" />
              {question.damagePoints} <span className="text-[10px] font-normal">HP</span>
            </span>
          </div>
        </div>

        {question.rubric && (
          <div className="p-3 bg-muted/40 rounded-[16px] text-xs text-muted-foreground border border-border/40 leading-relaxed">
            <span className="font-bold text-foreground ml-1">راهنمای تصحیح:</span>
            {question.rubric}
          </div>
        )}
      </div>
    </div>
  );
}

export function QuestionListBuilder({
  questions,
  onChange,
  onEditQuestion,
}: QuestionListBuilderProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = questions.findIndex(
      (q, idx) => (q.id || `q-item-${idx}`) === active.id
    );
    const newIndex = questions.findIndex(
      (q, idx) => (q.id || `q-item-${idx}`) === over.id
    );

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(questions, oldIndex, newIndex).map(
        (q, idx) => ({
          ...q,
          order: idx,
        })
      );
      onChange(reordered);
    }
  };

  const handleDelete = (index: number) => {
    const updated = questions
      .filter((_, idx) => idx !== index)
      .map((q, idx) => ({ ...q, order: idx }));
    onChange(updated);
  };

  if (questions.length === 0) {
    return (
      <div className="p-10 text-center border border-dashed border-border/80 rounded-[28px] bg-muted/20 space-y-3">
        <div className="w-14 h-14 rounded-[20px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center mx-auto shadow-xs">
          <HelpCircle className="w-7 h-7" />
        </div>
        <div className="space-y-1 max-w-sm mx-auto">
          <h4 className="text-sm font-bold text-foreground">هنوز سوالی به این آزمون اضافه نشده است</h4>
          <p className="text-xs text-muted-foreground leading-relaxed">
            برای ساخت بانک سوالات، روی دکمه «افزودن سوال جدید» در بالای این بخش کلیک کنید.
          </p>
        </div>
      </div>
    );
  }

  const itemIds = questions.map((q, idx) => q.id || `q-item-${idx}`);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        <div className="space-y-3.5">
          {questions.map((question, index) => (
            <SortableQuestionItem
              key={question.id || `q-item-${index}`}
              question={question}
              index={index}
              onEdit={() => onEditQuestion(question, index)}
              onDelete={() => handleDelete(index)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
