"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  generateWeeklyEditorialPlan,
  generateCustomEditorialPlan,
  CustomPlanOptions,
  publishScheduledPost,
  publishTodaysScheduledPost,
  rebuildScheduledPost,
} from "@/lib/planner";
import { cancelRun } from "@/lib/ai/blog/orchestrator/run-manager";
import { revalidatePath } from "next/cache";
import { z } from "zod";

interface PlannerActionResult {
  success: boolean;
  message: string;
  runId?: string;
}

const customPlanSchema = z.object({
  count: z.number().int().min(1).max(200).optional(),
  startDate: z.string().optional(),
  scheduleTime: z.string().optional(),
  scheduleDays: z.array(z.number().int().min(0).max(6)).optional(),
  intervalDays: z.number().int().min(1).max(14).optional(),
  dayQuotas: z.record(z.string(), z.number().int().min(0).max(100)).optional(),
  weeksCount: z.number().int().min(1).max(12).default(1),
  timeSpreadMinutes: z.number().int().min(5).max(360).default(30),
  topicFocus: z.string().trim().max(1000).optional(),
  customPrompt: z.string().trim().max(4000).optional(),
  enableSearch: z.boolean().default(true),
  targetAudience: z.string().trim().max(500).optional(),
  tone: z.string().trim().max(200).optional(),
  seedKeywords: z.array(z.string().trim().min(1)).optional(),
});

const editPostSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "عنوان الزامی است."),
  topic: z.string().trim().min(1, "موضوع الزامی است."),
  primaryKeyword: z.string().trim().min(1, "کلیدواژه اصلی الزامی است."),
  scheduledFor: z.string().datetime(),
});

const rebuildPostSchema = z.object({
  postId: z.string().min(1),
  prompt: z
    .string()
    .trim()
    .max(4000, "پرامپت بازتولید نمی‌تواند بیشتر از ۴۰۰۰ کاراکتر باشد.")
    .optional()
    .default(""),
});

const deletePostSchema = z.object({
  postId: z.string().min(1),
});

const batchDeletePostsSchema = z.object({
  postIds: z.array(z.string().min(1)).min(1),
});

async function requireAdmin() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user || (role !== "admin" && role !== "ADMIN")) {
    throw new Error("Unauthorized: Admin access required");
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues.map((issue) => issue.message).join(" ");
  }

  return error instanceof Error
    ? error.message
    : "خطای پیش‌بینی‌نشده‌ای رخ داد.";
}

export async function customPlanAction(rawInput: z.input<typeof customPlanSchema>): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const validated = customPlanSchema.parse(rawInput);
    const count = await generateCustomEditorialPlan(validated);
    revalidatePath("/admin/planner");
    return {
      success: true,
      message: `${count} پست بر اساس تنظیمات و پرامپت سفارشی شما با موفقیت تحقیق و در تقویم برنامه‌ریزی شد.`,
    };
  } catch (error) {
    console.error("Custom planner action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function researchWeeklyPlanAction(): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const count = await generateWeeklyEditorialPlan();
    revalidatePath("/admin/planner");
    return {
      success: true,
      message: `${count} پست با موفقیت تحقیق و برنامه‌ریزی شد.`,
    };
  } catch (error) {
    console.error("Weekly planner action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function publishTodayAction(): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const result = await publishTodaysScheduledPost();
    revalidatePath("/admin/planner");

    if (!result) {
      return {
        success: false,
        message: "هیچ پست در انتظاری برای امروز برنامه‌ریزی نشده است.",
      };
    }

    return {
      success: true,
      message: `فرایند تولید و انتشار پست امروز با موفقیت آغاز شد. امتیاز سئو: ${result.seoScore ?? "در حال ارزیابی"}`,
      runId: result.runId,
    };
  } catch (error) {
    console.error("Publish today action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function editScheduledPostAction(
  input: z.infer<typeof editPostSchema>
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const data = editPostSchema.parse(input);

    const updated = await db.scheduledPost.updateMany({
      where: { id: data.id, status: { not: "GENERATING" } },
      data: {
        title: data.title,
        topic: data.topic,
        primaryKeyword: data.primaryKeyword,
        scheduledFor: new Date(data.scheduledFor),
      },
    });
    if (updated.count === 0) {
      throw new Error("این پست در حال پردازش است یا پیدا نشد.");
    }

    revalidatePath("/admin/planner");
    return {
      success: true,
      message: "پست برنامه‌ریزی‌شده با موفقیت ویرایش شد.",
    };
  } catch (error) {
    console.error("Edit scheduled post action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function rebuildScheduledPostAction(
  postId: string,
  prompt?: string
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const data = rebuildPostSchema.parse({ postId, prompt });
    await rebuildScheduledPost(data.postId, data.prompt);
    revalidatePath("/admin/planner");
    return { success: true, message: "برنامه پست با موفقیت بازتولید شد." };
  } catch (error) {
    console.error("Rebuild scheduled post action failed:", error);
    revalidatePath("/admin/planner");
    return { success: false, message: errorMessage(error) };
  }
}

export async function publishScheduledPostAction(
  postId: string
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const result = await publishScheduledPost(postId);
    revalidatePath("/admin/planner");
    return {
      success: true,
      message: `فرایند تولید و انتشار پست با موفقیت آغاز شد. امتیاز سئو: ${result.seoScore ?? "در حال ارزیابی"}`,
      runId: result.runId,
    };
  } catch (error) {
    console.error("Publish scheduled post action failed:", error);
    revalidatePath("/admin/planner");
    return { success: false, message: errorMessage(error) };
  }
}

export async function deleteScheduledPostAction(
  postId: string
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const data = deletePostSchema.parse({ postId });

    const deleted = await db.scheduledPost.deleteMany({
      where: {
        id: data.postId,
        status: { not: "GENERATING" },
      },
    });

    if (deleted.count === 0) {
      throw new Error(
        "امکان حذف این پست وجود ندارد؛ پست در حال تولید است یا یافت نشد."
      );
    }

    revalidatePath("/admin/planner");
    return {
      success: true,
      message: "پست با موفقیت حذف شد.",
    };
  } catch (error) {
    console.error("Delete scheduled post action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function batchDeleteScheduledPostsAction(
  postIds: string[]
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const data = batchDeletePostsSchema.parse({ postIds });

    const deleted = await db.scheduledPost.deleteMany({
      where: {
        id: { in: data.postIds },
        status: { not: "GENERATING" },
      },
    });

    if (deleted.count === 0) {
      throw new Error(
        "هیچ پستی حذف نشد؛ ممکن است پست‌ها در حال تولید یا ناموجود باشند."
      );
    }

    revalidatePath("/admin/planner");
    return {
      success: true,
      message: `${deleted.count} پست با موفقیت حذف شد.`,
    };
  } catch (error) {
    console.error("Batch delete scheduled posts action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function deleteAllPendingScheduledPostsAction(): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const deleted = await db.scheduledPost.deleteMany({
      where: {
        status: { notIn: ["GENERATING", "PUBLISHED"] },
      },
    });

    if (deleted.count === 0) {
      return {
        success: false,
        message: "هیچ پست در صف انتشاری برای حذف یافت نشد.",
      };
    }

    revalidatePath("/admin/planner");
    return {
      success: true,
      message: `تمامی ${deleted.count} پست در صف انتشار با موفقیت حذف شدند.`,
    };
  } catch (error) {
    console.error("Delete all pending scheduled posts action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function stopScheduledPostAction(
  postId: string
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const data = deletePostSchema.parse({ postId });

    const post = await db.scheduledPost.findUnique({
      where: { id: data.postId },
    });

    if (!post) {
      return { success: false, message: "پست برنامه‌ریزی‌شده پیدا نشد." };
    }

    // Cancel any active generation runs tied to this scheduled post
    const activeRuns = await db.generationRun.findMany({
      where: {
        scheduledPostId: data.postId,
        status: { in: ["QUEUED", "RUNNING"] },
      },
    });

    await Promise.all(
      activeRuns.map((run) =>
        cancelRun(run.id, "فرایند تولید توسط مدیر متوقف شد.").catch(() => {})
      )
    );

    // Reset post status back to PENDING so it can be re-run, edited, or deleted
    await db.scheduledPost.update({
      where: { id: data.postId },
      data: { status: "PENDING" },
    });

    revalidatePath("/admin/planner");
    return {
      success: true,
      message: "فرایند تولید متوقف شد و وضعیت پست به «در صف انتشار» بازگشت.",
    };
  } catch (error) {
    console.error("Stop scheduled post action failed:", error);
    revalidatePath("/admin/planner");
    return { success: false, message: errorMessage(error) };
  }
}

export async function stopAllGeneratingScheduledPostsAction(): Promise<PlannerActionResult> {
  try {
    await requireAdmin();

    const generatingPosts = await db.scheduledPost.findMany({
      where: { status: "GENERATING" },
    });

    if (generatingPosts.length === 0) {
      return {
        success: false,
        message: "هیچ فرایند در حال پردازشی برای توقف یافت نشد.",
      };
    }

    const postIds = generatingPosts.map((p) => p.id);

    // Cancel all active generation runs for these posts
    const activeRuns = await db.generationRun.findMany({
      where: {
        scheduledPostId: { in: postIds },
        status: { in: ["QUEUED", "RUNNING"] },
      },
    });

    await Promise.all(
      activeRuns.map((run) =>
        cancelRun(run.id, "فرایند تولید توسط مدیر به صورت گروهی متوقف شد.").catch(() => {})
      )
    );

    // Reset all generating posts back to PENDING
    const updated = await db.scheduledPost.updateMany({
      where: { id: { in: postIds } },
      data: { status: "PENDING" },
    });

    revalidatePath("/admin/planner");
    return {
      success: true,
      message: `${updated.count} فرایند در حال تولید متوقف و به صف انتشار بازگردانده شدند.`,
    };
  } catch (error) {
    console.error("Stop all generating scheduled posts action failed:", error);
    revalidatePath("/admin/planner");
    return { success: false, message: errorMessage(error) };
  }
}
