import type {
  ExamFormValues,
  FieldErrors,
  QuestionFormData,
} from "./exam-form.types";
import { EXAM_TYPE_CONFIG } from "./exam-type-config";
import { computeTotals, computeVideoTotals, toFaNumber } from "./exam-form.utils";

/**
 * Validation for the assessment builder.
 *
 * Two severities, on purpose:
 *  - `errors`   block saving. Limited to what makes a request invalid or a
 *               question unanswerable, so nothing an author can save today
 *               becomes forbidden.
 *  - `warnings` do not block. They describe states that save fine but will
 *               misbehave for students, and are shown on the balance rail.
 *
 * Which rules apply follows the selected kind (`values.type`): an
 * in-video set of checkpoints needs no title or pass mark, only a
 * lesson; a boss battle passes by defeating the boss, not by a mark.
 */
export interface ExamValidation {
  /** Keyed by field path, e.g. `title`, `questions.3.questionText`. */
  errors: FieldErrors;
  warnings: string[];
}

/** Facts the validator cannot see in the form values alone. */
export interface ExamValidationContext {
  /** Selected lesson's video length, for the beyond-the-end warning. */
  lessonDurationSec?: number;
}

export function questionFieldPath(index: number, field: string): string {
  return `questions.${index}.${field}`;
}

/** Validates one question in isolation. Keys are bare field names. */
export function validateQuestion(q: QuestionFormData): FieldErrors {
  const errors: FieldErrors = {};

  if (!q.questionText.trim()) {
    errors.questionText = "متن سوال را بنویسید";
  }

  if (q.type === "MULTIPLE_CHOICE") {
    const options = q.options ?? [];
    const filled = options.filter((o) => o.text.trim().length > 0);
    if (filled.length < 2) {
      errors.options = "دست‌کم دو گزینه با متن لازم است";
    }
    const marked = options.find((o) => o.id === q.correctAnswer);
    if (!marked) {
      errors.correctAnswer = "گزینه صحیح را انتخاب کنید";
    } else if (!marked.text.trim()) {
      errors.correctAnswer = "گزینه صحیح نمی‌تواند خالی باشد";
    }
  }

  if (q.type === "TRUE_FALSE" && q.correctAnswer !== "true" && q.correctAnswer !== "false") {
    errors.correctAnswer = "پاسخ صحیح را انتخاب کنید";
  }

  if (q.score < 0) errors.score = "بارم نمی‌تواند منفی باشد";
  if (q.damagePoints < 0) errors.damagePoints = "ضربه نمی‌تواند منفی باشد";

  return errors;
}

/** Validates one video checkpoint: a question plus when it pauses the video. */
export function validateCheckpoint(q: QuestionFormData): FieldErrors {
  const errors = validateQuestion(q);
  const timestampSec = q.timestampSec ?? 0;
  if (!Number.isInteger(timestampSec) || timestampSec < 0) {
    errors.timestampSec = "زمان نمایش را مانند 12:45 وارد کنید";
  }
  return errors;
}

/** Validates the whole assessment. See {@link ExamValidation} for severities. */
export function validateExam(
  values: ExamFormValues,
  questions: readonly QuestionFormData[],
  context: ExamValidationContext = {},
): ExamValidation {
  const errors: FieldErrors = {};
  const warnings: string[] = [];
  const config = EXAM_TYPE_CONFIG[values.type];
  const isVideo = config.questionMode === "video";

  if (!values.courseId) {
    errors.courseId = isVideo
      ? "دوره‌ای که درس ویدیویی در آن است را انتخاب کنید"
      : "دوره آموزشی مرتبط را انتخاب کنید";
  }

  if (isVideo && !values.lessonId) {
    errors.lessonId = "درس ویدیویی را انتخاب کنید";
  }

  if (config.hasTitle) {
    if (!values.title.trim()) {
      errors.title = "عنوان آزمون را وارد کنید";
    } else if (values.title.trim().length < 2) {
      errors.title = "عنوان آزمون دست‌کم دو نویسه است";
    }
  }

  if (values.durationMin < 1) {
    errors.durationMin = "مدت آزمون دست‌کم یک دقیقه است";
  }
  if (values.passScore < 0) errors.passScore = "حدنصاب قبولی نمی‌تواند منفی باشد";
  if (values.xpReward < 0) errors.xpReward = "امتیاز تجربه نمی‌تواند منفی باشد";

  questions.forEach((q, index) => {
    const qErrors = isVideo ? validateCheckpoint(q) : validateQuestion(q);
    for (const [field, message] of Object.entries(qErrors)) {
      errors[questionFieldPath(index, field)] = message;
    }
  });

  if (isVideo) {
    const video = computeVideoTotals(questions);
    if (questions.length === 0) {
      warnings.push("بدون آزمونک، ویدیو بدون توقف پخش می‌شود. دست‌کم یک آزمونک اضافه کنید.");
    }
    // A checkpoint past the video's end would pause a video that has
    // already finished.
    const lessonLength = context.lessonDurationSec;
    if (lessonLength && video.lastTimestampSec !== null && video.lastTimestampSec > lessonLength) {
      const m = Math.round(lessonLength / 60);
      warnings.push(
        `آزمونکی بعد از پایان ویدیو (حدود ${toFaNumber(m)} دقیقه) زمان‌بندی شده است؛ زمان نمایشش را اصلاح کنید.`,
      );
    }
  } else {
    const totals = computeTotals(questions);
    if (questions.length === 0) {
      warnings.push("آزمون بدون سوال قابل برگزاری نیست. دست‌کم یک سوال اضافه کنید.");
    }

    // The pass mark is compared with the raw total score, so a mark above
    // what the questions can ever add up to is unreachable.
    if (config.hasPassScore && totals.maxScore > 0 && values.passScore > totals.maxScore) {
      warnings.push(
        `حدنصاب قبولی (${toFaNumber(values.passScore)}) از مجموع بارم سوالات (${toFaNumber(totals.maxScore)}) بیشتر است؛ با این تنظیم هیچ‌کس قبول نمی‌شود.`,
      );
    }
  }

  return { errors, warnings };
}
