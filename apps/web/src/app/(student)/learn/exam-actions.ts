"use server";
import { student, eligible, core } from "./data";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
export async function begin(id: string) {
  const exam = await eligible(id);
  if (!exam._count.questions) throw Error("Empty assessment");
  await core("exams/" + exam.id + "/start", {});
  revalidatePath("/learn", "layout");
}
export async function leave(
  id: string,
  eventId?: string,
): Promise<{ exitCount?: number; zeroed?: boolean }> {
  if (!/^[\w-]+$/.test(id)) throw Error("Invalid attempt");
  const safeEventId =
    eventId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      eventId,
    )
      ? eventId
      : crypto.randomUUID();
  const res = await core<{ exitCount?: number; zeroed?: boolean } | void>(
    "exams/submissions/" + id + "/exits",
    {
      eventId: safeEventId,
      occurredAt: new Date().toISOString(),
    },
  );
  if (res && typeof res === "object" && typeof res.exitCount === "number") {
    return {
      exitCount: res.exitCount,
      zeroed: Boolean(res.zeroed ?? res.exitCount > 3),
    };
  }
  const { id: userId } = await student();
  const sub = await db.examSubmission.findFirst({
    where: { id, userId },
    select: {
      exitPenaltyApplied: true,
      _count: { select: { exitEvents: true } },
    },
  });
  if (!sub) return {};
  const exitCount = sub._count.exitEvents;
  return {
    exitCount,
    zeroed: sub.exitPenaltyApplied || exitCount > 3,
  };
}
async function attempt(id: string) {
  const { id: userId } = await student();
  return db.examSubmission.findFirstOrThrow({
    where: { id, userId, submittedAt: null },
    include: { exam: { select: { durationMin: true } } },
  });
}
function expired(a: Awaited<ReturnType<typeof attempt>>) {
  return (
    a.exam.durationMin > 0 &&
    Date.now() >= a.startedAt.getTime() + a.exam.durationMin * 60000
  );
}
export async function draft(id: string, questionId: string, value: string) {
  const a = await attempt(id);
  if (expired(a) || typeof value !== "string" || value.length > 8000)
    return false;
  return db.$transaction(async (tx) => {
    const locked = await tx.examSubmission.updateMany({
      where: { id, userId: a.userId, submittedAt: null },
      data: { updatedAt: new Date() },
    });
    if (!locked.count || expired(a)) return false;
    await tx.examQuestion.findFirstOrThrow({
      where: { id: questionId, examId: a.examId },
    });
    await tx.questionAnswer.upsert({
      where: { submissionId_questionId: { submissionId: id, questionId } },
      create: { submissionId: id, questionId, answerText: value },
      update: { answerText: value },
    });
    return true;
  });
}
export async function finish(id: string, automatic: boolean, f: FormData) {
  const { id: userId } = await student();
  const a = await db.examSubmission.findFirstOrThrow({
    where: { id, userId },
    include: { exam: { select: { durationMin: true } } },
  });
  const resultPath = "/learn/exam/result/" + id;
  if (a.submittedAt) return { resultPath };
  if (automatic && !expired(a)) {
    return {
      wait: Math.max(
        1,
        Math.ceil(
          (a.startedAt.getTime() + a.exam.durationMin * 60000 - Date.now()) /
            1000,
        ),
      ),
    };
  }
  const questions = await db.examQuestion.findMany({
    where: { examId: a.examId },
    select: {
      id: true,
      answers: {
        where: { submissionId: id },
        select: { uploadedFileUrl: true },
      },
    },
  });
  const answers = questions.map((q) => ({
    questionId: q.id,
    uploadedFileUrl: q.answers[0]?.uploadedFileUrl || undefined,
    answer: String(f.get(q.id) ?? "").slice(0, 8000),
  }));
  await core("exams/" + a.examId + "/submit", {
    submissionId: id,
    answers: expired(a) ? [] : answers,
  });
  return { resultPath };
}
