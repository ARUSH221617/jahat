import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { z } from "zod";

const questionUpdateItemSchema = z.object({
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

const examUpdateSchema = z.object({
  courseId: z.string().min(1, "انتخاب دوره الزامی است").optional(),
  title: z.string().min(2, "عنوان آزمون الزامی است").optional(),
  description: z.string().nullable().optional(),
  type: z.enum(["MINI_EXAM", "CHAPTER_EXAM", "BOSS_BATTLE", "FINAL_EXAM"]).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  isRandomDiff: z.boolean().optional(),
  bossType: z.enum(["MATH_GOLEM", "SHADOW_ALGEBRA", "VECTOR_DRAGON", "CHRONO_TITAN", "LOGIC_BEAST"]).nullable().optional(),
  isRandomBoss: z.boolean().optional(),
  durationMin: z.number().int().min(1).optional(),
  passScore: z.number().min(0).optional(),
  xpReward: z.number().int().min(0).optional(),
  questions: z.array(questionUpdateItemSchema).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const exam = await db.exam.findUnique({
      where: { id },
      include: {
        course: {
          include: {
            product: true,
          },
        },
        questions: {
          orderBy: { order: "asc" },
        },
        _count: {
          select: {
            submissions: true,
          },
        },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: "آزمون پیدا نشد" }, { status: 404 });
    }

    return NextResponse.json(exam);
  } catch (error: any) {
    console.error("Error fetching exam:", error);
    return NextResponse.json({ error: "خطا در دریافت آزمون" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = examUpdateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "داده‌های ارسالی معتبر نیستند", details: result.error.format() },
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

    const existing = await db.exam.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "آزمون یافت نشد" }, { status: 404 });
    }

    const updatedExam = await db.$transaction(async (tx) => {
      // Update main exam data
      const updated = await tx.exam.update({
        where: { id },
        data: {
          courseId: courseId ?? undefined,
          title: title ?? undefined,
          description: description !== undefined ? description : undefined,
          type: type ?? undefined,
          difficulty: difficulty ?? undefined,
          isRandomDiff: isRandomDiff !== undefined ? isRandomDiff : undefined,
          bossType: bossType !== undefined ? bossType : undefined,
          isRandomBoss: isRandomBoss !== undefined ? isRandomBoss : undefined,
          durationMin: durationMin ?? undefined,
          passScore: passScore ?? undefined,
          xpReward: xpReward ?? undefined,
        },
      });

      // Update questions if provided
      if (questions !== undefined) {
        // Find existing question IDs
        const existingQuestions = await tx.examQuestion.findMany({
          where: { examId: id },
          select: { id: true },
        });
        const existingIds = new Set(existingQuestions.map((q) => q.id));
        const incomingIds = new Set(questions.filter((q) => q.id).map((q) => q.id as string));

        // Delete removed questions
        const toDelete = [...existingIds].filter((qId) => !incomingIds.has(qId));
        if (toDelete.length > 0) {
          await tx.examQuestion.deleteMany({
            where: { id: { in: toDelete } },
          });
        }

        // Upsert or Create questions
        for (let idx = 0; idx < questions.length; idx++) {
          const q = questions[idx];
          const order = q.order !== undefined ? q.order : idx;
          const optionsData = q.options ? JSON.parse(JSON.stringify(q.options)) : undefined;

          if (q.id && existingIds.has(q.id)) {
            await tx.examQuestion.update({
              where: { id: q.id },
              data: {
                questionText: q.questionText,
                mediaUrl: q.mediaUrl || null,
                type: q.type,
                submissionType: q.submissionType,
                options: optionsData,
                correctAnswer: q.correctAnswer || null,
                rubric: q.rubric || null,
                score: q.score,
                damagePoints: q.damagePoints,
                order,
              },
            });
          } else {
            await tx.examQuestion.create({
              data: {
                examId: id,
                questionText: q.questionText,
                mediaUrl: q.mediaUrl || null,
                type: q.type,
                submissionType: q.submissionType,
                options: optionsData,
                correctAnswer: q.correctAnswer || null,
                rubric: q.rubric || null,
                score: q.score,
                damagePoints: q.damagePoints,
                order,
              },
            });
          }
        }
      }

      return updated;
    });

    const fullExam = await db.exam.findUnique({
      where: { id: updatedExam.id },
      include: {
        questions: { orderBy: { order: "asc" } },
        course: { include: { product: true } },
      },
    });

    return NextResponse.json(fullExam);
  } catch (error: any) {
    console.error("Error updating exam:", error);
    return NextResponse.json({ error: "خطا در ویرایش آزمون", message: error?.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const exam = await db.exam.findUnique({ where: { id } });
    if (!exam) {
      return NextResponse.json({ error: "آزمون پیدا نشد" }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      // Cascade delete submissions, question answers and questions
      const submissions = await tx.examSubmission.findMany({
        where: { examId: id },
        select: { id: true },
      });
      const subIds = submissions.map((s) => s.id);
      if (subIds.length > 0) {
        await tx.questionAnswer.deleteMany({
          where: { submissionId: { in: subIds } },
        });
        await tx.examSubmission.deleteMany({
          where: { examId: id },
        });
      }

      await tx.examQuestion.deleteMany({
        where: { examId: id },
      });

      await tx.exam.delete({
        where: { id },
      });
    });

    return NextResponse.json({ message: "آزمون با موفقیت حذف شد" }, { status: 200 });
  } catch (error: any) {
    console.error("Error deleting exam:", error);
    return NextResponse.json({ error: "خطا در حذف آزمون", message: error?.message }, { status: 500 });
  }
}
