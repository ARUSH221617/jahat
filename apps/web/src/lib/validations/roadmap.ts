import { z } from "zod";

const MAX_AMBIENT_TINT_OPACITY = 0.14;

export const biomeSourceTypeSchema = z.enum([
  "ai_image",
  "svg_agent",
  "upload",
  "preset",
]);

export const biomeAssetVariantSchema = z
  .object({
    source: biomeSourceTypeSchema.optional(),
    presetKey: z.string().optional().nullable(),
    svgUrl: z.string().url().optional().nullable(),
    rasterUrl: z.string().url().optional().nullable(),
    darkSvgUrl: z.string().url().optional().nullable(),
    darkRasterUrl: z.string().url().optional().nullable(),
    tintColor: z.string().min(1).max(32).optional().nullable(),
    tintOpacity: z
      .number()
      .min(0, "شفافیت رنگ نمی‌تواند کمتر از ۰ باشد")
      .max(
        MAX_AMBIENT_TINT_OPACITY,
        "حداکثر شفافیت مجاز رنگ محیطی ۰.۱۴ است"
      )
      .optional()
      .nullable(),
    prompt: z.string().optional().nullable(),
    validationScore: z.number().min(0).max(100).optional().nullable(),
    validationReport: z.record(z.string(), z.any()).optional().nullable(),
    version: z.number().int().min(1).optional().nullable(),
    updatedAt: z.string().optional().nullable(),
  })
  .passthrough();

export const roadmapBackgroundConfigSchema = z
  .object({
    source: biomeSourceTypeSchema.optional(),
    default: biomeAssetVariantSchema.optional().nullable(),
    chapters: z.record(z.string(), biomeAssetVariantSchema).optional(),
  })
  .passthrough();

export const roadmapCanvasConfigSchema = z
  .object({
    zoom: z.number().optional(),
    panX: z.number().optional(),
    panY: z.number().optional(),
    background: roadmapBackgroundConfigSchema.optional().nullable(),
  })
  .passthrough();

export const RoadmapNodeTypeEnum = z.enum([
  "VIDEO_LESSON",
  "READING_LESSON",
  "MINI_EXAM",
  "BOSS_BATTLE",
  "FINAL_EXAM",
  "CONSULTATION",
  "TASK",
]);

export const NodeUnlockTypeEnum = z.enum([
  "PREVIOUS_COMPLETED",
  "MIN_SCORE",
  "STARS_COUNT",
  "MANUAL_BY_ADMIN",
]);

export const roadmapNodeSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, "عنوان گره الزامی است"),
  description: z.string().optional().nullable(),
  type: RoadmapNodeTypeEnum.default("VIDEO_LESSON"),
  order: z.number().int().default(0),
  positionX: z.number().default(0),
  positionY: z.number().default(0),
  xpReward: z.number().int().min(0).default(50),
  gemsReward: z.number().int().min(0).default(5),
  isRequired: z.boolean().default(true),
  unlockType: NodeUnlockTypeEnum.default("PREVIOUS_COMPLETED"),
  unlockScore: z.number().min(0).max(100).optional().nullable(),
  requiredNodeId: z.string().optional().nullable(),
  chapterId: z.string().optional().nullable(),
  lessonId: z.string().optional().nullable(),
  examId: z.string().optional().nullable(),
  config: z.record(z.string(), z.any()).optional().nullable(),
});

export const roadmapSaveSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional().nullable(),
  canvasConfig: roadmapCanvasConfigSchema.optional().nullable(),
  nodes: z.array(roadmapNodeSchema),
});

export const roadmapAutoGenerateSchema = z.object({
  includeExams: z.boolean().default(true),
  defaultXpPerLesson: z.number().int().default(50),
  defaultXpPerExam: z.number().int().default(100),
  defaultGems: z.number().int().default(5),
});

export const roadmapNodeUpdateSchema = roadmapNodeSchema.partial().extend({
  id: z.string().optional(),
});

export const roadmapPublishSchema = z.object({
  isPublished: z.boolean(),
});
