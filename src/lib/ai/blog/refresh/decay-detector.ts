import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { publishToCms } from "@/lib/cms/publisher";

export type RefreshActionType =
  | "NO_ACTION"
  | "MINOR_UPDATE"
  | "MAJOR_UPDATE"
  | "RESEARCH_REFRESH"
  | "SEO_REFRESH"
  | "LINK_REFRESH"
  | "MERGE"
  | "ARCHIVE_RECOMMENDATION";

export interface PostDecayAssessment {
  postId: string;
  title: string;
  freshnessScore: number;
  decayScore: number;
  updatePriority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  recommendedAction: RefreshActionType;
  reason: string;
  proposedChangesSummary?: string;
}

export async function assessAndRefreshDecayingContent(): Promise<PostDecayAssessment[]> {
  const publishedPosts = await db.post.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      slug: true,
      content: true,
      publishedAt: true,
      updatedAt: true,
      categories: { select: { name: true } },
    },
    take: 15,
    orderBy: { updatedAt: "asc" }, // inspect oldest modified posts first
  });

  if (publishedPosts.length === 0) return [];

  const assessments: PostDecayAssessment[] = [];

  for (const post of publishedPosts) {
    const ageInDays = Math.round(
      (Date.now() - (post.publishedAt || post.updatedAt).getTime()) / (1000 * 60 * 60 * 24)
    );

    // If post is very fresh (< 14 days), skip
    if (ageInDays < 14) continue;

    const prompt = `Evaluate this published blog article for content decay, outdated information, and freshness needs.

Post Title: ${post.title}
Age: ${ageInDays} days old
Categories: ${post.categories.map((c) => c.name).join(", ")}

Content Excerpt:
${post.content.slice(0, 3000)}

Possible Recommended Actions:
[NO_ACTION, MINOR_UPDATE, MAJOR_UPDATE, RESEARCH_REFRESH, SEO_REFRESH, LINK_REFRESH, MERGE, ARCHIVE_RECOMMENDATION]

Return strictly a JSON object:
{
  "freshnessScore": 75,
  "decayScore": 25,
  "updatePriority": "MEDIUM",
  "recommendedAction": "MINOR_UPDATE",
  "reason": "مفاهیم اصلی معتبرند اما آمارها و مثال‌ها نیاز به به‌روزرسانی دارند.",
  "proposedChangesSummary": "به‌روزرسانی نمونه کدها و لینک‌های دوره‌های جدید"
}`;

    try {
      const result = await runBlogTaskWithMetrics({
        task: "content_refresh",
        prompt,
      });

      const match = result.content.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        const assessment: PostDecayAssessment = {
          postId: post.id,
          title: post.title,
          freshnessScore: Number(parsed.freshnessScore) || 80,
          decayScore: Number(parsed.decayScore) || 20,
          updatePriority: parsed.updatePriority || "LOW",
          recommendedAction: parsed.recommendedAction || "NO_ACTION",
          reason: parsed.reason || "بررسی دوره‌ای انجام شد.",
          proposedChangesSummary: parsed.proposedChangesSummary || "",
        };

        assessments.push(assessment);

        // If significant update is recommended, propose PostAction(EDIT) for human review
        if (
          ["MAJOR_UPDATE", "RESEARCH_REFRESH", "SEO_REFRESH"].includes(
            assessment.recommendedAction
          )
        ) {
          await publishToCms({
            action: "EDIT",
            postId: post.id,
            title: post.title,
            slug: post.slug,
            content: post.content,
            excerpt: `پیشنهاد به‌روزرسانی هوشمند (${assessment.recommendedAction}): ${assessment.reason}`,
            authorRole: "ADMIN",
          });
        }
      }
    } catch (err) {
      console.warn(`[DecayDetector] Assessment failed for post ${post.id}:`, err);
    }
  }

  return assessments;
}
