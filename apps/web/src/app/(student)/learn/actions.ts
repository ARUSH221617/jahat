"use server";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { student, core, pathFor } from "./data";
import { schedule } from "./policy";
const field = (f: FormData, k: string, max = 1000) =>
  String(f.get(k) ?? "")
    .trim()
    .slice(0, max);

const PREF_ENUMS: Record<string, ReadonlySet<string>> = {
  theme: new Set(["system", "light", "dark"]),
  motion: new Set(["system", "reduce"]),
  fontSize: new Set(["sm", "md", "lg"]),
  soundEffects: new Set(["on", "off"]),
  notifications: new Set(["on", "off"]),
  chat: new Set(["auto", "manual"]),
  chatLastSeen: new Set(["everyone", "contacts", "nobody"]),
  chatPhoneVisibility: new Set(["everyone", "contacts", "nobody"]),
  chatDirectPrivacy: new Set(["everyone", "contacts", "nobody"]),
  chatGroupInvite: new Set(["everyone", "contacts", "nobody"]),
  chatReadReceipts: new Set(["on", "off"]),
  chatSound: new Set(["on", "off"]),
  chatPreview: new Set(["on", "off"]),
  chatEnterToSend: new Set(["on", "off"]),
  chatFontSize: new Set(["sm", "md", "lg"]),
  voice: new Set(["on", "off"]),
  aiLanguage: new Set(["fa-IR", "en-US", "auto"]),
  aiStyle: new Set(["concise", "detailed", "step_by_step"]),
};

const TEXT_PREFS: Record<string, number> = {
  grade: 60,
  goal: 120,
};

export type SaveState = {
  ok: boolean;
  savedAt?: string;
  message?: string;
  error?: string;
};

function refresh() {
  revalidatePath("/learn", "layout");
}

async function persistPreferences(f: FormData): Promise<SaveState> {
  try {
    const { id, prefs } = await student();
    const learningPreferences: Record<string, string> = { ...prefs };

    let name: string | undefined;
    if (f.has("name")) {
      const cleaned = field(f, "name", 60);
      if (!cleaned) {
        return { ok: false, error: "نام نمی‌تواند خالی باشد." };
      }
      name = cleaned;
    }

    for (const [key, maxLen] of Object.entries(TEXT_PREFS)) {
      if (f.has(key)) {
        learningPreferences[key] = field(f, key, maxLen);
      }
    }

    for (const [key, allowed] of Object.entries(PREF_ENUMS)) {
      if (f.has(key)) {
        const val = field(f, key, 40);
        if (!allowed.has(val)) {
          return { ok: false, error: "مقدار انتخاب‌شده نامعتبر است." };
        }
        learningPreferences[key] = val;
      }
    }

    await db.user.update({
      where: { id },
      data: { ...(name ? { name } : {}), learningPreferences },
    });
    refresh();
    return {
      ok: true,
      savedAt: new Date().toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      message: "تغییرات با موفقیت ذخیره شد.",
    };
  } catch {
    return {
      ok: false,
      error: "ذخیره تغییرات با خطا مواجه شد. لطفاً دوباره تلاش کنید.",
    };
  }
}

export async function savePreferences(
  _prevState: SaveState,
  f: FormData,
): Promise<SaveState> {
  return persistPreferences(f);
}

export async function save(f: FormData): Promise<void> {
  await persistPreferences(f);
}
export async function read(id: string) {
  const { id: userId } = await student();
  await db.notification.updateMany({
    where: { userId, id, read: false },
    data: { read: true },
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
