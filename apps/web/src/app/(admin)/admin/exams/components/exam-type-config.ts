import type { ExamBuilderType } from "./exam-form.types";

/**
 * What each kind of assessment is, and which fields it actually uses.
 * The form shows only the fields a kind needs, so this is the single
 * source every section, meter and save flow derives its shape from.
 *
 * Labels for the four `Exam` kinds match `EXAM_TYPES` in
 * `lib/constants/bosses.ts`, so badges on the exams list read the same.
 */
export interface ExamTypeConfig {
  value: ExamBuilderType;
  /** The type select's label. */
  label: string;
  /** One line under the type select: what this kind becomes for students. */
  hint: string;
  hasTitle: boolean;
  hasDescription: boolean;
  hasDuration: boolean;
  hasDifficulty: boolean;
  /** «سطح دشواری تطبیقی» switch; a per-student challenge roll. */
  hasAdaptiveDiff: boolean;
  /** Boss roster and the duel meter. */
  hasBoss: boolean;
  /** Pass-mark input and its marker on the mark-sheet meter. */
  hasPassScore: boolean;
  /** Exam-level XP reward. In-video XP is per checkpoint instead. */
  hasExamXp: boolean;
  /** Question editor variant: exam questions or video checkpoints. */
  questionMode: "exam" | "video";
}

export const EXAM_TYPE_CONFIG: Record<ExamBuilderType, ExamTypeConfig> = {
  MINI_EXAM: {
    value: "MINI_EXAM",
    label: "کوییز کوتاه (Mini Exam)",
    hint: "چند سوال سریع برای سنجش همان درس؛ بدون سطح دشواری، حدنصاب و غول.",
    hasTitle: true,
    hasDescription: true,
    hasDuration: true,
    hasDifficulty: false,
    hasAdaptiveDiff: false,
    hasBoss: false,
    hasPassScore: false,
    hasExamXp: false,
    questionMode: "exam",
  },
  CHAPTER_EXAM: {
    value: "CHAPTER_EXAM",
    label: "آزمون فصل (Chapter Exam)",
    hint: "ارزیابی پایان فصل با سطح دشواری، بارم و حدنصاب قبولی.",
    hasTitle: true,
    hasDescription: true,
    hasDuration: true,
    hasDifficulty: true,
    hasAdaptiveDiff: false,
    hasBoss: false,
    hasPassScore: true,
    hasExamXp: true,
    questionMode: "exam",
  },
  BOSS_BATTLE: {
    value: "BOSS_BATTLE",
    label: "باس بتل غول‌آسا (Boss Battle)",
    hint: "نبرد با غول؛ گذراندن آزمون یعنی شکست دادن غول، نه رسیدن به حدنصاب.",
    hasTitle: true,
    hasDescription: true,
    hasDuration: true,
    hasDifficulty: true,
    hasAdaptiveDiff: true,
    hasBoss: true,
    hasPassScore: false,
    hasExamXp: true,
    questionMode: "exam",
  },
  FINAL_EXAM: {
    value: "FINAL_EXAM",
    label: "آزمون جامع نهایی (Final Exam)",
    hint: "جمع‌بندی کل دوره با سطح دشواری و حدنصاب رسمی قبولی.",
    hasTitle: true,
    hasDescription: true,
    hasDuration: true,
    hasDifficulty: true,
    hasAdaptiveDiff: false,
    hasBoss: false,
    hasPassScore: true,
    hasExamXp: true,
    questionMode: "exam",
  },
  IN_VIDEO: {
    value: "IN_VIDEO",
    label: "آزمونک ویدیویی (In-Video Quiz)",
    hint: "توقف‌های کوتاه در ویدیوی درس؛ هر سوال در ثانیهٔ مشخصی پخش را متوقف می‌کند.",
    hasTitle: false,
    hasDescription: false,
    hasDuration: false,
    hasDifficulty: false,
    hasAdaptiveDiff: false,
    hasBoss: false,
    hasPassScore: false,
    hasExamXp: false,
    questionMode: "video",
  },
};

/** Select order for the type field. */
export const EXAM_TYPE_LIST: ExamTypeConfig[] = [
  EXAM_TYPE_CONFIG.MINI_EXAM,
  EXAM_TYPE_CONFIG.CHAPTER_EXAM,
  EXAM_TYPE_CONFIG.FINAL_EXAM,
  EXAM_TYPE_CONFIG.BOSS_BATTLE,
  EXAM_TYPE_CONFIG.IN_VIDEO,
];
