import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { hasPermission } from "@/lib/permissions";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    const postAction = await db.postAction.findUnique({
      where: { id: params.id },
      include: {
        user: { select: { id: true, name: true, mobile: true, role: true } },
      },
    });

    if (!postAction) {
      return NextResponse.json({ error: "Action not found" }, { status: 404 });
    }

    let originalPost: any = null;
    if (postAction.postId) {
      originalPost = await db.post.findUnique({
        where: { id: postAction.postId },
        include: {
          categories: { select: { id: true, name: true } },
          tags: { select: { id: true, name: true } },
        },
      });
    }

    return NextResponse.json({
      action: postAction,
      originalPost,
    });
  } catch (error) {
    console.error("[BLOG_ACTION_GET_SINGLE]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
