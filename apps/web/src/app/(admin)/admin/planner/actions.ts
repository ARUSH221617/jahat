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
import { cancelRun, createGenerationRun } from "@/lib/ai/blog/orchestrator/run-manager";
import { runBlogTask } from "@/lib/ai/task-router";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasPermission } from "@/lib/permissions";

interface PlannerActionResult {
  success: boolean;
  message: string;
  runId?: string;
  postId?: string;
}

const humanTouchPlanSchema = z.object({
  topic: z.string().trim().min(2, "موضوع مقاله الزامی است.").max(1000),
  title: z.string().trim().min(2, "عنوان مقاله الزامی است.").max(300),
  primaryKeyword: z.string().trim().min(2, "کلیدواژه اصلی الزامی است.").max(200),
  secondaryKeywords: z.array(z.string().trim().min(1)).optional(),
  outline: z.string().trim().max(20000).optional(),
  customPrompt: z.string().trim().max(5000).optional(),
  targetAudience: z.string().trim().max(500).optional(),
  tone: z.string().trim().max(200).optional(),
  enableSearch: z.boolean().default(true),
  scheduledFor: z.string().optional(),
  humanTouch: z.boolean().default(true),
  startImmediately: z.boolean().default(true),
});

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
  const canAccess = await hasPermission(session?.user?.role?.toUpperCase() || "", "planner.access");
  if (!session?.user || !canAccess) {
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

export async function createHumanTouchPostAction(
  rawInput: z.input<typeof humanTouchPlanSchema>
): Promise<PlannerActionResult> {
  try {
    await requireAdmin();
    const data = humanTouchPlanSchema.parse(rawInput);

    let scheduledDate = new Date();
    if (data.scheduledFor) {
      const parsed = new Date(data.scheduledFor);
      if (!isNaN(parsed.getTime())) {
        scheduledDate = parsed;
      }
    }

    const post = await db.scheduledPost.create({
      data: {
        topic: data.topic,
        title: data.title,
        primaryKeyword: data.primaryKeyword,
        status: data.startImmediately ? "GENERATING" : "PENDING",
        scheduledFor: scheduledDate,
        customPrompt: data.customPrompt || null,
        enableSearch: data.enableSearch,
      },
    });

    let runId: string | undefined;

    if (data.startImmediately) {
      const run = await createGenerationRun({
        type: "MANUAL",
        triggerSource: "human_touch_planner",
        scheduledPostId: post.id,
        topic: post.topic,
        title: post.title,
        metadata: {
          humanTouch: data.humanTouch,
          customOutline: data.outline || undefined,
          secondaryKeywords: data.secondaryKeywords,
          targetAudience: data.targetAudience,
          tone: data.tone,
          enableSearch: data.enableSearch,
        },
      });

      runId = run.id;

      // Asynchronously initiate generation pipeline
      publishScheduledPost(post.id, {
        runId: run.id,
        humanTouch: data.humanTouch,
      }).catch((err) => {
        console.error(`[HumanTouchPostAction] Execution failed for post ${post.id}:`, err);
      });
    }

    revalidatePath("/admin/planner");

    return {
      success: true,
      message: data.startImmediately
        ? `جریان هوشمند برای مقاله «${data.title}» آغاز شد. در حال بارگذاری میزکار...`
        : `مقاله «${data.title}» با موفقیت در تقویم محتوایی ذخیره شد.`,
      postId: post.id,
      runId,
    };
  } catch (error) {
    console.error("Create human touch post action failed:", error);
    return { success: false, message: errorMessage(error) };
  }
}

export async function generateTitleSuggestionsAction(input: {
  topic: string;
  primaryKeyword?: string;
}): Promise<{ success: boolean; titles?: string[]; message?: string }> {
  try {
    await requireAdmin();
    if (!input.topic?.trim()) {
      return { success: false, message: "موضوع مقاله الزامی است." };
    }

    const prompt = `Act as an expert Persian educational blog copywriter and SEO specialist.
Generate 4 highly engaging, high-CTR, click-worthy, and SEO-optimized titles in Persian for the following topic:
Topic: "${input.topic}"
${input.primaryKeyword ? `Primary Keyword: "${input.primaryKeyword}"` : ""}

Requirements:
- Natural, inspiring, educational Persian titles
- Highly optimized for Google search clicks
- Return strictly a JSON array of 4 strings (titles). No markdown wrapping, no extra keys.`;

    const raw = await runBlogTask("agentic_planner", prompt);
    if (!raw) throw new Error("مدل عنوانی پیشنهاد نداد.");

    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("قالب پاسخ نامعتبر است.");

    const titles = JSON.parse(jsonMatch[0]);
    return { success: true, titles: Array.isArray(titles) ? titles : [] };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در تولید عنوان" };
  }
}

export async function generateOutlineDraftAction(input: {
  topic: string;
  title?: string;
  primaryKeyword?: string;
}): Promise<{ success: boolean; outline?: string; message?: string }> {
  try {
    await requireAdmin();
    if (!input.topic?.trim()) {
      return { success: false, message: "موضوع مقاله الزامی است." };
    }

    const prompt = `Act as an expert curriculum designer and educational outline architect.
Draft a comprehensive, pedagogical, and SEO-optimized outline in Persian for this article:
Topic: "${input.topic}"
${input.title ? `Title: "${input.title}"` : ""}
${input.primaryKeyword ? `Primary Keyword: "${input.primaryKeyword}"` : ""}

Structure requirements:
- Use Markdown ## for H2 main sections and ### for H3 subsections
- Cover: Introduction, Core Concepts, Step-by-step practical tutorial/code, Best practices, Common pitfalls, Summary & FAQ
- Return ONLY the clean Persian markdown outline without conversational filler.`;

    const raw = await runBlogTask("lightweight_outline", prompt);
    if (!raw) throw new Error("مدل سرفصلی پیشنهاد نداد.");

    const clean = raw.replace(/^```[a-z]*\n?|\n?```$/gi, "").trim();
    return { success: true, outline: clean };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در تولید سرفصل" };
  }
}

export async function generateTopicSuggestionsAction(input?: {
  seed?: string;
}): Promise<{ success: boolean; topics?: string[]; message?: string }> {
  try {
    await requireAdmin();
    const prompt = `Act as an educational content strategist for "جهت" educational platform.
Generate 5 attractive, highly searched, and engaging educational topics in Persian.
${input?.seed?.trim() ? `Inspiration / Seed: "${input.seed.trim()}"` : "Focus on high-demand topics such as study skills, educational mathematics, learning psychology, exam preparation, or academic success."}

Requirements:
- Natural, compelling Persian topics
- Highly relevant for students, parents, or lifelong learners
- Return strictly a JSON array of 5 strings (topics). No markdown formatting, no conversational text.`;

    const raw = await runBlogTask("agentic_planner", prompt);
    if (!raw) throw new Error("پاسخی از مدل دریافت نشد.");
    const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    const match = clean.match(/\[[\s\S]*\]/);
    if (!match) throw new Error("قالب پاسخ نامعتبر است.");
    const topics = JSON.parse(match[0]);
    return { success: true, topics: Array.isArray(topics) ? topics : [] };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در پیشنهاد موضوعات" };
  }
}

export async function generateKeywordsSuggestionsAction(input: {
  topic: string;
  title?: string;
}): Promise<{
  success: boolean;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  message?: string;
}> {
  try {
    await requireAdmin();
    if (!input.topic?.trim()) {
      return { success: false, message: "موضوع مقاله الزامی است." };
    }

    const prompt = `Act as an expert Persian SEO keyword researcher.
Extract and suggest:
1. One strong, high-search-intent Persian Primary Keyword.
2. 4 to 6 related LSI / Secondary Keywords in Persian.
Article Topic: "${input.topic}"
${input.title ? `Article Title: "${input.title}"` : ""}

Return strictly a JSON object with this exact schema:
{
  "primaryKeyword": "کلیدواژه اصلی",
  "secondaryKeywords": ["کلیدواژه فرعی ۱", "کلیدواژه فرعی ۲", "کلیدواژه فرعی ۳", "کلیدواژه فرعی ۴"]
}
No markdown, no explanation.`;

    const raw = await runBlogTask("agentic_planner", prompt);
    if (!raw) throw new Error("پاسخی از مدل دریافت نشد.");
    const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    const match = clean.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("قالب پاسخ نامعتبر است.");
    const data = JSON.parse(match[0]);
    return {
      success: true,
      primaryKeyword: data.primaryKeyword || "",
      secondaryKeywords: Array.isArray(data.secondaryKeywords) ? data.secondaryKeywords : [],
    };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در استخراج کلمات کلیدی" };
  }
}

export async function generateDirectivesSuggestionsAction(input: {
  topic: string;
  title?: string;
  targetAudience?: string;
  tone?: string;
}): Promise<{ success: boolean; directives?: string; message?: string }> {
  try {
    await requireAdmin();
    if (!input.topic?.trim()) {
      return { success: false, message: "موضوع مقاله الزامی است." };
    }

    const prompt = `Act as a senior editorial director for an educational platform.
Write 3-5 concise, high-impact copywriting & SEO directives in Persian for writing this article:
Topic: "${input.topic}"
${input.title ? `Title: "${input.title}"` : ""}
${input.targetAudience ? `Target Audience: "${input.targetAudience}"` : ""}
${input.tone ? `Tone: "${input.tone}"` : ""}

Requirements:
- Emphasize practical examples, structured pedagogical flow, actionable takeaways, and SEO CTR optimization.
- Return ONLY the Persian directives text (bullet points or numbered list), without markdown code blocks or greeting.`;

    const raw = await runBlogTask("agentic_planner", prompt);
    if (!raw) throw new Error("پاسخی از مدل دریافت نشد.");
    const clean = raw.replace(/^```[a-z]*\n?|\n?```$/gi, "").trim();
    return { success: true, directives: clean };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در تنظیم دستورات" };
  }
}

export async function generateAudienceAndToneAction(input: {
  topic: string;
  title?: string;
}): Promise<{ success: boolean; targetAudience?: string; tone?: string; message?: string }> {
  try {
    await requireAdmin();
    if (!input.topic?.trim()) {
      return { success: false, message: "موضوع مقاله الزامی است." };
    }

    const prompt = `Act as an educational persona and tone specialist.
For this article:
Topic: "${input.topic}"
${input.title ? `Title: "${input.title}"` : ""}

Determine:
1. The most precise target audience in Persian (e.g. "دانش‌آموزان پایه هفتم و والدین", "داوطلبان کنکور", "برنامه‌نویسان")
2. The ideal tone of voice in Persian (e.g. "آموزشی و مفهومی به زبان ساده", "انگیزشی و گام‌به‌گام", "تخصصی و کاربردی")

Return strictly a JSON object:
{
  "targetAudience": "مخاطب هدف",
  "tone": "لحن نگارش"
}`;

    const raw = await runBlogTask("agentic_planner", prompt);
    if (!raw) throw new Error("پاسخی از مدل دریافت نشد.");
    const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    const match = clean.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("قالب پاسخ نامعتبر است.");
    const data = JSON.parse(match[0]);
    return {
      success: true,
      targetAudience: data.targetAudience || "",
      tone: data.tone || "",
    };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در تشخیص مخاطب و لحن" };
  }
}

export async function generateFullPlanAction(input?: {
  seed?: string;
}): Promise<{
  success: boolean;
  data?: {
    topic: string;
    title: string;
    primaryKeyword: string;
    secondaryKeywords: string[];
    outline: string;
    customPrompt: string;
    targetAudience: string;
    tone: string;
  };
  message?: string;
}> {
  try {
    await requireAdmin();
    const prompt = `Act as the lead content architect for "جهت" educational platform.
Generate a complete, cohesive, end-to-end blog plan in Persian.
${input?.seed?.trim() ? `User Hint / Seed: "${input.seed.trim()}"` : "Select a high-value educational topic (e.g., study techniques, conceptual math learning, exam preparation, or student productivity)."}

Return strictly a JSON object with this exact structure:
{
  "topic": "موضوع دقیق و شفاف مقاله",
  "title": "عنوان جذاب، سئومحور و پرکلیک",
  "primaryKeyword": "کلمه کلیدی اصلی",
  "secondaryKeywords": ["کلیدواژه فرعی ۱", "کلیدواژه فرعی ۲", "کلیدواژه فرعی ۳", "کلیدواژه فرعی ۴"],
  "outline": "## ۱. مقدمه\\n### چرایی اهمیت موضوع\\n## ۲. مفاهیم پایه\\n## ۳. راهنمای عملی و گام‌به‌گام\\n## ۴. اشتباهات رایج و نکات طلایی\\n## ۵. جمع‌بندی و سوالات متداول",
  "customPrompt": "دستورات ویژه به مدل جهت نگارش با مثال‌های ملموس و ساختار آموزشی استاندارد",
  "targetAudience": "مخاطب دقیق این مقاله",
  "tone": "لحن بهینه نگارش"
}
Output strictly the JSON object. No conversational preamble.`;

    const raw = await runBlogTask("agentic_planner", prompt);
    if (!raw) throw new Error("پاسخی از مدل دریافت نشد.");
    const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    const match = clean.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("قالب پاسخ نامعتبر است.");
    const parsed = JSON.parse(match[0]);
    return {
      success: true,
      data: {
        topic: parsed.topic || "",
        title: parsed.title || "",
        primaryKeyword: parsed.primaryKeyword || "",
        secondaryKeywords: Array.isArray(parsed.secondaryKeywords) ? parsed.secondaryKeywords : [],
        outline: parsed.outline || "",
        customPrompt: parsed.customPrompt || "",
        targetAudience: parsed.targetAudience || "",
        tone: parsed.tone || "",
      },
    };
  } catch (error: any) {
    return { success: false, message: error?.message || "خطا در تولید کامل جریان با هوش مصنوعی" };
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
