import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { getBatchCommentVoteStats } from "@/lib/comment-vote";

export const LEARNING_COMMENT_TYPES = [
  "learning",
  "student",
  "course_learning",
  "course_student",
  "lesson",
  "interactive_video",
  "lesson_interactive",
];

export function isLearningCommentType(type: string | null | undefined): boolean {
  if (!type) return false;
  return LEARNING_COMMENT_TYPES.includes(type.toLowerCase());
}

/**
 * Verifies if a user has access to post/view learning comments for a course.
 * Authorized if:
 * 1. User is an ADMIN
 * 2. User is the instructor of the course
 * 3. User has purchased the course (Order with status "SUCCESS" containing the course or bundle)
 */
export async function verifyCoursePurchase(
  userId: string,
  connectId: string
): Promise<boolean> {
  if (!userId || !connectId) return false;

  // 1. Check if user is an ADMIN
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (user?.role === "ADMIN") {
    return true;
  }

  // 2. Resolve course
  let course = await db.course.findUnique({
    where: { id: connectId },
    select: { id: true, instructorId: true, productId: true },
  });

  if (!course) {
    // Check if connectId is a lesson ID
    const lesson = await db.courseLesson.findUnique({
      where: { id: connectId },
      select: {
        chapter: {
          select: {
            course: {
              select: { id: true, instructorId: true, productId: true },
            },
          },
        },
      },
    });
    if (lesson?.chapter?.course) {
      course = lesson.chapter.course;
    }
  }

  if (!course) {
    // Check if connectId is a chapter ID
    const chapter = await db.courseChapter.findUnique({
      where: { id: connectId },
      select: {
        course: {
          select: { id: true, instructorId: true, productId: true },
        },
      },
    });
    if (chapter?.course) {
      course = chapter.course;
    }
  }

  if (!course) {
    // Check if connectId is a product ID
    course = await db.course.findFirst({
      where: { productId: connectId },
      select: { id: true, instructorId: true, productId: true },
    });
  }

  if (!course) {
    return false;
  }

  // Course instructor has access
  if (course.instructorId === userId) {
    return true;
  }

  // 3. Verify user has a SUCCESS/PAID order containing this course, product, or bundle
  const hasOrder = await db.order.findFirst({
    where: {
      userId,
      status: { in: ["SUCCESS", "PAID"] },
      items: {
        some: {
          OR: [
            { productId: course.productId },
            {
              product: {
                courses: { some: { id: course.id } },
              },
            },
            {
              product: {
                bundleItems: {
                  some: {
                    OR: [
                      { id: course.productId },
                      { courses: { some: { id: course.id } } },
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    },
    select: { id: true },
  });

  return !!hasOrder;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const connectId = searchParams.get("connectId");
    const status = searchParams.get("status") || "APPROVED";

    const isLearning = isLearningCommentType(type);

    if (isLearning && connectId) {
      const session = await auth();
      if (!session?.user) {
        return NextResponse.json(
          {
            error: "برای مشاهده دیدگاه‌های این دوره ابتدا وارد حساب کاربری خود شوید.",
          },
          { status: 401 }
        );
      }

      const userRole = (session.user.role || "").toUpperCase();
      const isAdmin = userRole === "ADMIN";

      const targetCourseId = connectId as string;
      const currentUserId = (session.user.id || "") as string;
      if (!isAdmin) {
        const hasAccess = await verifyCoursePurchase(
          currentUserId,
          targetCourseId
        );
        if (!hasAccess) {
          return NextResponse.json(
            {
              error:
                "دسترسی به دیدگاه‌های این دوره تنها برای دانشجویان خریدار دوره امکان‌پذیر است.",
            },
            { status: 403 }
          );
        }
      }
    }

    const whereClause: any = {
      status,
      ...(connectId ? { connectId } : {}),
    };

    if (type) {
      if (isLearning) {
        whereClause.type = { in: LEARNING_COMMENT_TYPES };
      } else {
        whereClause.type = type;
      }
    }

    const comments = await db.comment.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            role: true,
          },
        },
        replies: {
          where: { status: "APPROVED" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Filter out replies from the top-level list
    const topLevelComments = comments.filter((c) => !c.parentId);

    // Collect all comment IDs (top-level + replies) to batch fetch votes
    const allIds: string[] = [];
    for (const comment of topLevelComments) {
      allIds.push(comment.id);
      if (comment.replies) {
        for (const reply of comment.replies) {
          allIds.push(reply.id);
        }
      }
    }

    const session = await auth().catch(() => null);
    const currentUserId = session?.user?.id || null;
    const voteStats = await getBatchCommentVoteStats(allIds, currentUserId);

    const enrichedComments = topLevelComments.map((comment) => {
      const stats = voteStats[comment.id] || {
        likes: 0,
        dislikes: 0,
        userVote: null,
      };
      const replies = (comment.replies || []).map((reply: any) => {
        const replyStats = voteStats[reply.id] || {
          likes: 0,
          dislikes: 0,
          userVote: null,
        };
        return {
          ...reply,
          likes: replyStats.likes,
          dislikes: replyStats.dislikes,
          userVote: replyStats.userVote,
        };
      });

      return {
        ...comment,
        likes: stats.likes,
        dislikes: stats.dislikes,
        userVote: stats.userVote,
        replies,
      };
    });

    return NextResponse.json(enrichedComments);
  } catch (error) {
    console.error("Error fetching comments:", error);
    return NextResponse.json(
      { error: "Failed to fetch comments" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Resolve valid database user
    let dbUser: Awaited<ReturnType<typeof db.user.findUnique>> = null;
    if (session.user.id) {
      dbUser = await db.user.findUnique({
        where: { id: session.user.id },
      });
    }

    if (!dbUser && (session.user as any).mobile) {
      dbUser = await db.user.findUnique({
        where: { mobile: (session.user as any).mobile },
      });
    }

    if (!dbUser) {
      return NextResponse.json(
        { error: "کاربر معتبر یافت نشد. لطفاً مجدداً وارد شوید." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { content, parentId, rating } = body;
    let { type, connectId } = body;

    // If replying, inherit type and connectId from parent if omitted
    if (parentId) {
      const parentComment = await db.comment.findUnique({
        where: { id: parentId },
        select: { id: true, type: true, connectId: true },
      });
      if (parentComment) {
        if (!type) type = parentComment.type;
        if (!connectId) connectId = parentComment.connectId;
      }
    }

    if (!content || !type || !connectId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const userRole = (session.user.role || dbUser.role || "").toUpperCase();
    const isAdmin = userRole === "ADMIN";
    const isLearning = isLearningCommentType(type);

    if (isLearning && !isAdmin) {
      const hasPurchased = await verifyCoursePurchase(dbUser.id, connectId);
      if (!hasPurchased) {
        return NextResponse.json(
          {
            error:
              "ثبت دیدگاه در این بخش تنها برای دانشجویانی که این دوره را خریداری کرده‌اند امکان‌پذیر است.",
          },
          { status: 403 }
        );
      }
    }

    // Auto-approve admin comments or verified enrolled student comments in learning mode
    const status = isAdmin || isLearning ? "APPROVED" : "PENDING";

    const comment = await db.comment.create({
      data: {
        content: content.trim(),
        type: isLearning ? (type.toLowerCase() === "lesson" ? "lesson" : "learning") : type,
        connectId,
        parentId: parentId || null,
        rating: rating ? parseInt(rating) : null,
        userId: dbUser.id,
        status,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        ...comment,
        likes: 0,
        dislikes: 0,
        userVote: null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating comment:", error);
    return NextResponse.json(
      { error: "Failed to create comment" },
      { status: 500 }
    );
  }
}