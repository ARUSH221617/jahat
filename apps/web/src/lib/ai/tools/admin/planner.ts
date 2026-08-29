import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tool } from "ai";
import { generateWeeklyEditorialPlan, generateCustomEditorialPlan, publishScheduledPost, stopScheduledPostAction } from "@/lib/planner";

const checkAdmin = async () => {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "admin" && role !== "ADMIN")) {
    throw new Error("Unauthorized: Admin access required");
  }
  return session;
};

export const readScheduledPosts = tool({
  description: "List scheduled editorial plan posts from the content calendar. Requires admin privileges.",
  inputSchema: z.object({
    status: z.enum(["PENDING", "GENERATING", "WAITING_APPROVAL", "PUBLISHED", "FAILED", "REJECTED"]).optional(),
    query: z.string().optional().describe("Search term in title or topic"),
    limit: z.number().default(15),
  }),
  execute: async ({ status, query, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (status) where.status = status;
    if (query) {
      where.OR = [
        { title: { contains: query, mode: "insensitive" } },
        { topic: { contains: query, mode: "insensitive" } },
        { primaryKeyword: { contains: query, mode: "insensitive" } },
      ];
    }
    const posts = await db.scheduledPost.findMany({
      where,
      take: limit,
      orderBy: { scheduledFor: "asc" },
    });
    return { success: true, count: posts.length, posts };
  },
});

export const createScheduledPlan = tool({
  description: "Generate a custom editorial plan with AI and schedule posts in the calendar. Requires admin privileges.",
  inputSchema: z.object({
    count: z.number().int().min(1).max(50).default(7),
    topicFocus: z.string().optional().describe("Specific topic focus or niche"),
    customPrompt: z.string().optional().describe("Custom instructions for the AI research planner"),
    targetAudience: z.string().optional(),
    tone: z.string().optional(),
  }),
  execute: async ({ count, topicFocus, customPrompt, targetAudience, tone }) => {
    await checkAdmin();
    try {
      const generatedCount = await generateCustomEditorialPlan({
        count,
        topicFocus,
        customPrompt,
        targetAudience,
        tone,
      });
      return { success: true, message: `${generatedCount} پست در تقویم محتوایی با موفقیت برنامه‌ریزی شدند.` };
    } catch (e: any) {
      return { error: `Failed to generate editorial plan: ${e.message}` };
    }
  },
});

export const triggerScheduledPost = tool({
  description: "Trigger the autonomous AI generation pipeline for a scheduled post. Requires admin privileges.",
  inputSchema: z.object({
    postId: z.string().describe("ID of the ScheduledPost to generate and publish/review"),
  }),
  execute: async ({ postId }) => {
    await checkAdmin();
    try {
      const result = await publishScheduledPost(postId);
      return {
        success: true,
        message: "فرایند تولید هوشمند با موفقیت آغاز شد.",
        runId: result.runId,
        status: result.status,
      };
    } catch (e: any) {
      return { error: `Failed to trigger scheduled post: ${e.message}` };
    }
  },
});

export const readGenerationRuns = tool({
  description: "Inspect active and historical autonomous AI blog generation runs and their step metrics/quality evaluation. Requires admin privileges.",
  inputSchema: z.object({
    status: z.enum(["QUEUED", "RUNNING", "WAITING_REVIEW", "SUCCEEDED", "FAILED", "CANCELLED"]).optional(),
    limit: z.number().default(10),
  }),
  execute: async ({ status, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (status) where.status = status;
    const runs = await db.generationRun.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        qualityEvaluations: { take: 1, orderBy: { createdAt: "desc" } },
        steps: { select: { key: true, name: true, status: true, progressPercent: true } },
      },
    });
    return { success: true, count: runs.length, runs };
  },
});

export const readPostActions = tool({
  description: "List editorial review requests (actions) submitted for approval or rejection. Requires admin privileges.",
  inputSchema: z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
    limit: z.number().default(15),
  }),
  execute: async ({ status, limit }) => {
    await checkAdmin();
    const where: any = {};
    if (status) where.status = status;
    const actions = await db.postAction.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, mobile: true } },
      },
    });
    return { success: true, count: actions.length, actions };
  },
});
