import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/admin/lessons/[id]/interactive
 * Returns lesson metadata, video asset, chapters, in-video quizzes, and timestamped comments.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: lessonId } = await params;

    const lesson = await db.courseLesson.findUnique({
      where: { id: lessonId },
      include: {
        chapter: {
          include: {
            course: {
              include: {
                product: {
                  select: {
                    id: true,
                    title: true,
                    slug: true,
                  },
                },
              },
            },
          },
        },
        mediaAsset: {
          select: {
            id: true,
            title: true,
            status: true,
            encodingProgress: true,
            hlsMasterUrl: true,
            thumbnailUrl: true,
            storyboardVttUrl: true,
            durationSec: true,
            resolutions: true,
            errorMessage: true,
          },
        },
        videoChapters: {
          orderBy: { startTime: "asc" },
        },
        inVideoQuizzes: {
          orderBy: { timestampSec: "asc" },
          include: {
            _count: {
              select: { answers: true },
            },
          },
        },
        videoComments: {
          where: { parentId: null },
          orderBy: { timestampSec: "asc" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
                mobile: true,
                role: true,
              },
            },
            replies: {
              orderBy: { createdAt: "asc" },
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    avatar: true,
                    mobile: true,
                    role: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    return NextResponse.json({
      lesson: {
        id: lesson.id,
        title: lesson.title,
        description: lesson.description,
        thumbnailImage: lesson.thumbnailImage,
        videoUrl: lesson.videoUrl,
        duration: lesson.duration,
        isFreePreview: lesson.isFreePreview,
        attachmentUrl: lesson.attachmentUrl,
        chapter: {
          id: lesson.chapter.id,
          title: lesson.chapter.title,
          courseId: lesson.chapter.courseId,
          courseTitle: lesson.chapter.course.product.title,
        },
        mediaAsset: lesson.mediaAsset,
        videoChapters: lesson.videoChapters,
        inVideoQuizzes: lesson.inVideoQuizzes,
        videoComments: lesson.videoComments,
      },
    });
  } catch (error: any) {
    console.error("Error fetching interactive lesson data:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch interactive lesson data" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/admin/lessons/[id]/interactive
 * Handles:
 * - Chapter Actions: create-chapter, update-chapter, delete-chapter
 * - Quiz Actions: create-quiz, update-quiz, delete-quiz
 * - Comment Actions: reply-comment, delete-comment
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: lessonId } = await params;
    const body = await request.json();
    const { action } = body;

    const lessonExists = await db.courseLesson.findUnique({
      where: { id: lessonId },
      select: { id: true },
    });

    if (!lessonExists) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    // ==========================================
    // CHAPTER ACTIONS
    // ==========================================
    if (action === "create-chapter") {
      const { title, startTime, endTime, isSkippable } = body;
      if (!title?.trim()) {
        return NextResponse.json(
          { error: "عنوان سرفصل ویدیو الزامی است" },
          { status: 400 },
        );
      }

      const start = Math.max(0, parseInt(startTime, 10) || 0);
      const end = Math.max(start + 1, parseInt(endTime, 10) || start + 10);

      const count = await db.videoChapter.count({ where: { lessonId } });

      const chapter = await db.videoChapter.create({
        data: {
          lessonId,
          title: title.trim(),
          startTime: start,
          endTime: end,
          order: count,
          isSkippable: Boolean(isSkippable),
        },
      });

      return NextResponse.json({ success: true, chapter });
    }

    if (action === "update-chapter") {
      const { chapterId, title, startTime, endTime, isSkippable } = body;
      if (!chapterId) {
        return NextResponse.json(
          { error: "شناسه سرفصل مشخص نشده است" },
          { status: 400 },
        );
      }

      const updateData: any = {};
      if (title !== undefined && title.trim()) {
        updateData.title = title.trim();
      }
      if (startTime !== undefined) {
        updateData.startTime = Math.max(0, parseInt(startTime, 10) || 0);
      }
      if (endTime !== undefined) {
        updateData.endTime = Math.max(
          (updateData.startTime ?? 0) + 1,
          parseInt(endTime, 10) || (updateData.startTime ?? 0) + 10,
        );
      }
      if (isSkippable !== undefined) {
        updateData.isSkippable = Boolean(isSkippable);
      }

      const chapter = await db.videoChapter.update({
        where: { id: chapterId },
        data: updateData,
      });

      return NextResponse.json({ success: true, chapter });
    }

    if (action === "delete-chapter") {
      const { chapterId } = body;
      if (!chapterId) {
        return NextResponse.json(
          { error: "شناسه سرفصل مشخص نشده است" },
          { status: 400 },
        );
      }

      await db.videoChapter.delete({
        where: { id: chapterId },
      });

      return NextResponse.json({
        success: true,
        message: "سرفصل ویدیو با موفقیت حذف شد",
      });
    }

    // ==========================================
    // IN-VIDEO QUIZ ACTIONS
    // ==========================================
    if (action === "create-quiz") {
      const { timestampSec, question, type, options, explanation, xpReward } =
        body;
      if (!question?.trim()) {
        return NextResponse.json(
          { error: "صورت سؤال آزمونک الزامی است" },
          { status: 400 },
        );
      }

      if (!Array.isArray(options) || options.length < 2) {
        return NextResponse.json(
          { error: "حداقل ۲ گزینه برای سؤال الزامی است" },
          { status: 400 },
        );
      }

      const quiz = await db.inVideoQuiz.create({
        data: {
          lessonId,
          timestampSec: Math.max(0, parseInt(timestampSec, 10) || 0),
          question: question.trim(),
          type: type || "MULTIPLE_CHOICE",
          options: options,
          explanation: explanation?.trim() || null,
          xpReward: parseInt(xpReward, 10) || 10,
        },
      });

      return NextResponse.json({ success: true, quiz });
    }

    if (action === "update-quiz") {
      const {
        quizId,
        timestampSec,
        question,
        type,
        options,
        explanation,
        xpReward,
      } = body;
      if (!quizId) {
        return NextResponse.json(
          { error: "شناسه آزمونک مشخص نشده است" },
          { status: 400 },
        );
      }

      const quiz = await db.inVideoQuiz.update({
        where: { id: quizId },
        data: {
          ...(timestampSec !== undefined
            ? { timestampSec: Math.max(0, parseInt(timestampSec, 10) || 0) }
            : {}),
          ...(question?.trim() ? { question: question.trim() } : {}),
          ...(type ? { type } : {}),
          ...(Array.isArray(options) ? { options } : {}),
          explanation:
            explanation !== undefined ? explanation?.trim() || null : undefined,
          ...(xpReward !== undefined
            ? { xpReward: parseInt(xpReward, 10) || 10 }
            : {}),
        },
      });

      return NextResponse.json({ success: true, quiz });
    }

    if (action === "delete-quiz") {
      const { quizId } = body;
      if (!quizId) {
        return NextResponse.json(
          { error: "شناسه آزمونک مشخص نشده است" },
          { status: 400 },
        );
      }

      await db.inVideoQuiz.delete({
        where: { id: quizId },
      });

      return NextResponse.json({
        success: true,
        message: "آزمونک ویدیویی با موفقیت حذف شد",
      });
    }

    // ==========================================
    // TIMESTAMPED COMMENTS ACTIONS
    // ==========================================
    if (action === "reply-comment") {
      const { commentId, content } = body;
      if (!commentId || !content?.trim()) {
        return NextResponse.json(
          { error: "متن پاسخ و شناسه نظر الزامی است" },
          { status: 400 },
        );
      }

      const parentComment = await db.videoComment.findUnique({
        where: { id: commentId },
      });

      if (!parentComment || parentComment.lessonId !== lessonId) {
        return NextResponse.json(
          { error: "نظر اصلی در این جلسه یافت نشد" },
          { status: 404 },
        );
      }

      // Flatten nested reply if replying to an existing reply
      const actualParentId = parentComment.parentId || parentComment.id;

      const reply = await db.videoComment.create({
        data: {
          lessonId,
          userId: session.user.id,
          timestampSec: parentComment.timestampSec,
          content: content.trim(),
          parentId: actualParentId,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
              mobile: true,
              role: true,
            },
          },
        },
      });

      return NextResponse.json({ success: true, reply });
    }

    if (action === "delete-comment") {
      const { commentId } = body;
      if (!commentId) {
        return NextResponse.json(
          { error: "شناسه نظر مشخص نشده است" },
          { status: 400 },
        );
      }

      await db.videoComment.delete({
        where: { id: commentId },
      });

      return NextResponse.json({
        success: true,
        message: "نظر با موفقیت حذف شد",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Error updating interactive lesson elements:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process request" },
      { status: 500 },
    );
  }
}
