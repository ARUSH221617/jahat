import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { generateSlug } from "@/lib/utils";

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase();
    if (!session || (role !== "ADMIN" && role !== "SUPER_WRITER")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { action } = await request.json(); // "APPROVE" or "REJECT"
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

    if (action === "REJECT") {
       await db.postAction.update({
         where: { id: params.id },
         data: { status: "REJECTED" }
       });
       return new NextResponse(null, { status: 200 });
    }

    // Approve logic
    const body: any = postAction.data;

    const tagNames = body.tags
        ? body.tags.split(",").map((t: string) => t.trim()).filter((t: string) => t.length > 0)
        : [];
    const tagsConnect: any[] = [];
    for (const name of tagNames) {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        tagsConnect.push({
            where: { slug },
            create: { name, slug },
        });
    }

    if (postAction.action === "CREATE") {
        const slug = body.slug?.trim() ? body.slug.trim() : generateSlug(body.title);
        await db.post.create({
          data: {
            title: body.title,
            slug,
            excerpt: body.excerpt,
            content: body.content,
            featuredImage: body.featuredImage,
            published: body.published || false,
            publishedAt: body.published ? new Date() : null,
            metaTitle: body.metaTitle,
            metaDescription: body.metaDescription,
            authorId: postAction.userId,
            categories: {
              connect: body.categoryIds?.map((id: string) => ({ id })) || [],
            },
            tags: {
              connectOrCreate: tagsConnect
            }
          }
        });
    } else if (postAction.action === "EDIT" && postAction.postId) {
        const currentPost = await db.post.findUnique({
          where: { id: postAction.postId },
          select: { title: true, publishedAt: true }
        });
        
        let publishedAt = currentPost?.publishedAt;
        if (body.published && !publishedAt) {
            publishedAt = new Date();
        }
        
        const slug = body.slug?.trim() ? body.slug.trim() : generateSlug(body.title || currentPost?.title || "");

        await db.post.update({
          where: { id: postAction.postId },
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
              connect: body.categoryIds?.map((id: string) => ({ id })) || [],
            },
            tags: {
              set: [],
              connectOrCreate: tagsConnect
            }
          }
        });
    }

    await db.postAction.update({
        where: { id: params.id },
        data: { status: "APPROVED" }
    });

    return new NextResponse(null, { status: 200 });

  } catch (error) {
    console.error("[BLOG_ACTION_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

