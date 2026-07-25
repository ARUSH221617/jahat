import { db } from "@/lib/db";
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
      select: { title: true, publishedAt: true },
    });

    if (!currentPost) {
      return new NextResponse("Not Found", { status: 404 });
    }

    let publishedAt = currentPost.publishedAt;
    if (body.published && !publishedAt) {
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
        published: body.published,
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

    return NextResponse.json(post);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new NextResponse(JSON.stringify(error.issues), { status: 422 });
    }
    console.error("[BLOG_PUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const userRole = request.headers.get("x-user-role") || "";

    const canDelete = await hasPermission(userRole, "blog.delete");
    if (!canDelete) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    await db.post.delete({
      where: { id: params.id },
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[BLOG_DELETE]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

