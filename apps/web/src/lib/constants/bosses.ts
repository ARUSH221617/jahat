export type PredefinedBossType =
  | "MATH_GOLEM"
  | "SHADOW_ALGEBRA"
  | "VECTOR_DRAGON"
  | "CHRONO_TITAN"
  | "LOGIC_BEAST";

export interface BossPreset {
  type: PredefinedBossType;
  title: string;
  titleEn: string;
  description: string;
  thumbnailUrl: string;
  animationKey: string;
  defaultHp: number;
  badgeColor: string;
  iconName: string;
}

export const BOSS_PRESETS: Record<PredefinedBossType, BossPreset> = {
  MATH_GOLEM: {
    type: "MATH_GOLEM",
    title: "غول سنگی محاسبات (Math Golem)",
    titleEn: "Math Golem",
    description: "موجودی باستانی از سنگ‌های هندسی که دفاع بالایی در برابر خطاهای محاسباتی دارد.",
    thumbnailUrl: "/images/bosses/math-golem.png",
    animationKey: "math_golem_idle",
    defaultHp: 500,
    badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    iconName: "ShieldAlert",
  },
  SHADOW_ALGEBRA: {
    type: "SHADOW_ALGEBRA",
    title: "سایه معادلات مجهول (Shadow Algebra)",
    titleEn: "Shadow Algebra",
    description: "شبحی از توابع و متغیرهای مجهول که ذهن را در جبر پیشرفته به چالش می‌کشد.",
    thumbnailUrl: "/images/bosses/shadow-algebra.png",
    animationKey: "shadow_algebra_idle",
    defaultHp: 650,
    badgeColor: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    iconName: "Flame",
  },
  VECTOR_DRAGON: {
    type: "VECTOR_DRAGON",
    title: "اژدهای برداری (Vector Dragon)",
    titleEn: "Vector Dragon",
    description: "اژدهای چندبعدی حاکم بر فضا و هندسه تحلیلی که ضربات تند ماتریسی وارد می‌کند.",
    thumbnailUrl: "/images/bosses/vector-dragon.png",
    animationKey: "vector_dragon_idle",
    defaultHp: 800,
    badgeColor: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    iconName: "Zap",
  },
  CHRONO_TITAN: {
    type: "CHRONO_TITAN",
    title: "تایتان زمان و تصاعد (Chrono Titan)",
    titleEn: "Chrono Titan",
    description: "غول زمان که سرعت عمل و تسلط بر دنباله‌ها و حد را در ثانیه‌های پایانی می‌سنجد.",
    thumbnailUrl: "/images/bosses/chrono-titan.png",
    animationKey: "chrono_titan_idle",
    defaultHp: 950,
    badgeColor: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
    iconName: "Hourglass",
  },
  LOGIC_BEAST: {
    type: "LOGIC_BEAST",
    title: "هیولای منطق و ترکیبیات (Logic Beast)",
    titleEn: "Logic Beast",
    description: "موجودی غیرقابل پیش‌بینی که نیاز به استدلال قوی، منطق ریاضی و گزاره‌های دقیق دارد.",
    thumbnailUrl: "/images/bosses/logic-beast.png",
    animationKey: "logic_beast_idle",
    defaultHp: 1200,
    badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    iconName: "BrainCircuit",
  },
};

export const BOSS_LIST: BossPreset[] = Object.values(BOSS_PRESETS);

export const EXAM_TYPES = [
  { value: "MINI_EXAM", label: "کوییز کوتاه (Mini Exam)", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  { value: "CHAPTER_EXAM", label: "آزمون فصل (Chapter Exam)", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  { value: "BOSS_BATTLE", label: "باس بتل غول‌آسا (Boss Battle)", color: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
  { value: "FINAL_EXAM", label: "آزمون جامع نهایی (Final Exam)", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400" },
] as const;

export const EXAM_DIFFICULTIES = [
  { value: "EASY", label: "ساده (Easy)", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  { value: "MEDIUM", label: "متوسط (Medium)", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  { value: "HARD", label: "سخت / چالش (Hard)", color: "bg-red-500/10 text-red-600 dark:text-red-400" },
] as const;

export const QUESTION_TYPES = [
  { value: "MULTIPLE_CHOICE", label: "چهار گزینه‌ای (تستی)" },
  { value: "TRUE_FALSE", label: "صحیح / غلط" },
  { value: "SHORT_ANSWER", label: "پاسخ کوتاه" },
  { value: "DESCRIPTIVE", label: "تشریحی / حل مسئله" },
] as const;
