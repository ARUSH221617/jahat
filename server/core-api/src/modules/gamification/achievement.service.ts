import { Achievement, AchievementConditionType, UserAchievement } from '@prisma/client';
import { prisma } from '../../database/index.js';

export interface UserAchievementMetrics {
  lessonsCompleted: number;
  examsCompleted: number;
  bossesDefeated: number;
  streakDays: number;
  studyMinutes: number;
  perfectScores: number;
  leaderboardRank: number | null;
}

export interface UnlockedAchievementResult {
  achievement: Achievement;
  unlockedAt: Date;
}

export interface AchievementEvaluationResult {
  metrics: UserAchievementMetrics;
  newlyUnlocked: UnlockedAchievementResult[];
  unlockedAchievements: string[];
  totalXpAwarded: number;
  totalGemsAwarded: number;
}

export type UserAchievementWithAchievement = UserAchievement & {
  achievement: Achievement;
};

/**
 * Computes the live learning metrics used by the achievement engine.
 *
 * Study minutes are derived from the accumulated watch time stored on
 * LessonProgress (seconds). Leaderboard rank is an approximate XP ranking
 * across all pet states, which is enough for threshold based badges.
 */
export async function computeUserAchievementMetrics(
  userId: string
): Promise<UserAchievementMetrics> {
  const [lessonsCompleted, examsCompleted, bossesDefeated, perfectScores, watchTime, pet] =
    await Promise.all([
      prisma.lessonProgress.count({ where: { userId, completed: true } }),
      prisma.examSubmission.count({ where: { userId } }),
      prisma.examSubmission.count({ where: { userId, bossDefeated: true } }),
      prisma.examSubmission.count({
        where: { userId, totalScore: { gte: 100 } },
      }),
      prisma.lessonProgress.aggregate({
        where: { userId },
        _sum: { currentTime: true },
      }),
      prisma.petState.findUnique({ where: { userId } }),
    ]);

  const studyMinutes = Math.floor((watchTime._sum.currentTime ?? 0) / 60);

  let leaderboardRank: number | null = null;
  if (pet) {
    const ahead = await prisma.petState.count({
      where: { currentXp: { gt: pet.currentXp } },
    });
    leaderboardRank = ahead + 1;
  }

  return {
    lessonsCompleted,
    examsCompleted,
    bossesDefeated,
    streakDays: pet?.streakDays ?? 0,
    studyMinutes,
    perfectScores,
    leaderboardRank,
  };
}

/**
 * Returns true when the achievement threshold is satisfied by the metrics.
 * MANUAL achievements are never auto-unlocked and require an admin grant.
 */
export function isAchievementConditionMet(
  achievement: Pick<Achievement, 'conditionType' | 'conditionValue'>,
  metrics: UserAchievementMetrics
): boolean {
  const threshold = achievement.conditionValue;

  switch (achievement.conditionType) {
    case AchievementConditionType.LESSONS_COMPLETED:
      return metrics.lessonsCompleted >= threshold;
    case AchievementConditionType.EXAMS_COMPLETED:
      return metrics.examsCompleted >= threshold;
    case AchievementConditionType.BOSSES_DEFEATED:
      return metrics.bossesDefeated >= threshold;
    case AchievementConditionType.STREAK_DAYS:
      return metrics.streakDays >= threshold;
    case AchievementConditionType.STUDY_MINUTES:
      return metrics.studyMinutes >= threshold;
    case AchievementConditionType.PERFECT_SCORE:
      return metrics.perfectScores >= threshold;
    case AchievementConditionType.LEADERBOARD_RANK:
      return metrics.leaderboardRank !== null && metrics.leaderboardRank <= threshold;
    case AchievementConditionType.MANUAL:
    default:
      return false;
  }
}

export interface GrantRewardsInput {
  userId: string;
  xpReward: number;
  gemsReward: number;
}

/**
 * The single XP/gem grant in the codebase (upserts petState). Roadmap node
 * completion calls it on the transition into COMPLETED only (R12); do not
 * add a second implementation elsewhere.
 */
export async function grantRewards({ userId, xpReward, gemsReward }: GrantRewardsInput) {
  if (xpReward <= 0 && gemsReward <= 0) return;

  await prisma.petState.upsert({
    where: { userId },
    create: {
      userId,
      currentXp: Math.max(0, xpReward),
      gems: Math.max(0, gemsReward),
      level: Math.floor(Math.max(0, xpReward) / 200) + 1,
      lastActiveDate: new Date(),
    },
    update: {
      currentXp: { increment: Math.max(0, xpReward) },
      gems: { increment: Math.max(0, gemsReward) },
      lastActiveDate: new Date(),
    },
  });
}

async function readUnlockedCodes(userId: string): Promise<string[]> {
  const unlocked = await prisma.userAchievement.findMany({
    where: { userId },
    include: { achievement: { select: { code: true } } },
    orderBy: { unlockedAt: 'asc' },
  });

  return unlocked.map((item) => item.achievement.code);
}

/**
 * Evaluates every active achievement for a user and unlocks all achievements
 * whose condition threshold is now met, awarding XP and gems atomically.
 */
export async function evaluateAndUnlockForUser(
  userId: string
): Promise<AchievementEvaluationResult> {
  const [achievements, existing, metrics] = await Promise.all([
    prisma.achievement.findMany({
      where: { isActive: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true },
    }),
    computeUserAchievementMetrics(userId),
  ]);

  const unlockedIds = new Set(existing.map((item) => item.achievementId));
  const candidates = achievements.filter(
    (achievement) =>
      !unlockedIds.has(achievement.id) &&
      isAchievementConditionMet(achievement, metrics)
  );

  if (candidates.length === 0) {
    return {
      metrics,
      newlyUnlocked: [],
      unlockedAchievements: await readUnlockedCodes(userId),
      totalXpAwarded: 0,
      totalGemsAwarded: 0,
    };
  }

  const totalXpAwarded = candidates.reduce((sum, item) => sum + item.xpReward, 0);
  const totalGemsAwarded = candidates.reduce((sum, item) => sum + item.gemsReward, 0);

  await prisma.$transaction(async (tx) => {
    await tx.userAchievement.createMany({
      data: candidates.map((achievement) => ({
        userId,
        achievementId: achievement.id,
      })),
      skipDuplicates: true,
    });

    if (totalXpAwarded > 0 || totalGemsAwarded > 0) {
      await tx.petState.upsert({
        where: { userId },
        create: {
          userId,
          currentXp: Math.max(0, totalXpAwarded),
          gems: Math.max(0, totalGemsAwarded),
          level: Math.floor(Math.max(0, totalXpAwarded) / 200) + 1,
          lastActiveDate: new Date(),
        },
        update: {
          currentXp: { increment: Math.max(0, totalXpAwarded) },
          gems: { increment: Math.max(0, totalGemsAwarded) },
          lastActiveDate: new Date(),
        },
      });
    }
  });

  const now = new Date();
  const newlyUnlocked: UnlockedAchievementResult[] = candidates.map(
    (achievement) => ({ achievement, unlockedAt: now })
  );

  return {
    metrics,
    newlyUnlocked,
    unlockedAchievements: await readUnlockedCodes(userId),
    totalXpAwarded,
    totalGemsAwarded,
  };
}

/**
 * Grants an achievement manually (by database id or stable code).
 * Returns `alreadyUnlocked: true` when the user already owns it.
 */
export async function grantAchievementToUser(
  userId: string,
  achievementIdOrCode: string
): Promise<{
  achievement: Achievement;
  alreadyUnlocked: boolean;
  totalXpAwarded: number;
  totalGemsAwarded: number;
}> {
  const achievement = await prisma.achievement.findFirst({
    where: {
      OR: [{ id: achievementIdOrCode }, { code: achievementIdOrCode.toUpperCase() }],
    },
  });

  if (!achievement) {
    throw new Error('ACHIEVEMENT_NOT_FOUND');
  }

  const existing = await prisma.userAchievement.findUnique({
    where: {
      userId_achievementId: { userId, achievementId: achievement.id },
    },
  });

  if (existing) {
    return {
      achievement,
      alreadyUnlocked: true,
      totalXpAwarded: 0,
      totalGemsAwarded: 0,
    };
  }

  await grantRewards({
    userId,
    xpReward: achievement.xpReward,
    gemsReward: achievement.gemsReward,
  });

  await prisma.userAchievement.create({
    data: { userId, achievementId: achievement.id },
  });

  return {
    achievement,
    alreadyUnlocked: false,
    totalXpAwarded: achievement.xpReward,
    totalGemsAwarded: achievement.gemsReward,
  };
}
