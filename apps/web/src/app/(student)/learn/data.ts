import { entitledOrder } from "@/lib/enrollment";
import { guestRegex } from "@/lib/constants";
import "server-only";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { coreApiFetch } from "@/lib/api";
import { redirect, notFound } from "next/navigation";

export const student = cache(async () => {
  const id = (await auth())?.user?.id;
  if (!id) redirect("/login?redirectUrl=/learn");
  const user = await db.user.findUnique({
    where: { id },
    select: { id: true, mobile: true, name: true, learningPreferences: true },
  });
  if (!user || guestRegex.test(user.mobile)) redirect("/login");
  return {
    ...user,
    prefs: (user.learningPreferences ?? {}) as Record<string, string>,
  };
});
export const courses = cache(async () => {
  const { id: userId } = await student();
  const select = { id: true, product: { select: { title: true, slug: true } } };
  const orders = await db.order.findMany({
    where: { userId, ...entitledOrder },
    select: {
      items: {
        select: {
          product: {
            select: {
              courses: { select },
              bundleItems: { select: { courses: { select } } },
            },
          },
        },
      },
    },
  });
  const all = orders.flatMap((o) =>
    o.items.flatMap(({ product: p }) => [
      ...p.courses,
      ...p.bundleItems.flatMap((b) => b.courses),
    ]),
  );
  return [...new Map(all.map((c) => [c.id, c])).values()];
});
export const owned = async (id: string) => {
  const course = (await courses()).find((c) => c.id === id);
  if (!course) notFound();
  return course;
};
export async function core<T>(path: string, body?: object) {
  const user = await student();
  if (!process.env.INTERNAL_SERVICE_KEY)
    throw Error("Missing Core API service key");
  return coreApiFetch<T>("/api/v1/" + path, {
    forwardAuth: false,
    headers: { "x-user-id": user.id },
    cache: "no-store",
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
}
export interface AchievementCatalogEntry {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  xpReward: number;
  gemsReward: number;
  isUnlocked: boolean;
  unlockedAt: string | null;
}

export const game = cache(() =>
  core<{
    totalXp: number;
    currentLevel: number;
    gems: number;
    coins?: number;
    streakDays: number;
    isStreakActiveToday?: boolean;
    leagueTier: string;
    rank?: number | null;
    levelMinXp: number;
    levelMaxXp: number;
    totalCompletedLessons?: number;
    totalDefeatedBosses?: number;
    unlockedAchievements?: string[];
    achievementCatalog: AchievementCatalogEntry[];
  }>("gamification/profile"),
);
export const pathFor = cache(async (id: string) => {
  await owned(id);
  const path = "courses/" + encodeURIComponent(id) + "/roadmap";
  try {
    const { roadmap } = await core<{
      roadmap: {
        title: string;
        nodes: {
          id: string;
          title: string;
          description: string | null;
          chapter?: { title: string };
          lessonId?: string;
          examId?: string;
          type: string;
          xpReward: number;
          unlockScore?: number;
        }[];
      };
    }>(path);
    const { progress } = await core<{
      progress: {
        nodesProgress: { nodeId: string; status: string; stars: number }[];
      };
    }>(path + "/progress");
    return {
      ...roadmap,
      nodes: roadmap.nodes.map((n) => ({
        ...n,
        state: progress.nodesProgress.find((p) => p.nodeId === n.id),
      })),
    };
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
});
export async function eligible(id: string) {
  const exam = await db.exam.findUnique({
    where: { id },
    include: { _count: { select: { questions: true } } },
  });
  if (!exam) notFound();
  const map = await pathFor(exam.courseId);
  const nodes = map?.nodes.filter((n) => n.examId === id);
  if (
    nodes?.length &&
    !nodes.some((n) => n.state && n.state.status !== "LOCKED")
  )
    notFound();
  return exam;
}
export const lesson = (slug: string, id?: string) =>
  "/dashboard/learn/" +
  encodeURIComponent(slug) +
  (id ? "?lesson=" + encodeURIComponent(id) : "");
