"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/admin/alert-dialog";
import { EXAM_TYPE_CONFIG } from "../exam-type-config";
import { FormSection } from "../FormSection";
import { QuestionList } from "../QuestionList";
import { toFaNumber } from "../exam-form.utils";
import type { ExamFormApi } from "../use-exam-form";

export function QuestionsSection({ form }: { form: ExamFormApi }) {
  const {
    values,
    questions,
    errors,
    videoTotals,
    openAddQuestion,
    openEditQuestion,
    removeQuestion,
    reorderQuestions,
  } = form;
  const config = EXAM_TYPE_CONFIG[values.type];
  const isVideo = config.questionMode === "video";

  // Deleting a written question loses its text and rubric, so it asks first.
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null);
  const pendingQuestion = questions.find((q) => q.localId === pendingDelete);

  const title = isVideo ? "آزمونک‌های ویدیو" : "بانک سوالات";
  const description = isVideo
    ? `هر آزمونک در ثانیهٔ خودش پخش ویدیو را متوقف می‌کند. مجموعاً ${toFaNumber(videoTotals.checkpointCount)} آزمونک و ${toFaNumber(videoTotals.totalXp)} امتیاز تجربه.`
    : `ترتیب همین فهرست، ترتیب سوالات برای دانش‌آموز است. مجموعاً ${toFaNumber(questions.length)} سوال.`;

  return (
    <FormSection
      icon={<ListIcon />}
      title={title}
      description={description}
      actions={
        <Button type="button" size="sm" onClick={openAddQuestion}>
          <Plus className="size-3.5" />
          {isVideo ? "افزودن آزمونک" : "افزودن سوال"}
        </Button>
      }
    >
      <QuestionList
        questions={questions}
        errors={errors}
        mode={config.questionMode}
        onAdd={openAddQuestion}
        onEdit={openEditQuestion}
        onRemove={setPendingDelete}
        onReorder={reorderQuestions}
        onSeek={isVideo ? form.video.seek : undefined}
      />

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>
              {isVideo ? "این آزمونک حذف شود؟" : "این سوال از آزمون حذف شود؟"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingQuestion?.questionText.trim()
                ? `«${pendingQuestion.questionText.trim()}» ${
                    isVideo ? "از آزمونک‌های ویدیو" : "از بانک سوالات"
                  } حذف می‌شود.`
                : isVideo
                  ? "آزمونک از ویدیو حذف می‌شود."
                  : "سوال از بانک سوالات حذف می‌شود."}{" "}
              تا زمان ذخیرهٔ {isVideo ? "آزمونک‌ها" : "آزمون"}، حذف را می‌توان با بستن صفحه
              بدون ذخیره بازگرداند.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              onClick={() => {
                if (pendingDelete) removeQuestion(pendingDelete);
                setPendingDelete(null);
              }}
            >
              {isVideo ? "حذف آزمونک" : "حذف سوال"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FormSection>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
