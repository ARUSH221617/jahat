import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";

export interface TitleGuardStepResult {
  decision: "ALLOW" | "STOP_FOR_APPROVAL" | "AUTOFOUND_UNIQUE";
  isUnique: boolean;
  similarityScore: number;
  conflictingTitle?: string;
  conflictingPostId?: string;
  suggestedAlternativeTitle?: string;
  reason: string;
}

/**
 * Normalizes title string for exact and fuzzy matching in Persian/English
 */
export function normalizeTitle(title: string): string {
  if (!title) return "";
  return title
    .trim()
    .toLowerCase()
    .replace(/[‌\s]+/g, " ")
    .replace(/[؟?.,!،؛:«»"']/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (d) => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)])
    .trim();
}

/**
 * Word overlap check (Jaccard similarity on tokens)
 */
function hasHighOverlap(a: string, b: string): boolean {
  if (!a || !b) return false;
  const tokensA = new Set(normalizeTitle(a).split(" ").filter((w) => w.length > 2));
  const tokensB = new Set(normalizeTitle(b).split(" ").filter((w) => w.length > 2));
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let intersection = 0;
  tokensA.forEach((token) => {
    if (tokensB.has(token)) intersection++;
  });

  const union = tokensA.size + tokensB.size - intersection;
  const score = intersection / union;
  return score >= 0.65;
}

/**
 * Title Guard Agent Workflow Step:
 * Inspects proposed title against existing published and scheduled posts.
 * If collision is detected, flags the task as STOP_FOR_APPROVAL to request human admin intervention.
 */
export async function executeTitleGuard(
  context: WorkflowContext,
  input: {
    title: string;
    topic: string;
    primaryKeyword: string;
    scheduledPostId?: string;
    postId?: string;
  }
): Promise<StepResult<TitleGuardStepResult>> {
  await context.emitProgress(15, "بررسی تعارض و تکرار عنوان با مقالات موجود...");

  const normalizedProposed = normalizeTitle(input.title);

  const [existingPosts, existingScheduled] = await Promise.all([
    db.post.findMany({
      where: input.postId ? { id: { not: input.postId } } : undefined,
      select: { id: true, title: true, slug: true },
      take: 250,
      orderBy: { createdAt: "desc" },
    }),
    db.scheduledPost.findMany({
      where: {
        ...(input.scheduledPostId ? { id: { not: input.scheduledPostId } } : {}),
        status: { in: ["PENDING", "GENERATING", "WAITING_APPROVAL"] },
      },
      select: { id: true, title: true },
      take: 250,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const allExisting = [
    ...existingPosts.map((p) => ({ id: p.id, title: p.title, type: "POST" as const })),
    ...existingScheduled.map((s) => ({ id: s.id, title: s.title, type: "SCHEDULED" as const })),
  ];

  if (allExisting.length === 0) {
    await context.emitProgress(100, "بدون تکرار — عنوان منحصر به فرد است.");
    return {
      output: {
        decision: "ALLOW",
        isUnique: true,
        similarityScore: 0,
        reason: "هیچ مقاله مشابهی در پایگاه داده وجود ندارد.",
      },
    };
  }

  // Exact or near collision check
  const exactConflict = allExisting.find((item) => {
    const norm = normalizeTitle(item.title);
    return norm && norm === normalizedProposed;
  });

  const overlapConflict = !exactConflict
    ? allExisting.find((item) => hasHighOverlap(input.title, item.title))
    : undefined;

  const conflict = exactConflict || overlapConflict;

  if (conflict) {
    await context.emitProgress(60, `تعارض عنوان شناسایی شد: «${conflict.title}». فراخوانی ایجنت هوشمند...`);

    const prompt = `You are a Title Collision & SEO Cannibalization Guard Agent for an educational platform.
A new blog post title collides with an existing or queued title.

Proposed Title: "${input.title}"
Conflicting Item: "${conflict.title}"
Topic: ${input.topic}
Primary Keyword: ${input.primaryKeyword}

TASK:
1. Formulate a compelling, distinctive alternative title in Persian that differentiates the article completely.
2. Provide a reason why human admin review is advised.

Return strictly JSON:
{
  "isUnique": false,
  "similarityScore": 0.88,
  "reason": "عنوان مقاله با «${conflict.title}» هم‌پوشانی بالایی دارد و نیازمند تایید ادمین برای ادامه یا تغییر زاویه دید است.",
  "suggestedAlternativeTitle": "عنوان پیشنهادی جدید"
}`;

    const result = await runBlogTaskWithMetrics({
      task: "cannibalization",
      prompt,
      runContext: { runId: context.runId, stepKey: context.stepKey },
    });

    let parsed: any = {};
    try {
      const match = result.content.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
    } catch (e) {}

    const guardOutput: TitleGuardStepResult = {
      decision: "STOP_FOR_APPROVAL",
      isUnique: false,
      similarityScore: parsed.similarityScore || 0.9,
      conflictingTitle: conflict.title,
      conflictingPostId: conflict.id,
      suggestedAlternativeTitle: parsed.suggestedAlternativeTitle || `${input.title} (راهنمای جامع)`,
      reason:
        parsed.reason ||
        `عنوان با مقاله موجود «${conflict.title}» تداخل دارد. نیازمند تایید یا رد توسط مدیر.`,
    };

    await context.emitProgress(
      100,
      `⚠️ توقف فرایند: عنوان تکراری تشخیص داده شد. منتظر تایید یا رد مدیر.`
    );

    return {
      output: guardOutput,
      metrics: {
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        cost: result.cost,
      },
    };
  }

  await context.emitProgress(100, "عنوان کاملاً جدید است — ادامه فرایند بلامانع است.");

  return {
    output: {
      decision: "ALLOW",
      isUnique: true,
      similarityScore: 0,
      reason: "بدون هیچ‌گونه تعارض با عناوین منتشرشده و برنامه‌ریزی‌شده.",
    },
  };
}
