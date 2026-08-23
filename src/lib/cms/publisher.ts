import { db } from "../db";
import { generateSlug } from "../utils";

export async function publishToCms({
  title,
  slug: customSlug,
  content,
  imageUrl,
  jsonLd,
  excerpt,
  scheduledPostId,
  runId,
  action = "CREATE",
  postId,
  authorRole,
}: {
  title: string;
  slug?: string;
  content: string;
  imageUrl?: string;
  jsonLd?: string;
  excerpt?: string;
  scheduledPostId?: string;
  runId?: string;
  action?: "CREATE" | "EDIT";
  postId?: string;
  authorRole?: string;
}) {
  // Find or use an agent user or fallback admin user
  let authorUser = await db.user.findFirst({
    where: {
      OR: [{ role: "AGENT" }, { role: "ADMIN" }, { role: "SUPER_WRITER" }],
    },
  });

  if (!authorUser) {
    authorUser = await db.user.findFirst();
  }

  if (!authorUser) {
    throw new Error("No user found to author the blog action.");
  }

  const slug = customSlug?.trim() || generateSlug(title);

  // High quality AI excerpt or fallback to clean content summary
  const cleanExcerpt =
    excerpt && excerpt.trim().length >= 30
      ? excerpt.trim()
      : content
          .replace(/<[^>]*>/g, " ")
          .replace(/```[\s\S]*?```/g, " ")
          .replace(/:::[^:]*:::/g, " ")
          .replace(/[#*`_\[\]()|]/g, " ")
          .replace(/\s+/g, " ")
          .slice(0, 160)
          .trim();

  // Instead of directly publishing, create a PostAction in PENDING status for admin review
  const postAction = await db.postAction.create({
    data: {
      action,
      status: "PENDING",
      postId: postId || null,
      userId: authorUser.id,
      data: {
        title,
        slug: slug || generateSlug(title) || Date.now().toString(),
        content,
        featuredImage: imageUrl || "",
        imageUrl: imageUrl || "",
        excerpt: cleanExcerpt,
        metaTitle: title,
        metaDescription: cleanExcerpt || title,
        published: false,
        isAiGenerated: true,
        scheduledPostId: scheduledPostId || null,
        generationRunId: runId || null,
        jsonLd: jsonLd || "",
      },
    },
  });

  console.log(
    `Created pending PostAction #${postAction.id} for AI generated post: ${title}`
  );
  return postAction;
}
