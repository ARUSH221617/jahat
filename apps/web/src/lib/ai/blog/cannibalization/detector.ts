import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";

export type ContentDecision =
  | "CREATE"
  | "UPDATE_EXISTING"
  | "MERGE"
  | "SUPPORTING_ARTICLE"
  | "SKIP";

export interface CannibalizationResult {
  decision: ContentDecision;
  existingPostId?: string;
  existingPostTitle?: string;
  similarity: number;
  reason: string;
  uniqueDifferentiator?: string;
}

export async function detectCannibalization(
  context: WorkflowContext,
  input: { topic: string; primaryKeyword: string }
): Promise<StepResult<CannibalizationResult>> {
  await context.emitProgress(15, "بازیابی عناوین و کلمات کلیدی مقالات منتشرشده قبلی...");

  // Fetch recent published posts to check for cannibalization
  const existingPosts = await db.post.findMany({
    select: {
      id: true,
      title: true,
      slug: true,
      metaTitle: true,
      metaDescription: true,
    },
    take: 30,
    orderBy: { createdAt: "desc" },
  });

  if (existingPosts.length === 0) {
    await context.emitProgress(100, "هیچ مقاله قبلی در پایگاه داده وجود ندارد — تایید تولید");
    return {
      output: {
        decision: "CREATE",
        similarity: 0,
        reason: "هیچ مقاله‌ای قبلاً منتشر نشده است.",
      },
    };
  }

  await context.emitProgress(40, "مقایسه معنایی موضوع با مقالات موجود...");

  const catalogSummary = existingPosts
    .map((p) => `- [ID: ${p.id}] "${p.title}" (slug: ${p.slug})`)
    .join("\n");

  const prompt = `Compare this proposed new blog topic against our catalog of existing published posts to detect keyword/topic cannibalization and duplicate search intent.

Proposed Topic: ${input.topic}
Primary Keyword: ${input.primaryKeyword}

Existing Catalog:
${catalogSummary}

Possible Decisions:
- CREATE: Topic is unique and covers distinct search intent.
- UPDATE_EXISTING: An existing post covers identical intent, better to update it.
- MERGE: Topic is heavily redundant with an existing post.
- SUPPORTING_ARTICLE: Related to an existing pillar post, should link to it as a satellite/cluster article.
- SKIP: Too close to an existing post with nothing new to add.

Return strictly a JSON object in this format:
{
  "decision": "CREATE",
  "existingPostId": null,
  "similarity": 0.15,
  "reason": "موضوع پیشنهادی زاویه دید جدید و متفاوتی را بررسی می‌کند.",
  "uniqueDifferentiator": "تمرکز بر سناریوهای عیب‌یابی عملی"
}`;

  const result = await runBlogTaskWithMetrics({
    task: "cannibalization",
    prompt,
    runContext: { runId: context.runId, stepKey: context.stepKey },
  });

  let parsed: CannibalizationResult;
  try {
    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    parsed = jsonMatch
      ? JSON.parse(jsonMatch[0])
      : {
          decision: "CREATE",
          similarity: 0,
          reason: "بدون هم‌پوشانی مخاطره‌آمیز",
        };
  } catch (e) {
    parsed = {
      decision: "CREATE",
      similarity: 0,
      reason: "بدون هم‌پوشانی مخاطره‌آمیز",
    };
  }

  await context.emitProgress(
    100,
    `تصمیم محتوایی: ${parsed.decision} (میزان شباهت: ${Math.round(parsed.similarity * 100)}%)`
  );

  return {
    output: parsed,
    metrics: {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
    },
  };
}
