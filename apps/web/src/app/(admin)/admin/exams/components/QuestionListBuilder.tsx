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
import { GripVertical, Edit2, Trash2, HelpCircle, FileText, Image as ImageIcon, Zap } from "lucide-react";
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
      className={`group flex items-start gap-3 p-4 bg-card border rounded-[20px] transition-all duration-200 ${
        isDragging
          ? "border-[#0381fe] shadow-lg ring-2 ring-[#0381fe]/20"
          : "border-border/60 hover:border-border hover:shadow-xs"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="mt-1 p-1 text-muted-foreground/50 hover:text-foreground cursor-grab active:cursor-grabbing rounded-[8px] hover:bg-muted"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="w-7 h-7 rounded-[10px] bg-muted/80 flex items-center justify-center text-xs font-bold font-mono text-muted-foreground shrink-0 mt-0.5">
        {index + 1}
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-bold text-foreground leading-relaxed">
            {question.questionText}
          </p>

          <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onEdit}
              className="h-8 w-8 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onDelete}
              className="h-8 w-8 rounded-[12px] text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="outline" className="text-[10px] rounded-[8px] bg-muted/40 font-medium">
            {typeLabel}
          </Badge>

          {question.submissionType === "PAPER_UPLOAD" && (
            <Badge variant="secondary" className="text-[10px] rounded-[8px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
              <FileText className="w-3 h-3 ml-1" />
              ارسال دست‌نویس (Paper)
            </Badge>
          )}

          {question.mediaUrl && (
            <Badge variant="outline" className="text-[10px] rounded-[8px] text-muted-foreground">
              <ImageIcon className="w-3 h-3 ml-1" />
              دارای تصویر
            </Badge>
          )}

          <div className="mr-auto flex items-center gap-3 text-[11px] text-muted-foreground font-mono">
            <span className="flex items-center gap-1 font-bold text-foreground">
              {question.score} <span className="text-[10px] font-normal text-muted-foreground">نمره</span>
            </span>
            <span className="flex items-center gap-1 text-rose-500 font-bold">
              <Zap className="w-3 h-3" />
              {question.damagePoints} <span className="text-[10px] font-normal">HP</span>
            </span>
          </div>
        </div>

        {question.rubric && (
          <div className="p-2.5 bg-muted/40 rounded-[12px] text-[11px] text-muted-foreground border border-border/40">
            <span className="font-bold text-foreground ml-1">راهنما:</span>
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
      <div className="p-8 text-center border-2 border-dashed border-border/80 rounded-[24px] bg-muted/10 space-y-2">
        <HelpCircle className="w-8 h-8 text-muted-foreground/60 mx-auto" />
        <h4 className="text-xs font-bold text-foreground">هنوز سوالی به این آزمون اضافه نشده است</h4>
        <p className="text-[11px] text-muted-foreground">
          برای ساخت بانک سوالات، روی دکمه "افزودن سوال جدید" در بالای بخش کلیک کنید.
        </p>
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
        <div className="space-y-3">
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
