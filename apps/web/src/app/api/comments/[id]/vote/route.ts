import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getCommentVoteStats,
  submitCommentVote,
} from "@/lib/comment-vote";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: commentId } = await params;

    if (!commentId) {
      return NextResponse.json(
        { error: "Comment ID is required" },
        { status: 400 }
      );
    }

    const session = await auth();
    const userId = session?.user?.id || null;

    const stats = await getCommentVoteStats(commentId, userId);

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching comment votes:", error);
    return NextResponse.json(
      { error: "Failed to fetch comment votes" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { error: "برای ثبت نظر ابتدا وارد حساب کاربری شوید" },
        { status: 401 }
      );
    }

    const { id: commentId } = await params;

    if (!commentId) {
      return NextResponse.json(
        { error: "Comment ID is required" },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawType = body.type || "LIKE";

    try {
      const stats = await submitCommentVote(commentId, userId, rawType);
      return NextResponse.json({
        success: true,
        ...stats,
      });
    } catch (err: any) {
      if (err?.message === "Comment not found") {
        return NextResponse.json(
          { error: "دیدگاه یافت نشد" },
          { status: 404 }
        );
      }
      throw err;
    }
  } catch (error) {
    console.error("Error submitting comment vote:", error);
    return NextResponse.json(
      { error: "Failed to submit comment vote" },
      { status: 500 }
    );
  }
}
