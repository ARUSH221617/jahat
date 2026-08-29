import { db } from "@/lib/db";
import { runBlogTask } from "@/lib/ai/task-router";

export interface TitleGuardResult {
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
    .replace(/[‌\s]+/g, " ") // replace zero-width non-joiner and multi-spaces with single space
    .replace(/[؟?.,!،؛:«»"']/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (d) => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)])
    .trim();
}

/**
 * Guard Agent: Validates newly generated titles against:
 * 1. Published posts in Post table
 * 2. Queued / pending posts in ScheduledPost table
 * 3. In-batch generated sibling titles
 *
 * If duplicate or too similar, automatically uses LLM Guard to rewrite/differentiate.
 */
export async function guardAndDeduplicateTitle(params: {
  proposedTitle: string;
  proposedTopic?: string;
  primaryKeyword?: string;
  inMemoryTitles?: string[];
  excludeScheduledPostId?: string;
  excludePostId?: string;
}): Promise<{
  finalTitle: string;
  wasModified: boolean;
  guardReport: TitleGuardResult;
}> {
  const {
    proposedTitle,
    proposedTopic = "",
    primaryKeyword = "",
    inMemoryTitles = [],
    excludeScheduledPostId,
    excludePostId,
  } = params;

  const normalizedProposed = normalizeTitle(proposedTitle);

  // 1. Fetch existing catalog from DB
  const [existingPosts, existingScheduled] = await Promise.all([
    db.post.findMany({
      where: excludePostId ? { id: { not: excludePostId } } : undefined,
      select: { id: true, title: true },
      take: 200,
      orderBy: { createdAt: "desc" },
    }),
    db.scheduledPost.findMany({
      where: {
        ...(excludeScheduledPostId ? { id: { not: excludeScheduledPostId } } : {}),
        status: { in: ["PENDING", "GENERATING", "WAITING_APPROVAL"] },
      },
      select: { id: true, title: true },
      take: 200,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const allExisting = [
    ...existingPosts.map((p) => ({ id: p.id, title: p.title, type: "POST" as const })),
    ...existingScheduled.map((s) => ({ id: s.id, title: s.title, type: "SCHEDULED" as const })),
    ...inMemoryTitles.map((t, idx) => ({ id: `mem_${idx}`, title: t, type: "BATCH" as const })),
  ];

  // 2. Fast Exact or Substring match
  const exactConflict = allExisting.find((item) => {
    const norm = normalizeTitle(item.title);
    if (!norm) return false;
    return norm === normalizedProposed;
  });

  // 3. If exact duplicate or close match detected, invoke Guard Agent to synthesize unique angle
  const recentCatalogTitles = allExisting.slice(0, 50).map((i) => i.title);

  if (exactConflict || recentCatalogTitles.some((t) => hasHighOverlap(proposedTitle, t))) {
    const conflictTitle = exactConflict?.title || recentCatalogTitles.find((t) => hasHighOverlap(proposedTitle, t))!;

    const guardPrompt = `You are a Title Guard & SEO Anti-Duplicate Agent.
A proposed blog title conflicts with an existing or already planned title in our catalog.

Proposed Title: "${proposedTitle}"
Conflicting Existing Title: "${conflictTitle}"
Topic / Niche: ${proposedTopic}
Primary Keyword: ${primaryKeyword}

Existing Catalog Samples:
${recentCatalogTitles.slice(0, 15).map((t) => `- "${t}"`).join("\n")}

TASK:
1. Identify the duplicate search intent or title similarity.
2. Formulate a NEW, DISTINCT, high-CTR, fresh alternative title in Persian (or the prompt's native language) that:
   - Targets a unique angle, practical application, comparison, deep-dive, or distinct workflow.
   - Retains the primary keyword / core topic value.
   - Is 100% unique from all existing catalog titles.

Output strictly as a JSON object:
{
  "isUnique": false,
  "similarityScore": 0.85,
  "conflictingTitle": "${conflictTitle}",
  "reason": "عنوان پیشنهادی مشابهت بسیار بالایی با مقالات موجود در کاتالوگ دارد.",
  "suggestedAlternativeTitle": "عنوان بازنویسی شده جذاب و کاملاً جدید"
}`;

    try {
      const result = await runBlogTask("planner", guardPrompt);
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed?.suggestedAlternativeTitle && parsed.suggestedAlternativeTitle !== proposedTitle) {
          return {
            finalTitle: parsed.suggestedAlternativeTitle.trim().replace(/^["']|["']$/g, ""),
            wasModified: true,
            guardReport: {
              isUnique: false,
              similarityScore: parsed.similarityScore || 0.9,
              conflictingTitle: conflictTitle,
              conflictingPostId: exactConflict?.id,
              suggestedAlternativeTitle: parsed.suggestedAlternativeTitle,
              reason: parsed.reason || "بازنویسی هوشمند توسط ایجنت گارد به دلیل تکراری بودن",
            },
          };
        }
      }
    } catch (e) {
      console.error("[TITLE_GUARD_AGENT_ERROR]", e);
    }

    // Fallback deterministic angle suffix
    const fallbackTitle = `${proposedTitle} (راهنمای جامع و کاربردی)`;
    return {
      finalTitle: fallbackTitle,
      wasModified: true,
      guardReport: {
        isUnique: false,
        similarityScore: 0.95,
        conflictingTitle: conflictTitle,
        conflictingPostId: exactConflict?.id,
        suggestedAlternativeTitle: fallbackTitle,
        reason: "عنوان تکراری با پسوند تمایز اصلاح شد.",
      },
    };
  }

  // Title is unique
  return {
    finalTitle: proposedTitle,
    wasModified: false,
    guardReport: {
      isUnique: true,
      similarityScore: 0,
      reason: "عنوان کاملاً جدید و بدون تکرار است.",
    },
  };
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
  return score >= 0.7;
}
