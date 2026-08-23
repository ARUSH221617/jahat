import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { calcReadTime } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "3");
    const category = searchParams.get("category") || undefined;

    const where: any = {
      status: "PUBLISHED",
    };

    if (category) {
      where.categories = { some: { slug: category } };
    }

    const posts = await db.post.findMany({
      where,
      take: limit,
      orderBy: { publishedAt: "desc" },
      include: {
        author: { select: { name: true } },
        categories: { select: { name: true, slug: true } },
      },
    });

    // Append computed readTime to each post (virtual field — not stored in DB)
    const postsWithReadTime = posts.map((post) => ({
      ...post,
      readTime: calcReadTime(post.content),
    }));

    return NextResponse.json(postsWithReadTime);
  } catch (error) {
    console.error("[BLOG_PUBLIC_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
