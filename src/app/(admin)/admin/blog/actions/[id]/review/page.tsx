import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { BlogPostEditor } from "@/components/admin/blog/blog-post-editor";
import { AiReviewCockpitHeader } from "@/components/admin/blog/ai-review-cockpit-header";

export default async function BlogActionReviewPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;

  const postAction = await db.postAction.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, mobile: true, role: true } },
    },
  });

  if (!postAction) {
    notFound();
  }

  const actionData: any = postAction.data || {};

  // Fetch AI Generation Run if linked
  let aiData: any = null;
  const generationRunId = actionData.generationRunId;
  const scheduledPostId = actionData.scheduledPostId;

  if (generationRunId || scheduledPostId) {
    const run = await db.generationRun.findFirst({
      where: generationRunId
        ? { id: generationRunId }
        : { scheduledPostId },
      include: {
        sources: true,
        claimVerifications: true,
        qualityEvaluations: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    if (run) {
      const q = run.qualityEvaluations[0];
      aiData = {
        runId: run.id,
        quality: q
          ? {
              overall: Math.round(Number(q.overall || 0)),
              accuracy: Math.round(Number(q.accuracy || 0)),
              searchIntent: Math.round(Number(q.searchIntent || 0)),
              brandCompliance: Math.round(Number(q.brandCompliance || 0)),
              citationQuality: Math.round(Number(q.citationQuality || 0)),
              originality: Math.round(Number(q.originality || 0)),
              semanticCoverage: Math.round(Number(q.semanticCoverage || 0)),
            }
          : null,
        sourcesCount: run.sources.length,
        claimsCount: run.claimVerifications.length,
        unverifiedClaimsCount: run.claimVerifications.filter(
          (c) => c.status === "UNVERIFIED"
        ).length,
        contradictedClaimsCount: run.claimVerifications.filter(
          (c) => c.status === "CONTRADICTED"
        ).length,
        totalCost: run.totalCost != null ? Number(run.totalCost) : 0,
        totalTokens: (run.inputTokens || 0) + (run.outputTokens || 0),
      };
    }
  }

  let originalPost: any = null;
  if (postAction.postId) {
    const orig = await db.post.findUnique({
      where: { id: postAction.postId },
      include: {
        categories: { select: { id: true, name: true } },
        tags: { select: { name: true } },
      },
    });
    if (orig) {
      originalPost = {
        id: orig.id,
        title: orig.title,
        slug: orig.slug,
        excerpt: orig.excerpt,
        content: orig.content,
        featuredImage: orig.featuredImage,
        metaTitle: orig.metaTitle,
        metaDescription: orig.metaDescription,
        published: orig.published,
        publishedAt: orig.publishedAt,
        categoryIds: orig.categories.map((c) => c.id),
        tags: orig.tags.map((t) => t.name).join(", "),
      };
    }
  }

  const formattedProposedPost = {
    id: postAction.postId || postAction.id,
    title: actionData.title || "",
    slug: actionData.slug || "",
    excerpt: actionData.excerpt || "",
    content: actionData.content || "",
    featuredImage: actionData.featuredImage || "",
    metaTitle: actionData.metaTitle || "",
    metaDescription: actionData.metaDescription || "",
    published: actionData.published || false,
    categoryIds: actionData.categoryIds || [],
    tags: Array.isArray(actionData.tags)
      ? actionData.tags.join(", ")
      : actionData.tags || "",
  };

  return (
    <div className="space-y-6">
      {aiData && (
        <div className="p-4 md:p-6 pb-0 max-w-7xl mx-auto">
          <AiReviewCockpitHeader aiData={aiData} />
        </div>
      )}

      <BlogPostEditor
        initialPost={formattedProposedPost}
        isNew={false}
        actionReview={{
          actionId: postAction.id,
          actionType: postAction.action as "CREATE" | "EDIT",
          status: postAction.status as "PENDING" | "APPROVED" | "REJECTED",
          user: postAction.user,
          createdAt: postAction.createdAt.toISOString(),
          isAiGenerated: !!actionData.isAiGenerated,
          originalPost: originalPost,
        }}
      />
    </div>
  );
}
