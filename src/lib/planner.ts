import { runBlogTask } from "@/lib/ai/task-router";
import { runSeoAuditLoop } from "@/lib/agents/seo-agent";
import { publishToCms } from "@/lib/cms/publisher";
import { db } from "@/lib/db";
import { parseEditorialPlan } from "@/lib/planner-parser";

export async function generateWeeklyEditorialPlan(): Promise<number> {
  const prompt = `Act as an expert content strategist. Generate a 7-day editorial calendar with 1 blog post per day for the coming week.
For each post provide:
- title
- topic (a brief description of what it covers)
- primaryKeyword (the main SEO keyword)

Output strictly as a JSON array of objects with these keys: title, topic, primaryKeyword.`;

  const result = await runBlogTask("agentic_planner", prompt);
  if (!result) throw new Error("مدل تحقیق، برنامه خالی برگرداند.");

  const plan = parseEditorialPlan(result).slice(0, 7);
  const today = new Date();

  await db.$transaction(
    plan.map((item, index) => {
      const scheduledFor = new Date(today);
      scheduledFor.setDate(today.getDate() + index + 1);
      scheduledFor.setHours(9, 0, 0, 0);

      return db.scheduledPost.create({
        data: {
          ...item,
          scheduledFor,
          status: "PENDING",
        },
      });
    })
  );

  return plan.length;
}

export async function rebuildScheduledPost(
  postId: string,
  userPrompt = ""
) {
  const post = await db.scheduledPost.findUnique({ where: { id: postId } });
  if (!post) throw new Error("پست برنامه‌ریزی‌شده پیدا نشد.");
  if (post.status === "PUBLISHED") {
    throw new Error("پست منتشرشده قابل بازتولید نیست.");
  }
  if (post.status === "GENERATING") {
    throw new Error("عملیات دیگری روی این پست در حال اجرا است.");
  }

  const claim = await db.scheduledPost.updateMany({
    where: { id: postId, status: { in: ["PENDING", "FAILED", "WAITING_APPROVAL"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) {
    throw new Error("این پست برای بازتولید در دسترس نیست.");
  }

  try {
    const additionalInstructions = userPrompt.trim()
      ? `\nAdditional instructions from the admin:\n<admin_instructions>\n${userPrompt.trim()}\n</admin_instructions>\n`
      : "";
    const prompt = `Rebuild and improve this editorial plan item for an educational blog.

Current title: ${post.title}
Current topic: ${post.topic}
Current primary keyword: ${post.primaryKeyword}
${additionalInstructions}

Return exactly one JSON object with these keys: title, topic, primaryKeyword.`;
    const result = await runBlogTask("agentic_planner", prompt);
    if (!result) throw new Error("مدل تحقیق نتیجه‌ای برنگرداند.");

    const [rebuilt] = parseEditorialPlan(result);
    return db.scheduledPost.update({
      where: { id: postId },
      data: {
        ...rebuilt,
        status: "PENDING",
      },
    });
  } catch (error) {
    await db.scheduledPost.update({
      where: { id: postId },
      data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function publishScheduledPost(postId: string) {
  const post = await db.scheduledPost.findUnique({ where: { id: postId } });
  if (!post) throw new Error("پست برنامه‌ریزی‌شده پیدا نشد.");
  if (post.status === "PUBLISHED") {
    throw new Error("این پست قبلاً منتشر شده است.");
  }
  if (post.status === "GENERATING") {
    throw new Error("این پست هم‌اکنون در حال تولید است.");
  }

  const claim = await db.scheduledPost.updateMany({
    where: { id: postId, status: { in: ["PENDING", "FAILED", "WAITING_APPROVAL"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) {
    throw new Error("این پست برای انتشار در دسترس نیست.");
  }

  try {
    const outline = await runBlogTask(
      "lightweight_outline",
      `Create outline for topic: ${post.topic}`
    );
    if (!outline) throw new Error("تولید ساختار مقاله ناموفق بود.");

    const draftContent = await runBlogTask(
      "content_expansion",
      `Write long-form blog post based on outline: ${outline}`
    );
    if (!draftContent) throw new Error("تولید محتوای مقاله ناموفق بود.");

    const seoResult = await runSeoAuditLoop(
      draftContent,
      post.primaryKeyword
    );
    const imageUrl = await runBlogTask(
      "image_gen",
      `Professional blog hero graphic for: ${post.topic}`
    );
    const finalContent = seoResult.jsonLd
      ? `<script type="application/ld+json">\n${seoResult.jsonLd}\n</script>\n\n${seoResult.refinedContent}`
      : seoResult.refinedContent;

    // Creates a pending PostAction for admin review
    await publishToCms({
      title: post.title,
      content: finalContent,
      imageUrl: imageUrl || "",
      jsonLd: seoResult.jsonLd || "",
      scheduledPostId: postId,
    });

    // Update status to WAITING_APPROVAL
    await db.scheduledPost.update({
      where: { id: postId },
      data: { status: "WAITING_APPROVAL" },
    });

    return { postId, status: "WAITING_APPROVAL", seoScore: seoResult.finalScore };
  } catch (error) {
    await db.scheduledPost
      .update({
        where: { id: postId },
        data: { status: "FAILED" },
      })
      .catch((statusError) => {
        console.error("Failed to mark scheduled post as failed:", statusError);
      });

    throw error;
  }
}

export async function publishTodaysScheduledPost() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const post = await db.scheduledPost.findFirst({
    where: {
      status: { in: ["PENDING", "FAILED"] },
      scheduledFor: { gte: today, lt: tomorrow },
    },
    orderBy: { scheduledFor: "asc" },
  });

  if (!post) return null;
  return publishScheduledPost(post.id);
}
