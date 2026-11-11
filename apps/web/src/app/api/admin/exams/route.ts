import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { z } from "zod";

const questionInputSchema = z.object({
  id: z.string().optional(),
  questionText: z.string().min(1, "متن سوال الزامی است"),
  mediaUrl: z.string().nullable().optional(),
  type: z.enum(["TRUE_FALSE", "MULTIPLE_CHOICE", "SHORT_ANSWER", "DESCRIPTIVE"]).default("MULTIPLE_CHOICE"),
  submissionType: z.enum(["IN_APP_INPUT", "PAPER_UPLOAD"]).default("IN_APP_INPUT"),
  options: z.any().optional(),
  correctAnswer: z.string().nullable().optional(),
  rubric: z.string().nullable().optional(),
  score: z.number().min(0).default(1),
  damagePoints: z.number().int().min(0).default(20),
  order: z.number().int().default(0),
});

const examCreateSchema = z.object({
  courseId: z.string().min(1, "انتخاب دوره الزامی است"),
  title: z.string().min(2, "عنوان آزمون الزامی است"),
  description: z.string().nullable().optional(),
  type: z.enum(["MINI_EXAM", "CHAPTER_EXAM", "BOSS_BATTLE", "FINAL_EXAM"]).default("CHAPTER_EXAM"),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  isRandomDiff: z.boolean().default(false),
  bossType: z.enum(["MATH_GOLEM", "SHADOW_ALGEBRA", "VECTOR_DRAGON", "CHRONO_TITAN", "LOGIC_BEAST"]).nullable().optional(),
  isRandomBoss: z.boolean().default(false),
  durationMin: z.number().int().min(1).default(30),
  passScore: z.number().min(0).default(50),
  xpReward: z.number().int().min(0).default(100),
  questions: z.array(questionInputSchema).optional().default([]),
});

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
    const search = searchParams.get("search") || "";
    const courseId = searchParams.get("courseId") || "";
    const type = searchParams.get("type") || "";
    const difficulty = searchParams.get("difficulty") || "";

    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }
    if (courseId && courseId !== "all") {
      where.courseId = courseId;
    }
    if (type && type !== "all") {
      where.type = type;
    }
    if (difficulty && difficulty !== "all") {
      where.difficulty = difficulty;
    }

    const [exams, totalCount] = await Promise.all([
      db.exam.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          course: {
            include: {
              product: {
                select: { title: true, thumbnail: true },
              },
            },
          },
          _count: {
            select: {
              questions: true,
              submissions: true,
            },
          },
        },
      }),
      db.exam.count({ where }),
    ]);

    const mappedExams = exams.map((exam) => ({
      id: exam.id,
      courseId: exam.courseId,
      courseTitle: exam.course?.product?.title || "بدون عنوان",
      courseThumbnail: exam.course?.product?.thumbnail || null,
      title: exam.title,
      description: exam.description,
      type: exam.type,
      difficulty: exam.difficulty,
      isRandomDiff: exam.isRandomDiff,
      bossType: exam.bossType,
      isRandomBoss: exam.isRandomBoss,
      durationMin: exam.durationMin,
      passScore: exam.passScore,
      xpReward: exam.xpReward,
      questionsCount: exam._count.questions,
      submissionsCount: exam._count.submissions,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt,
    }));

    return NextResponse.json({
      exams: mappedExams,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error: any) {
    console.error("Error fetching exams:", error);
    return NextResponse.json({ error: "Failed to fetch exams" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = examCreateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "داده‌های ورودی معتبر نیستند", details: result.error.format() },
        { status: 400 }
      );
    }

    const {
      courseId,
      title,
      description,
      type,
      difficulty,
      isRandomDiff,
      bossType,
      isRandomBoss,
      durationMin,
      passScore,
      xpReward,
      questions,
    } = result.data;

    const createdExam = await db.exam.create({
      data: {
        courseId,
        title,
        description: description || null,
        type,
        difficulty,
        isRandomDiff,
        bossType: bossType || null,
        isRandomBoss,
        durationMin,
        passScore,
        xpReward,
        questions: {
          create: (questions || []).map((q, idx) => ({
            questionText: q.questionText,
            mediaUrl: q.mediaUrl || null,
            type: q.type,
            submissionType: q.submissionType,
            options: q.options ? JSON.parse(JSON.stringify(q.options)) : undefined,
            correctAnswer: q.correctAnswer || null,
            rubric: q.rubric || null,
            score: q.score,
            damagePoints: q.damagePoints,
            order: q.order !== undefined ? q.order : idx,
          })),
        },
      },
      include: {
        questions: {
          orderBy: { order: "asc" },
        },
        course: {
          include: {
            product: true,
          },
        },
      },
    });

    return NextResponse.json(createdExam, { status: 201 });
  } catch (error: any) {
    console.error("Error creating exam:", error);
    return NextResponse.json({ error: "Failed to create exam", message: error?.message }, { status: 500 });
  }
}
