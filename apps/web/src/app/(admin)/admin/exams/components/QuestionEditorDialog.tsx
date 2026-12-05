"use client";

import * as React from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/admin/dialog";
import { Input } from "@/components/ui/admin/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/admin/radio-group";
import { Label } from "@/components/ui/admin/label";
import { Textarea } from "@/components/ui/admin/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { QUESTION_TYPES } from "@/lib/constants/bosses";
import type {
  FieldErrors,
  QuestionFormData,
  QuestionType,
  SubmissionType,
} from "./exam-form.types";
import {
  answerForType,
  createDefaultOptions,
  formatTimestamp,
  formatTimestampFa,
  normaliseOptions,
  parseTimestamp,
  SUBMISSION_TYPES,
} from "./exam-form.utils";
import { validateCheckpoint, validateQuestion } from "./exam-form.validation";
import { FormField } from "./FormField";
import { ink } from "./form-tokens";
import { QuestionOptionEditor } from "./QuestionOptionEditor";

/** What the question editor needs from the lesson's video (video mode). */
export interface QuestionEditorVideo {
  currentTime: number;
  /** The stage has loaded and its player can seek. */
  canSeek: boolean;
  seek: (seconds: number) => void;
}

/**
 * The question editor, in the variant the assessment needs: exam
 * questions carry score and damage and may be written on paper; video
 * checkpoints are tap-to-answer (multiple-choice or true/false), pause
 * the video at a timestamp and award XP.
 */
export function QuestionEditorDialog({
  open,
  mode = "exam",
  initial,
  video,
  onCancel,
  onSave,
}: {
  open: boolean;
  mode?: "exam" | "video";
  /** Snapshot of the question to edit, or a blank one to add. */
  initial: QuestionFormData;
  /** The lesson's playhead, so a checkpoint can take the current moment. */
  video?: QuestionEditorVideo;
  onCancel: () => void;
  onSave: (question: QuestionFormData) => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const isVideo = mode === "video";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader className="border-b border-border/40 pb-4 text-right">
          <DialogTitle id={titleId}>
            {initial.id ? (isVideo ? "ویرایش آزمونک" : "ویرایش سوال") : isVideo ? "آزمونک جدید" : "سوال جدید"}
          </DialogTitle>
          <DialogDescription id={descriptionId}>
            {isVideo
              ? "صورت سوال، گزینه‌ها و ثانیه‌ای که پخش ویدیو در آن متوقف می‌شود را مشخص کنید."
              : "صورت سوال، شیوه پاسخ‌دادن دانش‌آموز و ارزش آن در کارنامه و نبرد را مشخص کنید."}
          </DialogDescription>
        </DialogHeader>
        {/* The content unmounts when closed, so the draft starts fresh each time. */}
        <QuestionEditorBody
          key={mode}
          mode={mode}
          initial={initial}
          video={video}
          onCancel={onCancel}
          onSave={onSave}
        />
      </DialogContent>
    </Dialog>
  );
}

function QuestionEditorBody({
  mode,
  initial,
  video,
  onCancel,
  onSave,
}: {
  mode: "exam" | "video";
  initial: QuestionFormData;
  video?: QuestionEditorVideo;
  onCancel: () => void;
  onSave: (question: QuestionFormData) => void;
}) {
  const isVideo = mode === "video";
  const [draft, setDraft] = React.useState<QuestionFormData>(() => {
    const base = normaliseOptions(initial.options);
    const options =
      initial.type === "MULTIPLE_CHOICE" && base.length === 0
        ? createDefaultOptions()
        : base;
    return {
      ...initial,
      options,
      correctAnswer: answerForType(initial.type, initial.correctAnswer, options),
    };
  });
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const formRef = React.useRef<HTMLFormElement>(null);

  const patch = (changes: Partial<QuestionFormData>) =>
    setDraft((prev) => ({ ...prev, ...changes }));

  const changeType = (type: QuestionType) => {
    const options =
      type === "MULTIPLE_CHOICE" && draft.options?.length === 0
        ? createDefaultOptions()
        : draft.options;
    patch({
      type,
      options,
      correctAnswer: answerForType(type, draft.correctAnswer, options),
    });
  };

  /** Timestamp text input holds `m:ss`; the draft keeps seconds. */
  const [timestampText, setTimestampText] = React.useState(() =>
    formatTimestamp(initial.timestampSec ?? 0),
  );

  const changeTimestamp = (text: string) => {
    setTimestampText(text);
    const seconds = parseTimestamp(text);
    if (seconds === null) {
      patch({ timestampSec: -1 });
    } else {
      patch({ timestampSec: seconds });
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // This dialog is portalled, so without this the submit would also
    // reach the exam form that opened it.
    event.stopPropagation();

    const nextErrors = isVideo ? validateCheckpoint(draft) : validateQuestion(draft);
    setErrors(nextErrors);

    const firstInvalid = Object.keys(nextErrors).length > 0
      ? formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")
      : null;
    firstInvalid?.focus();

    if (Object.keys(nextErrors).length > 0) return;
    onSave(draft);
  };

  /** Question types the editor offers; checkpoints answer by tapping. */
  const typeOptions = isVideo
    ? QUESTION_TYPES.filter((t) => t.value === "MULTIPLE_CHOICE" || t.value === "TRUE_FALSE")
    : QUESTION_TYPES;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
      <FormField label="صورت سوال" error={errors.questionText}>
        {({ id, ...aria }) => (
          <Textarea
            id={id}
            {...aria}
            value={draft.questionText}
            onChange={(e) => patch({ questionText: e.target.value })}
            placeholder="صورت سوال، مسئله یا دستورالعمل را بنویسید…"
            className="min-h-24 rounded-[18px]"
          />
        )}
      </FormField>

      {!isVideo ? (
        <FormField
          label="آدرس تصویر یا نمودار"
          optional
          hint="نشانی کامل تصویر، مانند https://example.com/chart.png"
        >
          {({ id, ...aria }) => (
            <Input
              id={id}
              {...aria}
              dir="ltr"
              type="url"
              value={draft.mediaUrl ?? ""}
              onChange={(e) => patch({ mediaUrl: e.target.value || null })}
              placeholder="https://example.com/chart.png"
              className="rounded-[16px] font-mono text-left"
            />
          )}
        </FormField>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label={isVideo ? "نوع آزمونک" : "نوع سوال"}>
          {({ id, ...aria }) => (
            <Select value={draft.type} onValueChange={(v) => changeType(v as QuestionType)}>
              <SelectTrigger id={id} {...aria}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((qt) => (
                  <SelectItem key={qt.value} value={qt.value}>
                    {qt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        {isVideo ? (
          <FormField
            label="زمان نمایش در ویدیو"
            hint="مانند 12:45؛ پخش ویدیو در همین ثانیه متوقف می‌شود."
            error={errors.timestampSec}
          >
            {({ id, ...aria }) => (
              <div className="space-y-1.5">
                <Input
                  id={id}
                  {...aria}
                  dir="ltr"
                  inputMode="numeric"
                  value={timestampText}
                  onChange={(e) => changeTimestamp(e.target.value)}
                  placeholder="12:45"
                  className="rounded-[16px] text-left font-mono tabular-nums"
                />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
                  {draft.timestampSec !== undefined && draft.timestampSec >= 0 ? (
                    <span className="tabular-nums text-muted-foreground">
                      ثانیهٔ {formatTimestampFa(draft.timestampSec)} از شروع ویدیو
                    </span>
                  ) : null}
                  {video?.canSeek && draft.timestampSec !== undefined && draft.timestampSec >= 0 ? (
                    <button
                      type="button"
                      onClick={() => video.seek(draft.timestampSec ?? 0)}
                      className="cursor-pointer rounded-md font-bold text-[#0381fe] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0381fe]/40"
                    >
                      پخش ویدیو از این لحظه
                    </button>
                  ) : null}
                </div>
                {video ? (
                  <button
                    type="button"
                    onClick={() => changeTimestamp(formatTimestamp(Math.floor(video.currentTime)))}
                    disabled={!video.canSeek}
                    className="cursor-pointer rounded-md text-[11px] font-bold text-[#0381fe] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
                  >
                    استفاده از زمان فعلی ویدیو ({formatTimestampFa(Math.floor(video.currentTime))})
                  </button>
                ) : null}
              </div>
            )}
          </FormField>
        ) : (
          <FormField label="شیوه ارسال پاسخ">
            {({ id, ...aria }) => (
              <Select
                value={draft.submissionType}
                onValueChange={(v) => patch({ submissionType: v as SubmissionType })}
              >
                <SelectTrigger id={id} {...aria}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUBMISSION_TYPES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        )}
      </div>

      {draft.type === "MULTIPLE_CHOICE" ? (
        <FormField label="گزینه‌ها" error={errors.options ?? errors.correctAnswer}>
          {() => (
            <QuestionOptionEditor
              value={{ options: draft.options ?? [], correctId: draft.correctAnswer ?? null }}
              onChange={(next) =>
                patch({ options: next.options, correctAnswer: next.correctId })
              }
            />
          )}
        </FormField>
      ) : null}

      {draft.type === "TRUE_FALSE" ? (
        <FormField label="پاسخ صحیح" error={errors.correctAnswer}>
          {({ id, ...aria }) => (
            <RadioGroup
              value={draft.correctAnswer ?? "true"}
              onValueChange={(v) => patch({ correctAnswer: v })}
              aria-labelledby={id}
              {...aria}
              className="flex gap-6 pt-1"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="true" id={`${id}-true`} />
                <Label htmlFor={`${id}-true`} className="cursor-pointer text-xs font-bold">
                  صحیح
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="false" id={`${id}-false`} />
                <Label htmlFor={`${id}-false`} className="cursor-pointer text-xs font-bold">
                  غلط
                </Label>
              </div>
            </RadioGroup>
          )}
        </FormField>
      ) : null}

      {draft.type === "SHORT_ANSWER" ? (
        <FormField
          label="کلید پاسخ"
          hint="مقدار، عدد یا عبارت دقیقی که پاسخ صحیح شمرده می‌شود."
        >
          {({ id, ...aria }) => (
            <Input
              id={id}
              {...aria}
              dir="auto"
              value={draft.correctAnswer ?? ""}
              onChange={(e) => patch({ correctAnswer: e.target.value || null })}
              placeholder="مثال: ۴"
            />
          )}
        </FormField>
      ) : null}

      <FormField
        label={isVideo ? "توضیح پس از پاسخ" : "راهنمای تصحیح"}
        optional
        hint={
          isVideo
            ? "پس از پاسخ دانش‌آموز، همراه پاسخ صحیح نمایش داده می‌شود."
            : "نکته‌ای که مصحح یا دستیار هوش مصنوعی هنگام تصحیح بداند."
        }
      >
        {({ id, ...aria }) => (
          <Textarea
            id={id}
            {...aria}
            value={draft.rubric ?? ""}
            onChange={(e) => patch({ rubric: e.target.value })}
            placeholder={
              isVideo
                ? "چرا گزینهٔ صحیح درست است و نکتهٔ اصلی درس چه بود…"
                : "به ازای نوشتن فرمول ۱ نمره، جای‌گذاری ۱ نمره و جواب نهایی ۰٫۵ نمره…"
            }
            className="min-h-20 rounded-[18px]"
          />
        )}
      </FormField>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {isVideo ? (
          <NumberField
            label="امتیاز تجربه (XP)"
            hint="پاسخ صحیح این امتیاز به دانش‌آموز می‌دهد."
            value={draft.score}
            step={1}
            onChange={(score) => patch({ score })}
            error={errors.score}
          />
        ) : (
          <>
            <NumberField
              label="بارم در کارنامه"
              hint="نمره‌ای که این سوال به مجموع نمره می‌افزاید."
              value={draft.score}
              step={0.25}
              onChange={(score) => patch({ score })}
              error={errors.score}
            />
            <NumberField
              label="ضربه به غول"
              hint="پاسخ صحیح این مقدار از جان غول کم می‌کند."
              value={draft.damagePoints}
              step={1}
              onChange={(damagePoints) => patch({ damagePoints })}
              error={errors.damagePoints}
            />
          </>
        )}
      </div>

      <DialogFooter className="sticky bottom-0 bg-card pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          انصراف
        </Button>
        <Button type="submit">
          {initial.id
            ? isVideo
              ? "ذخیره آزمونک"
              : "ذخیره سوال"
            : isVideo
              ? "افزودن آزمونک"
              : "افزودن سوال به آزمون"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function NumberField({
  label,
  hint,
  value,
  step,
  onChange,
  error,
}: {
  label: string;
  hint?: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
  error?: string;
}) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {({ id, ...aria }) => (
        <Input
          id={id}
          {...aria}
          type="number"
          inputMode={step < 1 ? "decimal" : "numeric"}
          min={0}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = step < 1 ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
            onChange(Number.isNaN(parsed) ? 0 : parsed);
          }}
          className={cn("font-mono tabular-nums")}
        />
      )}
    </FormField>
  );
}
