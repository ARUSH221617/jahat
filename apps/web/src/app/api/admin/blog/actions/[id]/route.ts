import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { generateSlug } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const userRole = request.headers.get("x-user-role") || "";

    const canEdit =
      (await hasPermission(userRole, "blog.approveActions")) ||
      (await hasPermission(userRole, "blog.edit"));
    if (!canEdit) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const postAction = await db.postAction.findUnique({
      where: { id: params.id },
    });

    if (!postAction) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (postAction.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending reviews can be updated" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const existingData: any = postAction.data || {};

    const updatedData = {
      ...existingData,
      title: body.title !== undefined ? body.title : existingData.title,
      slug: body.slug !== undefined ? body.slug : existingData.slug,
      excerpt: body.excerpt !== undefined ? body.excerpt : existingData.excerpt,
      content: body.content !== undefined ? body.content : existingData.content,
      featuredImage:
        body.featuredImage !== undefined
          ? body.featuredImage
          : existingData.featuredImage,
      metaTitle:
        body.metaTitle !== undefined ? body.metaTitle : existingData.metaTitle,
      metaDescription:
        body.metaDescription !== undefined
          ? body.metaDescription
          : existingData.metaDescription,
      status: body.status !== undefined ? body.status : existingData.status,
      categoryIds:
        body.categoryIds !== undefined
          ? body.categoryIds
          : existingData.categoryIds,
      tags: body.tags !== undefined ? body.tags : existingData.tags,
    };

    const updated = await db.postAction.update({
      where: { id: params.id },
      data: {
        data: updatedData,
      },
    });

    return NextResponse.json({ success: true, action: updated });
  } catch (error) {
    console.error("[BLOG_ACTION_PATCH]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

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

    const { action, data: incomingData } = await request.json();
    if (action !== "APPROVE" && action !== "REJECT" && action !== "ROLLBACK") {
      return new NextResponse("Invalid action", { status: 400 });
    }

    const postAction = await db.postAction.findUnique({
      where: { id: params.id },
    });

    if (!postAction) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (action !== "ROLLBACK" && postAction.status !== "PENDING") {
      return new NextResponse("Already processed", { status: 400 });
    }

    const existingData: any = postAction.data || {};
    const body: any = incomingData
      ? { ...existingData, ...incomingData }
      : existingData;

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

      // If tied to a generation run, mark run as CANCELLED or FAILED
      if (body?.generationRunId) {
        await db.generationRun
          .update({
            where: { id: body.generationRunId },
            data: { status: "FAILED", errorMessage: "توسط تحریریه رد شد." },
          })
          .catch(() => {});
      }

      return NextResponse.json({ success: true, message: "درخواست با موفقیت رد شد" });
    }

    if (action === "ROLLBACK") {
      if (postAction.status !== "REJECTED") {
        return NextResponse.json(
          { error: "تنها درخواست‌های رد شده قابل بازگردانی به صف بررسی هستند." },
          { status: 400 }
        );
      }

      await db.postAction.update({
        where: { id: params.id },
        data: { status: "PENDING" },
      });

      // If tied to a scheduled post, restore status to WAITING_APPROVAL
      if (body?.scheduledPostId) {
        await db.scheduledPost
          .update({
            where: { id: body.scheduledPostId },
            data: { status: "WAITING_APPROVAL" },
          })
          .catch(() => {});
      }

      // If tied to a generation run, restore status to WAITING_REVIEW
      if (body?.generationRunId) {
        await db.generationRun
          .update({
            where: { id: body.generationRunId },
            data: { status: "WAITING_REVIEW", errorMessage: null },
          })
          .catch(() => {});
      }

      return NextResponse.json({ success: true, message: "درخواست رد شده با موفقیت به صف بازبینی بازگردانی شد." });
    }

    const tagNames = body.tags
      ? (Array.isArray(body.tags) ? body.tags.join(",") : body.tags)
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

    const effectiveStatus = body.status
      ? body.status
      : body.published !== undefined
        ? body.published
          ? "PUBLISHED"
          : "DRAFT"
        : "PUBLISHED";
    const isPublished = effectiveStatus === "PUBLISHED";

    if (postAction.action === "CREATE") {
      const slug = body.slug?.trim()
        ? body.slug.trim()
        : generateSlug(body.title);
      const resolvedImage = body.featuredImage || body.imageUrl || body.image || body.thumbnail || null;
      await db.post.create({
        data: {
          title: body.title,
          slug,
          excerpt: body.excerpt,
          content: body.content,
          featuredImage: resolvedImage,
          status: effectiveStatus,
          publishedAt: isPublished ? new Date() : null,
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
            data: { status: isPublished ? "PUBLISHED" : "PENDING" },
          })
          .catch(() => {});
      }
    } else if (postAction.action === "EDIT" && postAction.postId) {
      const currentPost = await db.post.findUnique({
        where: { id: postAction.postId },
        select: { title: true, publishedAt: true },
      });

      let publishedAt = currentPost?.publishedAt || (isPublished ? new Date() : null);

      const slug = body.slug?.trim()
        ? body.slug.trim()
        : generateSlug(body.title || currentPost?.title || "");

      const resolvedImage = body.featuredImage !== undefined
        ? body.featuredImage
        : (body.imageUrl || body.image || body.thumbnail || null);

      await db.post.update({
        where: { id: postAction.postId },
        data: {
          title: body.title,
          slug,
          excerpt: body.excerpt,
          content: body.content,
          featuredImage: resolvedImage,
          status: effectiveStatus,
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
      data: {
        status: "APPROVED",
        data: body,
      },
    });

    // Update corresponding GenerationRun to SUCCEEDED once reviewed and approved
    if (body?.generationRunId) {
      await db.generationRun
        .update({
          where: { id: body.generationRunId },
          data: {
            status: "SUCCEEDED",
            progressPercent: 100,
            completedAt: new Date(),
          },
        })
        .catch(() => {});
    }

    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("[BLOG_ACTION_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
