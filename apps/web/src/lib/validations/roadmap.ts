import { z } from "zod";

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
  canvasConfig: z.record(z.string(), z.any()).optional().nullable(),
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
