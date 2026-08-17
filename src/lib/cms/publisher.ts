import { db } from "../db";

export async function publishToCms({
  title,
  content,
  imageUrl,
  jsonLd,
  excerpt,
  scheduledPostId,
}: {
  title: string;
  content: string;
  imageUrl: string;
  jsonLd: string;
  excerpt?: string;
  scheduledPostId?: string;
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

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, "-")
    .replace(/(^-|-$)+/g, "");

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
      action: "CREATE",
      status: "PENDING",
      userId: authorUser.id,
      data: {
        title,
        slug: `${slug || "post"}-${Date.now()}`,
        content,
        featuredImage: imageUrl || "",
        excerpt: cleanExcerpt,
        metaTitle: title,
        metaDescription: cleanExcerpt || title,
        published: false,
        isAiGenerated: true,
        scheduledPostId: scheduledPostId || null,
        jsonLd: jsonLd || "",
      },
    },
  });

  console.log(
    `Created pending PostAction #${postAction.id} for AI generated post: ${title}`
  );
  return postAction;
}
