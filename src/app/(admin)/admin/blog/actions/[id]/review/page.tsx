import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { BlogPostEditor } from "@/components/admin/blog/blog-post-editor";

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
        status: (orig.status as "DRAFT" | "PREVIEW" | "PUBLISHED") || (orig.published ? "PUBLISHED" : "DRAFT"),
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
    status: (actionData.status as "DRAFT" | "PREVIEW" | "PUBLISHED") || (actionData.published ? "PUBLISHED" : "DRAFT"),
    categoryIds: actionData.categoryIds || [],
    tags: Array.isArray(actionData.tags)
      ? actionData.tags.join(", ")
      : actionData.tags || "",
  };

  return (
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
  );
}
