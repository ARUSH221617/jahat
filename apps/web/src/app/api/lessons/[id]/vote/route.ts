import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: lessonId } = await params;

    if (!lessonId) {
      return NextResponse.json({ error: "Lesson ID is required" }, { status: 400 });
    }

    const session = await auth();
    const userId = session?.user?.id;

    const [likes, dislikes, userVote] = await Promise.all([
      db.videoVote.count({
        where: { lessonId, type: "LIKE" },
      }),
      db.videoVote.count({
        where: { lessonId, type: "DISLIKE" },
      }),
      userId
        ? db.videoVote.findUnique({
            where: {
              userId_lessonId: {
                userId,
                lessonId,
              },
            },
            select: { type: true },
          })
        : null,
    ]);

    return NextResponse.json({
      likes,
      dislikes,
      userVote: userVote?.type || null,
    });
  } catch (error) {
    console.error("Error fetching lesson votes:", error);
    return NextResponse.json(
      { error: "Failed to fetch lesson votes" },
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

    const { id: lessonId } = await params;

    if (!lessonId) {
      return NextResponse.json({ error: "Lesson ID is required" }, { status: 400 });
    }

    // Verify lesson exists
    const lesson = await db.courseLesson.findUnique({
      where: { id: lessonId },
      select: { id: true },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const rawType = (body.type || "LIKE").toString().toUpperCase();

    // Check existing vote
    const existingVote = await db.videoVote.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId,
        },
      },
    });

    let newUserVote: "LIKE" | "DISLIKE" | null = null;

    if (rawType === "UNLIKE" || rawType === "NONE") {
      // Explicit unlike action -> delete vote
      if (existingVote) {
        await db.videoVote.delete({
          where: {
            userId_lessonId: {
              userId,
              lessonId,
            },
          },
        });
      }
      newUserVote = null;
    } else {
      const voteType = rawType === "DISLIKE" ? "DISLIKE" : "LIKE";

      if (existingVote && existingVote.type === voteType) {
        // Clicking same vote again acts as unlike / toggle off
        await db.videoVote.delete({
          where: {
            userId_lessonId: {
              userId,
              lessonId,
            },
          },
        });
        newUserVote = null;
      } else {
        // Upsert new or changed vote
        const vote = await db.videoVote.upsert({
          where: {
            userId_lessonId: {
              userId,
              lessonId,
            },
          },
          update: {
            type: voteType,
          },
          create: {
            userId,
            lessonId,
            type: voteType,
          },
        });
        newUserVote = vote.type as "LIKE" | "DISLIKE";
      }
    }

    const [likes, dislikes] = await Promise.all([
      db.videoVote.count({
        where: { lessonId, type: "LIKE" },
      }),
      db.videoVote.count({
        where: { lessonId, type: "DISLIKE" },
      }),
    ]);

    return NextResponse.json({
      success: true,
      likes,
      dislikes,
      userVote: newUserVote,
    });
  } catch (error) {
    console.error("Error submitting lesson vote:", error);
    return NextResponse.json(
      { error: "Failed to submit lesson vote" },
      { status: 500 }
    );
  }
}
