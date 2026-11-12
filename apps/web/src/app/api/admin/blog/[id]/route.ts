import { db } from "@/lib/db";
import { invalidateCacheTag } from "@/lib/cache";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateSlug } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";

const postUpdateSchema = z.object({
  title: z.string().min(1),
  slug: z.string().optional().or(z.literal("")),
  excerpt: z.string().optional(),
  content: z.string().min(1),
  featuredImage: z.string().optional(),
  status: z.enum(["DRAFT", "PREVIEW", "PUBLISHED"]).optional(),
  published: z.boolean().optional(),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  categoryIds: z.array(z.string()).optional(),
  tags: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const post = await db.post.findUnique({
      where: { id: params.id },
      include: {
        categories: true,
        tags: true,
      },
    });

    if (!post) {
      return new NextResponse("Not Found", { status: 404 });
    }

    invalidateCacheTag("blog");
    invalidateCacheTag("landing");

    return NextResponse.json(post);
  } catch (error) {
    console.error("[BLOG_GET_ID]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const json = await request.json();
    const body = postUpdateSchema.parse(json);

    const userId = request.headers.get("x-user-id") || "unknown";
    const userRole = request.headers.get("x-user-role") || "";

    const canEdit = await hasPermission(userRole, "blog.edit");
    if (!canEdit) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const needsApproval = await hasPermission(userRole, "blog.needsApproval");

    if (needsApproval) {
      const action = await db.postAction.create({
        data: {
          postId: params.id,
          action: "EDIT",
          data: json,
          userId,
        },
      });
      return NextResponse.json({ pendingAction: true, actionId: action.id });
    }

    const tagNames = body.tags
      ? body.tags.split(",").map((t) => t.trim()).filter((t) => t.length > 0)
      : [];

    const tagsConnect: { where: { slug: string }; create: { name: string; slug: string } }[] = [];
    for (const name of tagNames) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      tagsConnect.push({
        where: { slug },
        create: { name, slug },
      });
    }

    const currentPost = await db.post.findUnique({
      where: { id: params.id },
      select: { title: true, publishedAt: true, status: true },
    });

    if (!currentPost) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const effectiveStatus = body.status
      ? body.status
      : body.published !== undefined
        ? body.published
          ? "PUBLISHED"
          : "DRAFT"
        : (currentPost.status as "DRAFT" | "PREVIEW" | "PUBLISHED") || "DRAFT";

    const isPublished = effectiveStatus === "PUBLISHED";

    let publishedAt = currentPost.publishedAt;
    if (isPublished && !publishedAt) {
      publishedAt = new Date();
    }

    const slug = body.slug?.trim()
      ? body.slug.trim()
      : generateSlug(body.title || currentPost.title);

    const post = await db.post.update({
      where: { id: params.id },
      data: {
        title: body.title,
        slug,
        excerpt: body.excerpt,
        content: body.content,
        featuredImage: body.featuredImage,
        status: effectiveStatus,
        publishedAt: publishedAt,
        metaTitle: body.metaTitle,
        metaDescription: body.metaDescription,
        categories: {
          set: [],
          connect: body.categoryIds?.map((id) => ({ id })) || [],
        },
        tags: {
          set: [],
          connectOrCreate: tagsConnect,
        },
      },
    });

    invalidateCacheTag("blog");
    invalidateCacheTag("landing");

    return NextResponse.json(post);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new NextResponse(JSON.stringify(error.issues), { status: 422 });
    }
    console.error("[BLOG_PUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  return PUT(request, props);
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    let userRole = request.headers.get("x-user-role") || "";
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || "";
    }

    const canDelete =
      userRole.toUpperCase() === "ADMIN" ||
      (await hasPermission(userRole, "blog.delete"));
    if (!canDelete) {
      return NextResponse.json({ error: "عدم دسترسی به حذف نوشته" }, { status: 403 });
    }

    await db.$transaction(async (tx) => {
      await tx.postAction.deleteMany({ where: { postId: params.id } });
      await tx.post.delete({
        where: { id: params.id },
      });
    });

    invalidateCacheTag("blog");
    invalidateCacheTag("landing");

    return NextResponse.json({ message: "نوشته با موفقیت حذف شد" }, { status: 200 });
  } catch (error: any) {
    console.error("[BLOG_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف نوشته" },
      { status: 500 }
    );
  }
}

