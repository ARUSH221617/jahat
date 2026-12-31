"use server";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { student, core, pathFor } from "./data";
import { schedule } from "./policy";
const field = (f: FormData, k: string, max = 1000) =>
  String(f.get(k) ?? "")
    .trim()
    .slice(0, max);
function refresh() {
  revalidatePath("/learn", "layout");
}
export async function save(f: FormData) {
  const { id, prefs } = await student();
  const name = field(f, "name", 60);
  const learningPreferences = { ...prefs };
  for (const key of ["grade", "goal", "theme", "voice", "chat", "motion"])
    if (f.has(key)) learningPreferences[key] = field(f, key, 120);
  await db.user.update({
    where: { id },
    data: { ...(name ? { name } : {}), learningPreferences },
  });
  refresh();
}
export async function read(id: string) {
  const { id: userId } = await student();
  await db.notification.updateMany({
    where: { userId, id, read: false },
    data: { read: true },
  });
  refresh();
}
export async function care(f: FormData) {
  const action = field(f, "action");
  if (!["RENAME", "FEED", "PLAY", "SLEEP"].includes(action))
    throw Error("Invalid action");
  await core("gamification/pet/interact", {
    action,
    name: field(f, "name", 24),
  });
  refresh();
}
export async function addCard(f: FormData) {
  const { id: userId } = await student();
  const id = field(f, "answer");
  if (id) {
    const a = await db.questionAnswer.findFirstOrThrow({
      where: {
        id,
        isCorrect: false,
        submission: {
          userId,
          submittedAt: { not: null },
          status: { not: "PENDING_REVIEW" },
        },
      },
      include: { question: true },
    });
    const { questionId } = a;
    const back = a.instructorNote || a.question.correctAnswer;
    if (!back) return;
    await db.reviewCard.upsert({
      where: { userId_questionId: { userId, questionId } },
      create: { userId, questionId, front: a.question.questionText, back },
      update: {},
    });
  } else {
    const front = field(f, "front"),
      back = field(f, "back");
    if (front && back)
      await db.reviewCard.create({ data: { userId, front, back } });
  }
  refresh();
}
export async function recall(id: string, revision: number, f: FormData) {
  const { id: userId } = await student(),
    now = new Date(),
    remembered = f.get("result") === "yes";
  await db.$transaction(async (tx) => {
    const where = { id, userId, revision, dueAt: { lte: now } };
    const card = await tx.reviewCard.findFirst({ where });
    if (!card) return;
    const result = await tx.reviewCard.updateMany({
      where,
      data: {
        ...schedule(card.box, remembered, now),
        revision: { increment: 1 },
      },
    });
    if (result.count)
      await tx.recall.create({ data: { cardId: id, remembered } });
  });
  refresh();
}
export async function complete(courseId: string, id: string) {
  const node = (await pathFor(courseId))?.nodes.find((n) => n.id === id);
  if (!node?.state || node.state.status === "LOCKED") throw Error("Locked");
  const { id: userId } = await student();
  if (
    node.lessonId &&
    !(await db.lessonProgress.count({
      where: { lessonId: node.lessonId, userId, completed: true },
    }))
  )
    throw Error("Incomplete lesson");
  if (
    node.examId &&
    !(await db.examSubmission.count({
      where: {
        examId: node.examId,
        userId,
        isPassed: true,
        submittedAt: { not: null },
      },
    }))
  )
    throw Error("Incomplete exam");
  if (!node.lessonId && !node.examId) throw Error("Missing activity");
  await core(
    "courses/" +
      encodeURIComponent(courseId) +
      "/roadmap/nodes/" +
      encodeURIComponent(id) +
      "/complete",
    {},
  );
  refresh();
}
