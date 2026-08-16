import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { generateSlug } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const userRole = request.headers.get("x-user-role") || "";

    const canApprove = await hasPermission(userRole, "blog.approveActions");
    if (!canApprove) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const { action } = await request.json();
    if (action !== "APPROVE" && action !== "REJECT") {
      return new NextResponse("Invalid action", { status: 400 });
    }

    const postAction = await db.postAction.findUnique({
      where: { id: params.id },
    });

    if (!postAction) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (postAction.status !== "PENDING") {
      return new NextResponse("Already processed", { status: 400 });
    }

    const body: any = postAction.data;

    if (action === "REJECT") {
      await db.postAction.update({
        where: { id: params.id },
        data: { status: "REJECTED" },
      });

      // If tied to a scheduled post, mark it rejected or failed
      if (body?.scheduledPostId) {
        await db.scheduledPost
          .update({
            where: { id: body.scheduledPostId },
            data: { status: "REJECTED" },
          })
          .catch(() => {});
      }

      return new NextResponse(null, { status: 200 });
    }

    const tagNames = body.tags
      ? body.tags
          .split(",")
          .map((t: string) => t.trim())
          .filter((t: string) => t.length > 0)
      : [];
    const tagsConnect: any[] = [];
    for (const name of tagNames) {
      const slug = name.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-");
      tagsConnect.push({
        where: { slug },
        create: { name, slug },
      });
    }

    if (postAction.action === "CREATE") {
      const slug = body.slug?.trim()
        ? body.slug.trim()
        : generateSlug(body.title);
      await db.post.create({
        data: {
          title: body.title,
          slug,
          excerpt: body.excerpt,
          content: body.content,
          featuredImage: body.featuredImage,
          published: true, // Approved posts are published
          publishedAt: new Date(),
          metaTitle: body.metaTitle,
          metaDescription: body.metaDescription,
          authorId: postAction.userId,
          categories: {
            connect: body.categoryIds?.map((id: string) => ({ id })) || [],
          },
          tags: {
            connectOrCreate: tagsConnect,
          },
        },
      });

      // Update ScheduledPost if linked
      if (body?.scheduledPostId) {
        await db.scheduledPost
          .update({
            where: { id: body.scheduledPostId },
            data: { status: "PUBLISHED" },
          })
          .catch(() => {});
      }
    } else if (postAction.action === "EDIT" && postAction.postId) {
      const currentPost = await db.post.findUnique({
        where: { id: postAction.postId },
        select: { title: true, publishedAt: true },
      });

      let publishedAt = currentPost?.publishedAt || new Date();

      const slug = body.slug?.trim()
        ? body.slug.trim()
        : generateSlug(body.title || currentPost?.title || "");

      await db.post.update({
        where: { id: postAction.postId },
        data: {
          title: body.title,
          slug,
          excerpt: body.excerpt,
          content: body.content,
          featuredImage: body.featuredImage,
          published: body.published !== undefined ? body.published : true,
          publishedAt: publishedAt,
          metaTitle: body.metaTitle,
          metaDescription: body.metaDescription,
          categories: {
            set: [],
            connect: body.categoryIds?.map((id: string) => ({ id })) || [],
          },
          tags: {
            set: [],
            connectOrCreate: tagsConnect,
          },
        },
      });
    }

    await db.postAction.update({
      where: { id: params.id },
      data: { status: "APPROVED" },
    });

    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("[BLOG_ACTION_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
