import type {
  ExamBuilderType,
  ExamFormValues,
  ExamInitialData,
  ExamQuestionInitial,
  QuestionFormData,
  QuestionOption,
  QuestionType,
  SubmissionType,
} from "./exam-form.types";

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

/** Persian digits with group separators, matching the rest of the admin. */
const faFormat = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 2,
});

/** Formats a number with Persian digits ("12" → "۱۲", "7.5" → "۷٫۵"). */
export function toFaNumber(value: number): string {
  return faFormat.format(value);
}

/* ------------------------------------------------------------------ */
/* Question defaults & identity                                        */
/* ------------------------------------------------------------------ */

const DEFAULT_OPTION_COUNT = 4;

let localIdCounter = 0;

/**
 * Identity for a question that does not exist on the server yet.
 * Sequential and never reused within a session, so React keys and
 * drag handles stay stable when questions are reordered or removed.
 */
export function createLocalId(): string {
  localIdCounter += 1;
  return `local-${localIdCounter}`;
}

/**
 * An id for a new option that is guaranteed not to collide with any
 * existing one. Option ids are what `correctAnswer` points at, so two
 * options sharing an id would make the correct answer ambiguous.
 */
export function createOptionId(existing: readonly QuestionOption[]): string {
  const used = new Set(existing.map((o) => o.id));
  let next = existing.length + 1;
  while (used.has(String(next))) next += 1;
  return String(next);
}

export function createDefaultOptions(
  count = DEFAULT_OPTION_COUNT,
): QuestionOption[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    text: "",
  }));
}

export function createBlankQuestion(order = 0): QuestionFormData {
  return {
    localId: createLocalId(),
    questionText: "",
    mediaUrl: null,
    type: "MULTIPLE_CHOICE",
    submissionType: "IN_APP_INPUT",
    options: createDefaultOptions(),
    correctAnswer: "1",
    rubric: "",
    score: 1,
    damagePoints: 20,
    order,
    timestampSec: 0,
  };
}

/**
 * Server question → builder question. Copies only the fields the exam
 * owns, so database bookkeeping columns never reach the request body.
 */
export function toQuestionFormData(q: ExamQuestionInitial): QuestionFormData {
  return {
    localId: createLocalId(),
    id: q.id,
    questionText: q.questionText,
    mediaUrl: q.mediaUrl ?? null,
    type: q.type,
    submissionType: q.submissionType,
    options: normaliseOptions(q.options),
    correctAnswer: q.correctAnswer ?? null,
    rubric: q.rubric ?? null,
    score: q.score,
    damagePoints: q.damagePoints,
    order: q.order,
    timestampSec: 0,
  };
}

/**
 * Options as the builder needs them: always an array of `{ id, text }`.
 * Older exams may store plain strings; give each a stable id.
 */
export function normaliseOptions(options?: unknown): QuestionOption[] {
  if (!Array.isArray(options)) return [];
  return options.map((opt, i) => {
    if (isPlainObject(opt) && "id" in opt && "text" in opt) {
      return { id: String(opt.id), text: String(opt.text ?? "") };
    }
    return { id: String(i + 1), text: String(opt ?? "") };
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Strips local-only keys before sending to the API. */
export function stripLocalFields(q: QuestionFormData) {
  const { localId: _localId, timestampSec: _timestampSec, ...wire } = q;
  return wire;
}

/* ------------------------------------------------------------------ */
/* Exam defaults                                                       */
/* ------------------------------------------------------------------ */

export const DEFAULT_EXAM_VALUES: ExamFormValues = {
  courseId: "",
  lessonId: "",
  title: "",
  description: "",
  type: "CHAPTER_EXAM",
  difficulty: "MEDIUM",
  isRandomDiff: false,
  bossType: null,
  isRandomBoss: false,
  durationMin: 30,
  passScore: 50,
  xpReward: 100,
};

/**
 * Values for a new exam. The course is left empty on purpose: with
 * dozens of courses, pre-selecting the first one made it easy to attach
 * an exam to the wrong course without noticing.
 */
export function toExamFormValues(initialData?: ExamInitialData): ExamFormValues {
  if (!initialData) return { ...DEFAULT_EXAM_VALUES };
  return {
    courseId: initialData.courseId,
    lessonId: "",
    title: initialData.title ?? "",
    description: initialData.description ?? "",
    type: initialData.type,
    difficulty: initialData.difficulty,
    isRandomDiff: initialData.isRandomDiff,
    bossType: initialData.bossType,
    isRandomBoss: initialData.isRandomBoss,
    durationMin: initialData.durationMin,
    passScore: initialData.passScore,
    xpReward: initialData.xpReward,
  };
}

export function toInitialQuestions(
  initialData?: ExamInitialData,
): QuestionFormData[] {
  if (!initialData?.questions || !Array.isArray(initialData.questions)) {
    return [];
  }
  return initialData.questions
    .map((q) => toQuestionFormData(q))
    .sort((a, b) => a.order - b.order)
    .map((q, i) => ({ ...q, order: i }));
}

/* ------------------------------------------------------------------ */
/* Derived values                                                      */
/* ------------------------------------------------------------------ */

export interface ExamTotals {
  questionCount: number;
  /** Σ question scores — the highest mark a student can earn. */
  maxScore: number;
  /** Σ damage points — what the app uses as the boss's vitality. */
  totalDamage: number;
}

export function computeTotals(questions: readonly QuestionFormData[]): ExamTotals {
  const maxScore = questions.reduce((sum, q) => sum + (q.score || 0), 0);
  const totalDamage = questions.reduce((sum, q) => sum + (q.damagePoints || 0), 0);
  return {
    questionCount: questions.length,
    maxScore: round2(maxScore),
    totalDamage,
  };
}

/** Where the pass mark sits relative to the achievable total, 0..1+. */
export function passScoreRatio(
  passScore: number,
  maxScore: number,
): number {
  if (maxScore <= 0) return 0;
  return passScore / maxScore;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* Video checkpoint totals & timestamps                                */
/* ------------------------------------------------------------------ */

export interface VideoTotals {
  checkpointCount: number;
  /** Σ checkpoint XP — what one full watch of the video can earn. */
  totalXp: number;
  /** Earliest and latest checkpoint, in seconds from the video start. */
  firstTimestampSec: number | null;
  lastTimestampSec: number | null;
}

export function computeVideoTotals(questions: readonly QuestionFormData[]): VideoTotals {
  const timestamps = questions.map((q) => q.timestampSec ?? 0);
  return {
    checkpointCount: questions.length,
    totalXp: questions.reduce((sum, q) => sum + (q.score || 0), 0),
    firstTimestampSec: timestamps.length > 0 ? Math.min(...timestamps) : null,
    lastTimestampSec: timestamps.length > 0 ? Math.max(...timestamps) : null,
  };
}

/** Formats seconds as latin `m:ss` (or `h:mm:ss` past an hour) for inputs. */
export function formatTimestamp(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/**
 * Parses what the author typed into seconds: `m:ss`, `h:mm:ss` or plain
 * seconds. Persian and Arabic digits are accepted. `null` when unclear.
 */
export function parseTimestamp(raw: string): number | null {
  const latin = raw
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim();
  if (!latin) return null;

  const parts = latin.split(":").map((p) => p.trim());
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => n > 59) && nums.length > 1) return null;

  if (nums.length === 1) return nums[0];
  if (nums.length === 2) return nums[0] * 60 + nums[1];
  if (nums.length === 3) return nums[0] * 3600 + nums[1] * 60 + nums[2];
  return null;
}

/** `765` → «۱۲:۴۵», for display next to inputs and on badges. */
export function formatTimestampFa(totalSec: number): string {
  return formatTimestamp(totalSec).replace(/\d/g, (d) =>
    toFaNumber(Number(d)),
  );
}

/**
 * Checkpoints in the order the video meets them. The form keeps the
 * order they were written in; only this view follows the timeline.
 */
export function sortCheckpointsByTime(
  questions: readonly QuestionFormData[],
): QuestionFormData[] {
  return [...questions].sort(
    (a, b) => (a.timestampSec ?? 0) - (b.timestampSec ?? 0),
  );
}

/* ------------------------------------------------------------------ */
/* Question type transitions                                           */
/* ------------------------------------------------------------------ */

/**
 * Values to patch when the author switches a question's type, so the
 * answer always matches the new type (e.g. a true/false question must
 * not keep a multiple-choice option id as its answer).
 */
export function answerForType(
  type: QuestionType,
  current: string | null | undefined,
  options?: QuestionOption[],
): string | null {
  switch (type) {
    case "TRUE_FALSE":
      return current === "true" || current === "false" ? current : "true";
    case "MULTIPLE_CHOICE": {
      const marked = current !== undefined && current !== null && options?.some((o) => o.id === current);
      return marked && current ? current : (options?.[0]?.id ?? "1");
    }
    default:
      return null;
  }
}

export const SUBMISSION_TYPES: { value: SubmissionType; label: string }[] = [
  { value: "IN_APP_INPUT", label: "پاسخ در اپلیکیشن" },
  { value: "PAPER_UPLOAD", label: "ارسال عکس دست‌نویس" },
];

/**
 * Patches the question bank when the assessment's kind changes. In-video
 * checkpoints answer by tapping an option in the player, so written
 * types and paper upload cannot survive the switch.
 */
export function reconcileQuestionsForType(
  type: ExamBuilderType,
  questions: readonly QuestionFormData[],
): QuestionFormData[] {
  if (type !== "IN_VIDEO") return [...questions];
  return questions.map((q) => {
    if (q.type === "MULTIPLE_CHOICE" || q.type === "TRUE_FALSE") {
      return q.submissionType === "IN_APP_INPUT"
        ? q
        : { ...q, submissionType: "IN_APP_INPUT" as const };
    }
    return {
      ...q,
      type: "MULTIPLE_CHOICE" as const,
      submissionType: "IN_APP_INPUT" as const,
      options: q.options,
      correctAnswer: answerForType("MULTIPLE_CHOICE", q.correctAnswer, q.options),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Wire payload                                                        */
/* ------------------------------------------------------------------ */

/** Request body for POST /api/admin/exams and PUT /api/admin/exams/:id. */
export function buildExamPayload(values: ExamFormValues, questions: QuestionFormData[]) {
  return {
    courseId: values.courseId,
    title: values.title,
    description: values.description || null,
    type: values.type,
    difficulty: values.difficulty,
    isRandomDiff: values.isRandomDiff,
    bossType: values.isRandomBoss ? null : values.bossType,
    isRandomBoss: values.isRandomBoss,
    durationMin: values.durationMin,
    passScore: values.passScore,
    xpReward: values.xpReward,
    questions: questions.map((q, index) => ({
      ...stripLocalFields(q),
      order: index,
    })),
  };
}

/** One checkpoint body for POST /api/admin/lessons/:id/interactive (`create-quiz`). */
export interface InVideoQuizPayload {
  timestampSec: number;
  question: string;
  type: "MULTIPLE_CHOICE" | "TRUE_FALSE";
  options: { id: string; text: string; isCorrect: boolean }[];
  explanation: string | null;
  xpReward: number;
}

/**
 * Option ids the existing quiz manager and the Flutter player already
 * use for true/false checkpoints, kept byte-compatible with them.
 */
const TRUE_FALSE_OPTIONS = {
  true: { id: "opt_true", text: "درست (صحیح)" },
  false: { id: "opt_false", text: "نادرست (غلط)" },
} as const;

/**
 * Request bodies for creating one in-video checkpoint per question.
 * `score` carries the checkpoint's XP in this mode, and `rubric` its
 * post-answer explanation — the player shows it after answering.
 */
export function buildInVideoQuizPayloads(
  questions: readonly QuestionFormData[],
): InVideoQuizPayload[] {
  return questions.map((q) => {
    if (q.type === "TRUE_FALSE") {
      const correct = q.correctAnswer === "false" ? "false" : "true";
      return {
        timestampSec: q.timestampSec ?? 0,
        question: q.questionText.trim(),
        type: "TRUE_FALSE",
        options: [
          { ...TRUE_FALSE_OPTIONS.true, isCorrect: correct === "true" },
          { ...TRUE_FALSE_OPTIONS.false, isCorrect: correct === "false" },
        ],
        explanation: q.rubric?.trim() || null,
        xpReward: Math.round(q.score) || 10,
      };
    }

    return {
      timestampSec: q.timestampSec ?? 0,
      question: q.questionText.trim(),
      type: "MULTIPLE_CHOICE",
      options: (q.options ?? [])
        .filter((o) => o.text.trim().length > 0)
        .map((o) => ({
          id: o.id,
          text: o.text.trim(),
          isCorrect: o.id === q.correctAnswer,
        })),
      explanation: q.rubric?.trim() || null,
      xpReward: Math.round(q.score) || 10,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Server error responses                                              */
/* ------------------------------------------------------------------ */

const FIELD_LABELS: Record<string, string> = {
  courseId: "دوره",
  title: "عنوان",
  description: "توضیحات",
  type: "نوع آزمون",
  difficulty: "سطح دشواری",
  isRandomDiff: "دشواری تطبیقی",
  bossType: "غول",
  isRandomBoss: "غول تصادفی",
  durationMin: "مدت آزمون",
  passScore: "حدنصاب قبولی",
  xpReward: "امتیاز تجربه",
  lessonId: "درس ویدیویی",
  timestampSec: "زمان نمایش",
  questions: "سوالات",
  questionText: "متن سوال",
  mediaUrl: "آدرس تصویر",
  submissionType: "شیوه ارسال پاسخ",
  correctAnswer: "پاسخ صحیح",
  rubric: "راهنمای تصحیح",
  score: "بارم",
  damagePoints: "ضربه",
  order: "ترتیب",
};

/**
 * Flattens the Zod `details` object the API returns on 400 into readable
 * lines. The API already localises each message; we only name the field.
 */
export function formatZodDetails(details: unknown): string[] {
  if (!details || typeof details !== "object") return [];
  const lines: string[] = [];

  for (const [key, node] of Object.entries(details)) {
    if (!node || typeof node !== "object") continue;
    const label = FIELD_LABELS[key] ?? key;

    // Top-level field: { _errors: [...] }
    const own = (node as { _errors?: unknown[] })._errors;
    if (Array.isArray(own) && own.length > 0) {
      lines.push(`${label}: ${String(own[0])}`);
      continue;
    }

    // Nested field: questions → { "0": { questionText: { _errors } } }
    for (const [index, item] of Object.entries(node)) {
      if (!item || typeof item !== "object") continue;
      for (const [field, inner] of Object.entries(item)) {
        const errs =
          inner && typeof inner === "object"
            ? (inner as { _errors?: unknown[] })._errors
            : undefined;
        if (Array.isArray(errs) && errs.length > 0) {
          const n = Number(index) + 1;
          const fieldLabel = FIELD_LABELS[field] ?? field;
          lines.push(
            `سوال ${toFaNumber(n)}، ${fieldLabel}: ${String(errs[0])}`,
          );
        }
      }
    }
  }
  return lines;
}

/**
 * Reads an error response safely. A proxy or gateway may answer with
 * plain text or HTML, which would make `response.json()` throw and show
 * the author a JSON parse error instead of the real problem.
 */
export async function readApiError(
  response: Response,
): Promise<{ message: string; details: string[] }> {
  const fallback = `سرور با خطای ${toFaNumber(response.status)} پاسخ داد`;
  const text = await response.text().catch(() => "");
  if (!text) return { message: fallback, details: [] };

  try {
    const data = JSON.parse(text) as {
      error?: string;
      message?: string;
      details?: unknown;
    };
    return {
      message: data.error || fallback,
      details: formatZodDetails(data.details),
    };
  } catch {
    return { message: fallback, details: [] };
  }
}
