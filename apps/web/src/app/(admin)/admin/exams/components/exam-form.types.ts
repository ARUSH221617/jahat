/**
 * Shared types for the exam builder.
 *
 * The wire shape mirrors the Zod schemas in `app/api/admin/exams/route.ts`
 * and `app/api/admin/exams/[id]/route.ts`. Changing a field here means
 * changing them too.
 */

export type QuestionType =
  | "TRUE_FALSE"
  | "MULTIPLE_CHOICE"
  | "SHORT_ANSWER"
  | "DESCRIPTIVE";

export type SubmissionType = "IN_APP_INPUT" | "PAPER_UPLOAD";

export type ExamType =
  | "MINI_EXAM"
  | "CHAPTER_EXAM"
  | "BOSS_BATTLE"
  | "FINAL_EXAM";

/**
 * Every kind of assessment this builder authors. `IN_VIDEO` is a
 * builder-only kind: in-video quizzes live on `InVideoQuiz` (lesson +
 * timestamp), not on the `Exam` table, so it is never sent to the exam
 * API — it selects a different payload builder and save flow instead.
 */
export type ExamBuilderType = ExamType | "IN_VIDEO";

export type ExamDifficulty = "EASY" | "MEDIUM" | "HARD";

/** A single multiple-choice option. `id` is what `correctAnswer` refers to. */
export interface QuestionOption {
  id: string;
  text: string;
}

/**
 /** A question as the builder holds it.
 *
 * `id` is absent until the exam is saved on the server; new questions are
 * keyed locally by `localId` so drag-and-drop never has to rely on position.
 */
export interface QuestionFormData {
  localId: string;
  id?: string;
  questionText: string;
  mediaUrl?: string | null;
  type: QuestionType;
  submissionType: SubmissionType;
  options?: QuestionOption[];
  correctAnswer?: string | null;
  rubric?: string | null;
  score: number;
  damagePoints: number;
  order: number;
  /** Video checkpoints only: the second the video pauses on. */
  timestampSec?: number;
}

/** A question as stored on the server (edit mode). */
export interface ExamQuestionInitial {
  id: string;
  questionText: string;
  mediaUrl?: string | null;
  type: QuestionType;
  submissionType: SubmissionType;
  /** A JSON column: `{ id, text }[]`, or plain strings in older exams. */
  options?: unknown;
  correctAnswer?: string | null;
  rubric?: string | null;
  score: number;
  damagePoints: number;
  order: number;
}

export interface LessonOption {
  id: string;
  title: string;
  /** Video length in minutes, for the timeline sanity warning. */
  durationMin?: number;
}

export interface CourseOption {
  id: string;
  title: string;
  /** Lessons of this course, for the in-video checkpoint picker. */
  lessons?: LessonOption[];
}

/** The exam as it arrives from the server (edit mode). */
export interface ExamInitialData {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  type: ExamType;
  difficulty: ExamDifficulty;
  isRandomDiff: boolean;
  bossType: PredefinedBossType | null;
  isRandomBoss: boolean;
  durationMin: number;
  passScore: number;
  xpReward: number;
  questions?: ExamQuestionInitial[];
}

export type PredefinedBossType =
  | "MATH_GOLEM"
  | "SHADOW_ALGEBRA"
  | "VECTOR_DRAGON"
  | "CHRONO_TITAN"
  | "LOGIC_BEAST";

/** Flat form values for the assessment itself (everything but the questions). */
export interface ExamFormValues {
  courseId: string;
  /** In-video checkpoints only: the lesson the checkpoints pause inside. */
  lessonId: string;
  title: string;
  description: string;
  type: ExamBuilderType;
  difficulty: ExamDifficulty;
  isRandomDiff: boolean;
  bossType: PredefinedBossType | null;
  isRandomBoss: boolean;
  durationMin: number;
  passScore: number;
  xpReward: number;
}

export interface ExamFormProps {
  initialData?: ExamInitialData;
  courses: CourseOption[];
  isEditing?: boolean;
}

/** A field path plus a human-readable message, keyed for lookup. */
export type FieldErrors = Record<string, string>;
