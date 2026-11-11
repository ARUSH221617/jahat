import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { BlogPostEditor } from "@/components/admin/blog/blog-post-editor";

export default async function PostInspectionPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const post = await db.post.findUnique({
    where: { id },
    include: {
      categories: {
        select: { id: true },
      },
      tags: {
        select: { name: true },
      },
    },
  });

  if (!post) {
    notFound();
  }

  const formattedPost = {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: post.content,
    featuredImage: post.featuredImage,
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
    status: (post.status as "DRAFT" | "PREVIEW" | "PUBLISHED") || "DRAFT",
    publishedAt: post.publishedAt,
    categoryIds: post.categories.map((c) => c.id),
    tags: post.tags.map((t) => t.name).join(", "),
  };

  return (
    <div className="w-full text-right" dir="rtl">
      <BlogPostEditor initialPost={formattedPost} isNew={false} />
    </div>
  );
}
