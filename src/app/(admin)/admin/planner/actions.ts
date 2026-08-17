"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  generateWeeklyEditorialPlan,
  publishScheduledPost,
  publishTodaysScheduledPost,
  rebuildScheduledPost,
} from "@/lib/planner";
import { revalidatePath } from "next/cache";
import { z } from "zod";

interface PlannerActionResult {
  success: boolean;
  message: string;
}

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
      message: `پست امروز با موفقیت منتشر شد. امتیاز سئو: ${result.seoScore}`,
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
      message: `پست با موفقیت منتشر شد. امتیاز سئو: ${result.seoScore}`,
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
        status: { notIn: ["GENERATING", "WAITING_APPROVAL"] },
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
      message: "پست برنامه‌ریزی‌شده با موفقیت حذف شد.",
    };
  } catch (error) {
    console.error("Delete scheduled post action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}
