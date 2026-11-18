import { z } from "zod";

export const ACHIEVEMENT_CONDITION_TYPES = [
  {
    value: "MANUAL",
    label: "دستی (اعطای مدیر)",
    description: "این نشان به‌صورت خودکار آزاد نمی‌شود و فقط مدیر می‌تواند آن را اعطا کند.",
    unit: "",
  },
  {
    value: "LESSONS_COMPLETED",
    label: "تعداد دروس تکمیل‌شده",
    description: "وقتی تعداد دروس کامل‌شده کاربر به آستانه برسد.",
    unit: "درس",
  },
  {
    value: "EXAMS_COMPLETED",
    label: "تعداد آزمون‌های شرکت‌شده",
    description: "وقتی تعداد آزمون‌های ثبت‌شده کاربر به آستانه برسد.",
    unit: "آزمون",
  },
  {
    value: "BOSSES_DEFEATED",
    label: "تعداد غول‌های شکست‌خورده",
    description: "وقتی تعداد باس‌بتل‌های پیروز کاربر به آستانه برسد.",
    unit: "غول",
  },
  {
    value: "STREAK_DAYS",
    label: "روزهای استمرار (Streak)",
    description: "وقتی استمرار مطالعه روزانه کاربر به آستانه برسد.",
    unit: "روز",
  },
  {
    value: "STUDY_MINUTES",
    label: "دقایق مطالعه",
    description: "وقتی مجموع زمان تماشا و مطالعه کاربر به آستانه برسد.",
    unit: "دقیقه",
  },
  {
    value: "PERFECT_SCORE",
    label: "تعداد نمره‌های کامل",
    description: "وقتی تعداد آزمون‌های با نمره ۱۰۰ کاربر به آستانه برسد.",
    unit: "آزمون",
  },
  {
    value: "LEADERBOARD_RANK",
    label: "رتبه در جدول امتیازات",
    description: "وقتی رتبه کاربر در جدول امتیازات به آستانه یا بهتر از آن برسد.",
    unit: "رتبه",
  },
] as const;

export type AchievementConditionTypeValue =
  (typeof ACHIEVEMENT_CONDITION_TYPES)[number]["value"];

export const ACHIEVEMENT_CONDITION_VALUES = ACHIEVEMENT_CONDITION_TYPES.map(
  (item) => item.value
) as [AchievementConditionTypeValue, ...AchievementConditionTypeValue[]];

/**
 * Curated icon identifiers. Values are Flutter Material icon names so the
 * mobile client can map them directly, while the admin panel renders a
 * matching Lucide icon for previews.
 */
export const ACHIEVEMENT_ICON_OPTIONS = [
  { value: "quiz_rounded", label: "آزمون و کوییز" },
  { value: "local_fire_department_rounded", label: "شعله استمرار" },
  { value: "shield_rounded", label: "سپر و نبرد" },
  { value: "bolt_rounded", label: "سرعت و انرژی" },
  { value: "auto_stories_rounded", label: "کتاب و مطالعه" },
  { value: "emoji_events_rounded", label: "جام و مقام" },
  { value: "star_rounded", label: "ستاره" },
  { value: "military_tech_rounded", label: "مدال افتخار" },
  { value: "workspace_premium_rounded", label: "نشان ویژه" },
  { value: "psychology_rounded", label: "هوش و تفکر" },
  { value: "rocket_launch_rounded", label: "پرتاب و پیشرفت" },
  { value: "diamond_rounded", label: "الماس" },
  { value: "school_rounded", label: "مدرسه و تحصیل" },
  { value: "timer_rounded", label: "زمان" },
  { value: "favorite_rounded", label: "علاقه و تلاش" },
] as const;

export const ACHIEVEMENT_COLOR_PRESETS = [
  "#3B82F6",
  "#F97316",
  "#8B5CF6",
  "#EAB308",
  "#10B981",
  "#FFB703",
  "#EC4899",
  "#6366F1",
  "#06B6D4",
  "#EF4444",
] as const;

export const achievementSchema = z.object({
  code: z
    .string()
    .min(2, "کد باید حداقل ۲ کاراکتر باشد")
    .max(64, "کد نباید بیشتر از ۶۴ کاراکتر باشد")
    .transform((value) => value.trim().toUpperCase())
    .refine(
      (value) => /^[A-Z0-9_]+$/.test(value),
      "کد فقط می‌تواند شامل حروف انگلیسی، عدد و زیرخط باشد"
    ),
  title: z.string().min(2, "عنوان الزامی است").max(120),
  description: z.string().min(2, "توضیحات الزامی است").max(600),
  icon: z.string().min(1, "انتخاب آیکون الزامی است").max(2000),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/, "رنگ باید در قالب هگز شش‌رقمی مانند #3B82F6 باشد"),
  xpReward: z.coerce.number().int().min(0).max(100000).default(50),
  gemsReward: z.coerce.number().int().min(0).max(100000).default(5),
  conditionType: z.enum(ACHIEVEMENT_CONDITION_VALUES).default("MANUAL"),
  conditionValue: z.coerce.number().int().min(0).max(100000).default(1),
  isActive: z.boolean().default(true),
  order: z.coerce.number().int().min(0).max(10000).default(0),
});

export const achievementUpdateSchema = achievementSchema.partial();

export type AchievementInput = z.input<typeof achievementSchema>;

export interface AchievementConditionDescriptor {
  value: string;
  label: string;
  description: string;
  unit: string;
}

export function getAchievementCondition(
  value: string
): AchievementConditionDescriptor {
  return (
    ACHIEVEMENT_CONDITION_TYPES.find((item) => item.value === value) ?? {
      value,
      label: value,
      description: "",
      unit: "",
    }
  );
}

export function formatAchievementCondition(
  conditionType: string,
  conditionValue: number
): string {
  const condition = getAchievementCondition(conditionType);
  if (conditionType === "MANUAL") return condition.label;
  return `${condition.label}: ${conditionValue.toLocaleString("fa-IR")} ${
    condition.unit
  }`.trim();
}

export function normalizeAchievementColor(value: string): string {
  const trimmed = (value || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  const withoutHash = trimmed.replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(withoutHash)) {
    return `#${withoutHash.toUpperCase()}`;
  }
  return "#3B82F6";
}
