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

export const createContentFlowLoop = tool({
  description: "Design a closed loop of interconnected blog articles (Content Flow) with titles, topics, SEO keywords, and cyclic continuity. Requires admin privileges.",
  inputSchema: z.object({
    topicFocus: z.string().describe("Core topic or learning roadmap focus for the content loop"),
    count: z.number().int().min(2).max(10).default(3).describe("Number of articles in the loop"),
    targetAudience: z.string().optional().describe("Intended target audience"),
    tone: z.string().optional().describe("Writing tone"),
    seedKeywords: z.array(z.string()).optional().describe("Keywords to weave into the loop"),
  }),
  execute: async ({ topicFocus, count, targetAudience, tone, seedKeywords }) => {
    await checkAdmin();
    const timestamp = Date.now();
    const nodes: any[] = [];

    for (let i = 0; i < count; i++) {
      const order = i + 1;
      const id = `node_${timestamp}_${order}`;
      nodes.push({
        id,
        title: `${topicFocus} - بخش ${order}`,
        topic: `سرفصل و اهداف یادگیری مرحله ${order} از مبحث ${topicFocus}`,
        primaryKeyword: `${topicFocus} قسمت ${order}`,
        secondaryKeywords: seedKeywords || [`آموزش ${topicFocus}`],
        order,
        x: 900 - (i % 3) * 380,
        y: 100 + Math.floor(i / 3) * 320,
        status: "draft",
        outline: `## ۱. مفاهیم اولیه مرحله ${order}\n## ۲. نکات عملی و کاربردی\n## ۳. ارجاع به گام بعد`,
      });
    }

    // Connect into a closed circular loop
    nodes.forEach((n, idx) => {
      n.nextNodeId = nodes[(idx + 1) % count].id;
      n.prevNodeId = nodes[(idx - 1 + count) % count].id;
      n.relatedNodeIds = nodes.filter((x: any) => x.id !== n.id).slice(0, 2).map((x: any) => x.id);
    });

    return {
      success: true,
      message: `چرخه بسته محتوایی با ${count} مقاله متصل به هم با موفقیت طراحی شد.`,
      topicFocus,
      count: nodes.length,
      nodes,
    };
  },
});

export const insertContentFlowToAutoBlog = tool({
  description: "Schedule and insert an approved content flow loop into the automated AI blog generation calendar. Requires admin privileges.",
  inputSchema: z.object({
    topicFocus: z.string().describe("Overall topic name"),
    posts: z.array(
      z.object({
        title: z.string(),
        topic: z.string(),
        primaryKeyword: z.string(),
        order: z.number().int(),
      })
    ).min(2).describe("List of posts in the loop"),
    intervalDays: z.number().int().min(1).max(14).default(2).describe("Days between each publication"),
    enableSearch: z.boolean().default(true),
  }),
  execute: async ({ topicFocus, posts, intervalDays, enableSearch }) => {
    await checkAdmin();
    const baseDate = new Date();
    baseDate.setDate(baseDate.getDate() + 1);

    const created = await db.$transaction(
      posts.map((post, idx) => {
        const scheduledFor = new Date(baseDate);
        scheduledFor.setDate(scheduledFor.getDate() + idx * intervalDays);

        const prevPost = posts[(idx - 1 + posts.length) % posts.length];
        const nextPost = posts[(idx + 1) % posts.length];

        const prompt = [
          `**[موقعیت در چرخه محتوایی (Closed Loop Flow)]:** این مقاله بخش ${post.order} از یک چرخه آموزشی پیوسته با موضوع «${topicFocus}» است.`,
          `- **مقاله پیش‌نیاز:** «${prevPost.title}»`,
          `- **مقاله پسین (تکمیل چرخه):** «${nextPost.title}» (در انتهای مقاله با قلاب ذهنی قوی به این بخش ارجاع دهید)`,
        ].join("\n");

        return db.scheduledPost.create({
          data: {
            title: post.title,
            topic: post.topic,
            primaryKeyword: post.primaryKeyword,
            status: "PENDING",
            scheduledFor,
            customPrompt: prompt,
            enableSearch,
          },
        });
      })
    );

    return {
      success: true,
      message: `${created.length} مقاله چرخه محتوا در صف تقویم تولید خودکار با موفقیت زمان‌بندی شدند.`,
      scheduledCount: created.length,
      firstScheduledDate: created[0]?.scheduledFor,
    };
  },
});
