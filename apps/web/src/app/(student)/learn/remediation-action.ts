"use server";

import { z } from "zod";
import { AIClient } from "@/lib/ai/client";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { courses, student } from "./data";

const analysis = z.object({
  summary: z.string().min(1).max(1200),
  recommendedStudyTopics: z
    .array(
      z.object({
        topic: z.string().min(1).max(180),
        reason: z.string().min(1).max(600),
        suggestedReviewActions: z.string().min(1).max(600),
      }),
    )
    .max(6),
});

type RemediationState =
  | { status: "idle" | "unavailable" | "ineligible" | "limited" }
  | { status: "ready"; analysis: z.infer<typeof analysis> };

export async function suggestReview(
  submissionId: string,
): Promise<RemediationState> {
  const [{ id: userId }, owned] = await Promise.all([student(), courses()]);
  const submission = await db.examSubmission.findFirst({
    where: {
      id: submissionId,
      userId,
      exam: { courseId: { in: owned.map((course) => course.id) } },
      submittedAt: { not: null },
      status: { in: ["GRADED", "AUTO_GRADED"] },
      exitPenaltyApplied: false,
      answers: { some: { isCorrect: false } },
    },
    select: {
      examId: true,
      exam: { select: { title: true } },
      answers: {
        where: { isCorrect: { not: null } },
        orderBy: [{ isCorrect: "asc" }, { question: { order: "asc" } }],
        take: 30,
        select: {
          questionId: true,
          isCorrect: true,
          question: { select: { questionText: true } },
        },
      },
    },
  });
  if (!submission) return { status: "ineligible" };
  const baseUrl =
    process.env.AI_SERVICE_URL || process.env.NEXT_PUBLIC_AI_SERVICE_URL;
  if (!baseUrl) return { status: "unavailable" };
  const allowed = await rateLimit(
    `ratelimit:student-remediation:${userId}`,
    6,
    600,
  );
  if (!allowed.success) return { status: "limited" };

  try {
    const result = await new AIClient(baseUrl).analyzeExam(
      {
        examId: submission.examId,
        locale: "fa-IR",
        examDetails: { title: submission.exam.title },
        studentAnswers: submission.answers.map((answer) => ({
          questionId: answer.questionId,
          questionText: answer.question.questionText.slice(0, 1200),
          selectedOptionId: "",
          correctOptionId: "",
          isCorrect: answer.isCorrect === true,
        })),
      },
      AbortSignal.timeout(20_000),
    );
    const parsed = analysis.safeParse(result);
    return parsed.success
      ? { status: "ready", analysis: parsed.data }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
