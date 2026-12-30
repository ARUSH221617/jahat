import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { z } from "zod";

const gradeSubmissionSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string(),
      scoreAwarded: z.number().min(0),
      isCorrect: z.boolean().nullable().optional(),
      instructorNote: z.string().nullable().optional(),
    })
  ),
  feedback: z.string().nullable().optional(),
  status: z.enum(["PENDING_REVIEW", "AUTO_GRADED", "GRADED"]).default("GRADED"),
  overridePassed: z.boolean().optional(),
  overrideBossDefeated: z.boolean().optional(),
});

export async function POST(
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
    const result = gradeSubmissionSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "داده‌های ارسالی برای تصحیح نامعتبر است", details: result.error.format() },
        { status: 400 }
      );
    }

    const { answers, feedback, status, overridePassed, overrideBossDefeated } = result.data;

    const submission = await db.examSubmission.findUnique({
      where: { id },
      include: {
        exam: {
          include: {
            questions: true,
          },
        },
        answers: true,
      },
    });

    if (!submission) {
      return NextResponse.json({ error: "پاسخنامه آزمون پیدا نشد" }, { status: 404 });
    }
    if (!submission.submittedAt || submission.exitPenaltyApplied) {
      return NextResponse.json({ error: "نمرهٔ این پاسخنامه قابل تغییر نیست." }, { status: 409 });
    }

    // Calculate total score awarded
    let totalScore = 0;
    const questionsMap = new Map(submission.exam.questions.map((q) => [q.id, q]));

    // Transaction to update QuestionAnswers and ExamSubmission
    const updated = await db.$transaction(async (tx) => {
      for (const ans of answers) {
        const question = questionsMap.get(ans.questionId);
        const maxScore = question ? question.score : 0;
        const awarded = Math.min(ans.scoreAwarded, maxScore >= 0 ? maxScore : ans.scoreAwarded);
        totalScore += awarded;

        // Determine isCorrect if not explicitly provided
        const isCorrect =
          ans.isCorrect !== undefined && ans.isCorrect !== null
            ? ans.isCorrect
            : maxScore > 0 ? awarded >= maxScore * 0.75 : awarded > 0;

        const existingAns = submission.answers.find((a) => a.questionId === ans.questionId);

        if (existingAns) {
          await tx.questionAnswer.update({
            where: { id: existingAns.id },
            data: {
              scoreAwarded: awarded,
              isCorrect,
              instructorNote: ans.instructorNote !== undefined ? ans.instructorNote : existingAns.instructorNote,
            },
          });
        } else {
          await tx.questionAnswer.create({
            data: {
              submissionId: id,
              questionId: ans.questionId,
              scoreAwarded: awarded,
              isCorrect,
              instructorNote: ans.instructorNote || null,
            },
          });
        }
      }

      const isPassed =
        overridePassed !== undefined
          ? overridePassed
          : totalScore >= submission.exam.passScore;

      const bossDefeated =
        overrideBossDefeated !== undefined
          ? overrideBossDefeated
          : isPassed;

      const updatedSub = await tx.examSubmission.update({
        where: { id },
        data: {
          totalScore,
          isPassed,
          bossDefeated,
          status,
          feedback: feedback !== undefined ? feedback : submission.feedback,
        },
        include: {
          user: {
            select: { id: true, name: true, mobile: true, avatar: true },
          },
          exam: {
            include: {
              course: {
                include: {
                  product: { select: { title: true, thumbnail: true } },
                },
              },
              questions: { orderBy: { order: "asc" } },
            },
          },
          answers: {
            include: { question: true },
          },
        },
      });

      return updatedSub;
    });

    return NextResponse.json({
      message: "نمرات با موفقیت ثبت شد",
      submission: updated,
    });
  } catch (error: any) {
    console.error("Error grading submission:", error);
    return NextResponse.json(
      { error: "خطا در ثبت نمرات و تصحیح آزمون", message: error?.message },
      { status: 500 }
    );
  }
}
