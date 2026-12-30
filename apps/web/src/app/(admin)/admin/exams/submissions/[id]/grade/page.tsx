import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { GradingCockpitClient } from "./GradingCockpitClient";

export const dynamic = "force-dynamic";

interface GradeSubmissionPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function GradeSubmissionPage({ params }: GradeSubmissionPageProps) {
  const { id } = await params;

  const submission = await db.examSubmission.findUnique({
    where: { id },
    include: {
      exitEvents: { orderBy: { receivedAt: "asc" } },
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
            orderBy: { order: "asc" },
          },
        },
      },
      answers: {
        include: {
          question: true,
        },
      },
    },
  });

  if (!submission) {
    notFound();
  }

  const formattedSubmission = {
    id: submission.id,
    examId: submission.examId,
    userId: submission.userId,
    assignedBoss: submission.assignedBoss,
    assignedDiff: submission.assignedDiff,
    totalScore: submission.totalScore,
    isPassed: submission.isPassed,
    bossDefeated: submission.bossDefeated,
    status: submission.status,
    feedback: submission.feedback,
    startedAt: submission.startedAt.toISOString(),
    submittedAt: submission.submittedAt ? submission.submittedAt.toISOString() : null,
    exitPenaltyApplied: submission.exitPenaltyApplied,
    exitEvents: submission.exitEvents.map((event) => ({
      eventId: event.eventId,
      occurredAt: event.occurredAt.toISOString(),
      receivedAt: event.receivedAt.toISOString(),
    })),
    user: {
      id: submission.user.id,
      name: submission.user.name,
      mobile: submission.user.mobile,
      avatar: submission.user.avatar,
    },
    exam: {
      id: submission.exam.id,
      title: submission.exam.title,
      description: submission.exam.description,
      type: submission.exam.type,
      difficulty: submission.exam.difficulty,
      bossType: submission.exam.bossType,
      passScore: submission.exam.passScore,
      xpReward: submission.exam.xpReward,
      course: submission.exam.course
        ? {
            product: {
              title: submission.exam.course.product?.title || "",
              thumbnail: submission.exam.course.product?.thumbnail || null,
            },
          }
        : undefined,
      questions: submission.exam.questions.map((q) => ({
        id: q.id,
        questionText: q.questionText,
        mediaUrl: q.mediaUrl,
        type: q.type,
        submissionType: q.submissionType,
        options: q.options,
        correctAnswer: q.correctAnswer,
        rubric: q.rubric,
        score: q.score,
        damagePoints: q.damagePoints,
        order: q.order,
      })),
    },
    answers: submission.answers.map((a) => ({
      id: a.id,
      questionId: a.questionId,
      answerText: a.answerText,
      selectedOption: a.selectedOption,
      uploadedFileUrl: a.uploadedFileUrl,
      scoreAwarded: a.scoreAwarded,
      isCorrect: a.isCorrect,
      instructorNote: a.instructorNote,
      question: {
        id: a.question.id,
        questionText: a.question.questionText,
        mediaUrl: a.question.mediaUrl,
        type: a.question.type,
        submissionType: a.question.submissionType,
        options: a.question.options,
        correctAnswer: a.question.correctAnswer,
        rubric: a.question.rubric,
        score: a.question.score,
        damagePoints: a.question.damagePoints,
        order: a.question.order,
      },
    })),
  };

  return (
    <div className="p-4 md:p-6">
      <GradingCockpitClient submission={formattedSubmission as any} />
    </div>
  );
}
