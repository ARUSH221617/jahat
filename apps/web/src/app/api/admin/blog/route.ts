import { db } from "@/lib/db";
import { invalidateCacheTag } from "@/lib/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateSlug } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";

const postCreateSchema = z.object({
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const where = {
      OR: [
        { title: { contains: search } },
        { slug: { contains: search } },
      ],
    };

    const [posts, total] = await Promise.all([
      db.post.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { name: true } },
          categories: true,
        },
      }),
      db.post.count({ where }),
    ]);

    return NextResponse.json({
      posts,
      pagination: {
        totalCount: total,
        totalPages: Math.ceil(total / limit),
        page,
        limit,
      },
    });
  } catch (error) {
    console.error("[BLOG_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const json = await request.json();
    const body = postCreateSchema.parse(json);

    const userId = request.headers.get("x-user-id") || "unknown";
    const userRole = request.headers.get("x-user-role") || "";

    const canCreate = await hasPermission(userRole, "blog.create");
    if (!canCreate) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const needsApproval = await hasPermission(userRole, "blog.needsApproval");

    if (needsApproval) {
      const action = await db.postAction.create({
        data: {
          action: "CREATE",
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

    const slug = body.slug?.trim()
      ? body.slug.trim()
      : generateSlug(body.title);

    const effectiveStatus = body.status
      ? body.status
      : body.published
        ? "PUBLISHED"
        : "DRAFT";

    const isPublished = effectiveStatus === "PUBLISHED";

    const post = await db.post.create({
      data: {
        title: body.title,
        slug,
        excerpt: body.excerpt,
        content: body.content,
        featuredImage: body.featuredImage,
        status: effectiveStatus,
        publishedAt: isPublished ? new Date() : null,
        metaTitle: body.metaTitle,
        metaDescription: body.metaDescription,
        authorId: userId,
        categories: {
          connect: body.categoryIds?.map((id) => ({ id })) || [],
        },
        tags: {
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
    console.error("[BLOG_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

