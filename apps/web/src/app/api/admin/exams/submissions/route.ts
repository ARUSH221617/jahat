import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const status = searchParams.get("status") || "";
    const examId = searchParams.get("examId") || "";
    const courseId = searchParams.get("courseId") || "";
    const userId = searchParams.get("userId") || "";
    const search = searchParams.get("search") || "";

    const skip = (page - 1) * limit;

    const where: any = {};

    if (status && status !== "all") {
      where.status = status;
    }
    if (examId && examId !== "all") {
      where.examId = examId;
    }
    if (courseId && courseId !== "all") {
      where.exam = {
        courseId: courseId,
      };
    }
    if (userId && userId !== "all") {
      where.userId = userId;
    }
    if (search) {
      where.OR = [
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { mobile: { contains: search, mode: "insensitive" } } },
        { exam: { title: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [submissions, totalCount] = await Promise.all([
      db.examSubmission.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              mobile: true,
              avatar: true,
            },
          },
          exam: {
            include: {
              course: {
                include: {
                  product: {
                    select: {
                      title: true,
                      thumbnail: true,
                    },
                  },
                },
              },
              questions: {
                select: {
                  id: true,
                  score: true,
                },
              },
            },
          },
          _count: {
            select: {
              answers: true,
            },
          },
        },
      }),
      db.examSubmission.count({ where }),
    ]);

    const mapped = submissions.map((sub) => {
      const maxPossibleScore = sub.exam.questions.reduce((sum, q) => sum + (q.score || 0), 0);
      return {
        id: sub.id,
        examId: sub.examId,
        examTitle: sub.exam.title,
        examType: sub.exam.type,
        courseTitle: sub.exam.course?.product?.title || "نامشخص",
        userId: sub.userId,
        userName: sub.user.name || "کاربر ناشناس",
        userMobile: sub.user.mobile,
        userAvatar: sub.user.avatar,
        assignedBoss: sub.assignedBoss || sub.exam.bossType,
        assignedDiff: sub.assignedDiff || sub.exam.difficulty,
        totalScore: sub.totalScore,
        maxPossibleScore,
        passScore: sub.exam.passScore,
        isPassed: sub.isPassed,
        bossDefeated: sub.bossDefeated,
        status: sub.status,
        startedAt: sub.startedAt,
        submittedAt: sub.submittedAt,
        createdAt: sub.createdAt,
        answersCount: sub._count.answers,
      };
    });

    return NextResponse.json({
      submissions: mapped,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error: any) {
    console.error("Error fetching submissions:", error);
    return NextResponse.json({ error: "Failed to fetch submissions" }, { status: 500 });
  }
}
