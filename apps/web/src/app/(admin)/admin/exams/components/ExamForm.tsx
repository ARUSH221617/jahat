"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
import type { ExamFormProps, QuestionFormData } from "./exam-form.types";
import {
  buildExamPayload,
  buildInVideoQuizPayloads,
  createDefaultOptions,
  readApiError,
  toFaNumber,
} from "./exam-form.utils";
import { EXAM_TYPE_CONFIG } from "./exam-type-config";
import { useExamForm } from "./use-exam-form";
import { useUnsavedChangesGuard } from "./use-unsaved-changes";
import { ExamBalanceRail } from "./ExamBalanceRail";
import { ExamHeader } from "./ExamHeader";
import { QuestionEditorDialog } from "./QuestionEditorDialog";
import { VideoLessonStage } from "./VideoLessonStage";
import { BasicsSection } from "./sections/BasicsSection";
import { BossSection } from "./sections/BossSection";
import { QuestionsSection } from "./sections/QuestionsSection";
import { ink } from "./form-tokens";

export function ExamForm({
  initialData,
  courses,
  isEditing = false,
}: ExamFormProps) {
  const router = useRouter();
  const form = useExamForm({ initialData, courses });
  const { values, editor, closeEditor, saveQuestion, isDirty, validateBeforeSubmit } = form;
  const config = EXAM_TYPE_CONFIG[values.type];
  const isVideo = config.questionMode === "video";

  const [isSaving, setIsSaving] = React.useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = React.useState(false);
  const [leaveUrl, setLeaveUrl] = React.useState<string | null>(null);
  // Warnings are not blockers, but saving one needs a yes from the author.
  const [confirmWarningsOpen, setConfirmWarningsOpen] = React.useState(false);

  useUnsavedChangesGuard(isDirty);

  /** Creates one `Exam` row with its questions. */
  const submitExam = React.useCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const payload = buildExamPayload(form.values, form.questions);
      const url = isEditing ? `/api/admin/exams/${initialData?.id}` : "/api/admin/exams";
      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const { message, details } = await readApiError(response);
        toast.error(message, details.length > 0 ? { description: details.join("، ") } : undefined);
        return;
      }

      toast.success(
        isEditing ? "تغییرات آزمون ذخیره شد" : "آزمون ساخته شد",
        {
          description: `${toFaNumber(form.totals.questionCount)} سوال، ${toFaNumber(form.totals.maxScore)} نمره.`,
        },
      );
      router.push("/admin/exams");
      router.refresh();
    } catch {
      toast.error("ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.");
    } finally {
      setIsSaving(false);
    }
  }, [form.values, form.questions, form.totals, isEditing, initialData?.id, isSaving, router]);

  /**
   * Creates one `InVideoQuiz` checkpoint per question, on the lesson's
   * own interactive surface. A failure names the checkpoint so the
   * author knows which pause did not land; earlier ones stay created,
   * and the author can re-run from the lesson page for the rest.
   */
  const submitVideoQuizzes = React.useCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const payloads = buildInVideoQuizPayloads(form.questions);
      const created: number[] = [];

      for (const [index, payload] of payloads.entries()) {
        const response = await fetch(
          `/api/admin/lessons/${form.values.lessonId}/interactive`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "create-quiz", ...payload }),
          },
        );

        if (!response.ok) {
          const { message, details } = await readApiError(response);
          const name = `آزمونک ${toFaNumber(index + 1)}`;
          toast.error(`${name} ذخیره نشد`, {
            description: [message, ...details].join("، "),
          });
          return;
        }
        created.push(index);
      }

      toast.success(
        created.length === 1 ? "آزمونک افزوده شد" : `${toFaNumber(created.length)} آزمونک افزوده شد`,
        {
          description: form.lesson ? `در ویدیوی «${form.lesson.title}».` : undefined,
        },
      );
      router.push(`/admin/lessons/${form.values.lessonId}/interactive`);
      router.refresh();
    } catch {
      toast.error("ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.");
    } finally {
      setIsSaving(false);
    }
  }, [form.questions, form.values.lessonId, form.lesson, isSaving, router]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!validateBeforeSubmit()) {
      toast.error("چند مورد در فرم نیاز به اصلاح دارد");
      event.currentTarget
        .querySelector<HTMLElement>("[aria-invalid='true']")
        ?.focus();
      return;
    }

    // Warnings describe work that saves fine but misbehaves for students;
    // the author confirms once, at the moment it matters.
    if (form.warnings.length > 0) {
      setConfirmWarningsOpen(true);
      return;
    }
    void (isVideo ? submitVideoQuizzes() : submitExam());
  };

  /** Leaving via the breadcrumb or the cancel button. */
  const attemptLeave = (url: string) => {
    if (isDirty) {
      setLeaveUrl(url);
      setLeaveDialogOpen(true);
    } else {
      router.push(url);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <ExamHeader
          form={form}
          isEditing={isEditing}
          examTitle={initialData?.title}
          isSaving={isSaving}
          onAttemptLeave={() => attemptLeave("/admin/exams")}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            <BasicsSection form={form} courses={courses} isEditing={isEditing} />
            {isVideo ? <VideoLessonStage form={form} /> : null}
            <QuestionsSection form={form} />
            {config.hasBoss ? <BossSection form={form} /> : null}
          </div>

          <div className="min-w-0">
            <ExamBalanceRail form={form} />
          </div>
        </div>
      </form>

      {/* Portalled dialogs stay outside the form so their buttons can
          never submit the exam. */}

      <QuestionEditorDialog
        open={editor !== null}
        mode={config.questionMode}
        initial={editor?.draft ?? BLANK_DRAFT}
        video={
          isVideo
            ? {
                currentTime: form.video.currentTime,
                // Seeking needs a loaded player; until then the button waits.
                canSeek: form.video.status === "ready" && Boolean(form.video.data?.src),
                seek: form.video.seek,
              }
            : undefined
        }
        onCancel={closeEditor}
        onSave={(draft: QuestionFormData) => saveQuestion(draft, editor?.localId ?? null)}
      />

      <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>تغییرات ذخیره نشده‌اند</AlertDialogTitle>
            <AlertDialogDescription>
              با خروج، {isVideo ? "آزمونک‌ها" : "سوالات"} و تنظیماتی که در این صفحه تغییر داده‌اید
              از دست می‌رود.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>ادامهٔ ویرایش</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              onClick={() => {
                setLeaveDialogOpen(false);
                router.push(leaveUrl ?? "/admin/exams");
              }}
            >
              خروج بدون ذخیره
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmWarningsOpen} onOpenChange={setConfirmWarningsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>
              {isVideo ? "این آزمونک‌ها افزوده شوند؟" : "این آزمون ذخیره شود؟"}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <ul className="list-inside list-disc space-y-1 text-right">
                {form.warnings.map((warning) => (
                  <li key={warning} className={ink.warning}>
                    {warning}
                  </li>
                ))}
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>بازگشت به فرم</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              onClick={() => {
                setConfirmWarningsOpen(false);
                void (isVideo ? submitVideoQuizzes() : submitExam());
              }}
            >
              {isVideo ? "افزودن به هر حال" : "ذخیره به هر حال"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Placeholder while the editor dialog mounts its real draft on open. */
const BLANK_DRAFT: QuestionFormData = {
  localId: "blank",
  questionText: "",
  type: "MULTIPLE_CHOICE",
  submissionType: "IN_APP_INPUT",
  options: createDefaultOptions(),
  correctAnswer: "1",
  rubric: null,
  score: 1,
  damagePoints: 20,
  order: 0,
};
