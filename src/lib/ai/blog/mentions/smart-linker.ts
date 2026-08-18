import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";
import { SearchIntentResult } from "../intent/analyzer";

export interface MentionPlacement {
  title: string;
  url: string;
  type: "course" | "product" | "post";
  anchorText: string;
  intentFitScore: number;
}

export interface SmartMentionResult {
  linkedContent: string;
  placedMentions: MentionPlacement[];
}

export async function placeSmartMentions(
  context: WorkflowContext,
  input: {
    content: string;
    topic: string;
    intent?: SearchIntentResult;
    language?: string;
  }
): Promise<StepResult<SmartMentionResult>> {
  await context.emitProgress(15, "بازیابی کاتالوگ دوره‌ها و محصولات مرتبط برای لینک‌سازی هوشمند...");

  const [courses, products] = await Promise.all([
    db.course.findMany({
      select: {
        id: true,
        productId: true,
        product: { select: { title: true, slug: true, description: true, price: true } },
      },
      take: 10,
    }),
    db.product.findMany({
      where: { type: { not: "course" } },
      select: { id: true, title: true, slug: true, description: true, price: true },
      take: 6,
    }),
  ]);

  const items = [
    ...courses.map((c) => ({
      id: c.id,
      title: c.product?.title || "دوره آموزشی",
      url: `/courses/${c.product?.slug || c.id}`,
      type: "course" as const,
      description: c.product?.description || "",
    })),
    ...products.map((p) => ({
      id: p.id,
      title: p.title,
      url: `/products/${p.slug || p.id}`,
      type: "product" as const,
      description: p.description,
    })),
  ];

  if (items.length === 0) {
    await context.emitProgress(100, "کاتالوگی برای لینک‌سازی یافت نشد.");
    return {
      output: {
        linkedContent: input.content,
        placedMentions: [],
      },
    };
  }

  await context.emitProgress(45, "رتبه‌بندی محصولات بر اساس تناسب موضوعی و قصد جستجو...");

  const catalogStr = items
    .map((item) => `- [${item.type.toUpperCase()}] "${item.title}" -> Link: "${item.url}" (${item.description.slice(0, 100)})`)
    .join("\n");

  const prompt = `You are a conversion-aware UX copywriter and internal linking specialist for Jahat.
Integrate 1-3 highly relevant, contextual course/product recommendations or natural internal links into this article.

Search Intent: ${input.intent?.primaryIntent || "INFORMATIONAL"}
Journey Stage: ${input.intent?.journeyStage || "consideration"}

Catalog Options:
${catalogStr}

RULES:
1. Relevance is strictly mandatory. Never force an irrelevant product.
2. Insert natural markdown links like [Title](url) in the body prose or a neat :::tip[دوره پیشنهادی جهت] recommendation callout.
3. Preserve all existing widgets, diagrams, and math blocks untouched.

Article Content:
${input.content}

Respond with a JSON object:
{
  "placedMentions": [
    {
      "title": "Course Title",
      "url": "/courses/example",
      "type": "course",
      "anchorText": "دوره جامع...",
      "intentFitScore": 0.92
    }
  ],
  "linkedContent": "The full updated article content with links integrated."
}`;

  const result = await runBlogTaskWithMetrics({
    task: "smart_mention",
    prompt,
    runContext: { runId: context.runId, stepKey: context.stepKey },
  });

  let linkedContent = input.content;
  let placedMentions: MentionPlacement[] = [];

  try {
    const match = result.content.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (parsed.linkedContent && typeof parsed.linkedContent === "string" && parsed.linkedContent.length > 200) {
        linkedContent = parsed.linkedContent;
      }
      placedMentions = Array.isArray(parsed.placedMentions) ? parsed.placedMentions : [];
    }
  } catch (e) {}

  await context.emitProgress(
    100,
    `لینک‌سازی هوشمند انجام شد: ${placedMentions.length} لینک متنی و دوره پیشنهادی درج گردید.`
  );

  return {
    output: { linkedContent, placedMentions },
    metrics: {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
    },
  };
}
