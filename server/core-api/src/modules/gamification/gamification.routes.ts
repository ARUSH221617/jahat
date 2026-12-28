import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { Achievement } from '@prisma/client';
import { prisma } from '../../database/index.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import {
  evaluateAndUnlockForUser,
  grantAchievementToUser,
} from './achievement.service.js';

interface AchievementCatalogItem {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  xpReward: number;
  gemsReward: number;
  conditionType: Achievement['conditionType'];
  conditionValue: number;
  order: number;
  isActive: boolean;
  isUnlocked: boolean;
  unlockedAt: string | null;
}

function buildAchievementCatalog(
  achievements: Achievement[],
  unlockedAtByAchievementId: Map<string, Date>
): AchievementCatalogItem[] {
  return achievements.map((achievement) => {
    const unlockedAt = unlockedAtByAchievementId.get(achievement.id) ?? null;
    return {
      id: achievement.id,
      code: achievement.code,
      title: achievement.title,
      description: achievement.description,
      icon: achievement.icon,
      color: achievement.color,
      xpReward: achievement.xpReward,
      gemsReward: achievement.gemsReward,
      conditionType: achievement.conditionType,
      conditionValue: achievement.conditionValue,
      order: achievement.order,
      isActive: achievement.isActive,
      isUnlocked: unlockedAt !== null,
      unlockedAt: unlockedAt ? unlockedAt.toISOString() : null,
    };
  });
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getPetStageAndNextXp(xp: number): {
  stage: 'EGG' | 'INFANT' | 'TEEN' | 'MASTER';
  requiredXpForNextStage: number;
} {
  if (xp >= 1500) return { stage: 'MASTER', requiredXpForNextStage: 5000 };
  if (xp >= 600) return { stage: 'TEEN', requiredXpForNextStage: 1500 };
  if (xp >= 150) return { stage: 'INFANT', requiredXpForNextStage: 600 };
  return { stage: 'EGG', requiredXpForNextStage: 150 };
}

export function getPetLevel(xp: number): number {
  return Math.floor(Math.max(0, xp) / 150) + 1;
}

function formatPetState(
  petState: {
    id: string;
    name: string;
    currentXp: number;
    lastActiveDate: Date | null;
    updatedAt: Date;
  },
  overrides: {
    mood?: string;
    hungerLevel?: number;
    energy?: number;
    activeSkin?: string;
    activeHat?: string;
  } = {}
) {
  const { stage, requiredXpForNextStage } = getPetStageAndNextXp(petState.currentXp);
  const level = getPetLevel(petState.currentXp);

  return {
    id: petState.id,
    name: petState.name || 'جهت‌یار',
    stage,
    mood: overrides.mood || 'HAPPY',
    level,
    currentXp: petState.currentXp,
    requiredXpForNextStage,
    hungerLevel: overrides.hungerLevel ?? 25,
    energy: overrides.energy ?? 85,
    activeSkin: overrides.activeSkin || 'cyber_gold',
    activeHat: overrides.activeHat || 'wizard_hat',
    lastInteractedAt: (
      petState.lastActiveDate ??
      petState.updatedAt ??
      new Date()
    ).toISOString(),
  };
}

export const gamificationRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Get student gamification profile
  fastify.get(
    '/profile',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'Get student gamification profile',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;

      const [completedLessons, submissions, petState, userAchievements, activeAchievements] =
        await Promise.all([
          prisma.lessonProgress.count({ where: { userId, completed: true } }),
          prisma.examSubmission.findMany({ where: { userId } }),
          prisma.petState.findUnique({ where: { userId } }),
          prisma.userAchievement.findMany({
            where: { userId },
            include: { achievement: true },
            orderBy: { unlockedAt: 'asc' },
          }),
          prisma.achievement.findMany({
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          }),
        ]);

      const totalDefeatedBosses = submissions.filter((s) => s.bossDefeated).length;
      const examScoreSum = submissions.reduce((acc, s) => acc + (s.totalScore || 0), 0);
      const achievementXp = petState?.currentXp ?? 0;
      const totalXp = Math.max(
        350,
        completedLessons * 50 +
          Math.round(examScoreSum) +
          totalDefeatedBosses * 150 +
          achievementXp
      );
      const currentLevel = Math.max(1, Math.floor(totalXp / 200) + 1);
      const levelMinXp = (currentLevel - 1) * 200;
      const levelMaxXp = currentLevel * 200;
      const coins = 200 + completedLessons * 15 + totalDefeatedBosses * 30;
      const gems = 20 + totalDefeatedBosses * 10 + (petState?.gems ?? 0);
      const streakDays = petState?.streakDays ?? 0;
      const isStreakActiveToday = petState?.lastActiveDate
        ? isSameCalendarDay(new Date(petState.lastActiveDate), new Date())
        : false;

      let leagueTier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'DIAMOND' | 'MASTER' = 'BRONZE';
      if (totalXp >= 3000) leagueTier = 'MASTER';
      else if (totalXp >= 2000) leagueTier = 'DIAMOND';
      else if (totalXp >= 1200) leagueTier = 'PLATINUM';
      else if (totalXp >= 700) leagueTier = 'GOLD';
      else if (totalXp >= 300) leagueTier = 'SILVER';

      let rank: number | null = null;
      if (petState) {
        const ahead = await prisma.petState.count({
          where: { currentXp: { gt: petState.currentXp } },
        });
        rank = ahead + 1;
      }

      const unlockedAtByAchievementId = new Map<string, Date>(
        userAchievements.map((item) => [item.achievementId, item.unlockedAt])
      );
      const visibleAchievements = activeAchievements.filter(
        (achievement) =>
          achievement.isActive ||
          unlockedAtByAchievementId.has(achievement.id)
      );
      const achievementCatalog = buildAchievementCatalog(
        visibleAchievements,
        unlockedAtByAchievementId
      );
      const unlockedAchievements = userAchievements.map((item) => item.achievement.code);

      return {
        totalXp,
        currentLevel,
        levelMinXp,
        levelMaxXp,
        streakDays,
        isStreakActiveToday,
        gems,
        coins,
        leagueTier,
        rank,
        totalCompletedLessons: completedLessons,
        totalDefeatedBosses,
        unlockedAchievements,
        achievements: unlockedAchievements,
        achievementCatalog,
        lastActiveDate: (petState?.lastActiveDate ?? new Date()).toISOString(),
      };
    }
  );

  // Get the achievements catalog with the current student's unlock status
  fastify.get(
    '/achievements',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'List active achievements and unlock status for the student',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;

      const [allAchievements, userAchievements] = await Promise.all([
        prisma.achievement.findMany({
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.userAchievement.findMany({
          where: { userId },
          select: { achievementId: true, unlockedAt: true },
        }),
      ]);

      const unlockedAtByAchievementId = new Map<string, Date>(
        userAchievements.map((item) => [item.achievementId, item.unlockedAt])
      );

      const visibleAchievements = allAchievements.filter(
        (achievement) =>
          achievement.isActive || unlockedAtByAchievementId.has(achievement.id)
      );

      return {
        achievements: buildAchievementCatalog(
          visibleAchievements,
          unlockedAtByAchievementId
        ),
      };
    }
  );

  // Evaluate achievement conditions, unlock newly earned badges and award rewards
  fastify.post(
    '/achievements/check',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'Evaluate and unlock newly earned achievements',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const result = await evaluateAndUnlockForUser(userId);

      return {
        success: true,
        metrics: result.metrics,
        newlyUnlocked: result.newlyUnlocked.map((item) => ({
          id: item.achievement.id,
          code: item.achievement.code,
          title: item.achievement.title,
          description: item.achievement.description,
          icon: item.achievement.icon,
          color: item.achievement.color,
          xpReward: item.achievement.xpReward,
          gemsReward: item.achievement.gemsReward,
          unlockedAt: item.unlockedAt.toISOString(),
        })),
        unlockedAchievements: result.unlockedAchievements,
        totalXpAwarded: result.totalXpAwarded,
        totalGemsAwarded: result.totalGemsAwarded,
      };
    }
  );

  // Manually grant an achievement to a user (admin / support tooling)
  fastify.post(
    '/achievements/grant',
    {
      preHandler: [authenticate, requireRoles('ADMIN')],
      schema: {
        tags: ['Gamification'],
        summary: 'Grant an achievement to a user manually',
        body: {
          type: 'object',
          required: ['userId', 'achievement'],
          properties: {
            userId: { type: 'string' },
            achievement: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { userId, achievement } = (request.body as any) || {};

      try {
        const result = await grantAchievementToUser(userId, achievement);
        return {
          success: true,
          alreadyUnlocked: result.alreadyUnlocked,
          achievement: {
            id: result.achievement.id,
            code: result.achievement.code,
            title: result.achievement.title,
          },
          totalXpAwarded: result.totalXpAwarded,
          totalGemsAwarded: result.totalGemsAwarded,
        };
      } catch (error) {
        if (error instanceof Error && error.message === 'ACHIEVEMENT_NOT_FOUND') {
          return reply.status(404).send({ error: 'Achievement not found' });
        }
        throw error;
      }
    }
  );

  // Get gamification leaderboard (weekly or all_time)
  fastify.get(
    '/leaderboard',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'Get student gamification leaderboard',
        querystring: {
          type: 'object',
          properties: {
            period: { type: 'string', enum: ['weekly', 'all_time'], default: 'weekly' },
            limit: { type: 'number', default: 20 },
          },
        },
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const { period = 'weekly', limit = 20 } = (request.query as {
        period?: string;
        limit?: number;
      }) || {};

      const normalizedPeriod = period === 'all_time' ? 'all_time' : 'weekly';
      const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));

      const allPetStates = await prisma.petState.findMany({
        orderBy: [{ currentXp: 'desc' }, { streakDays: 'desc' }, { updatedAt: 'asc' }],
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          },
        },
      });

      let rankedSource = allPetStates;
      if (normalizedPeriod === 'weekly') {
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const weeklyActive = allPetStates.filter((row) => {
          const refDate = row.lastActiveDate ?? row.updatedAt;
          return refDate >= sevenDaysAgo;
        });
        if (weeklyActive.length >= 3) {
          rankedSource = weeklyActive;
        } else if (weeklyActive.length > 0) {
          const seen = new Set(weeklyActive.map((r) => r.userId));
          rankedSource = [
            ...weeklyActive,
            ...allPetStates.filter((r) => !seen.has(r.userId)),
          ];
        }
      }

      const myIndex = rankedSource.findIndex((row) => row.userId === userId);
      const myRank = myIndex >= 0 ? myIndex + 1 : null;

      const entries = rankedSource.slice(0, parsedLimit).map((row, idx) => ({
        rank: idx + 1,
        userId: row.userId,
        name: row.user?.name?.trim() || 'دانش‌آموز جهت',
        avatarUrl: row.user?.avatar ?? null,
        xp: row.currentXp,
        streak: row.streakDays,
        isMe: row.userId === userId,
      }));

      return {
        period: normalizedPeriod,
        entries,
        myRank,
      };
    }
  );

  // Get student virtual pet companion state
  fastify.get(
    '/pet',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'Get student virtual pet companion state',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const petState = await prisma.petState.upsert({
        where: { userId },
        create: {
          userId,
          name: 'جهت‌یار',
          level: 1,
          currentXp: 0,
          gems: 0,
          streakDays: 0,
          lastActiveDate: new Date(),
        },
        update: {},
      });

      const pet = formatPetState(petState);

      return {
        ...pet,
        pet,
      };
    }
  );

  // Interact with virtual pet companion
  fastify.post(
    '/pet/interact',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'Interact with virtual pet companion',
      },
    },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const body = (request.body as any) || {};
      const { action = 'INTERACT', newMood, bonusXp, skin, hat, intensity = 1, name } = body;
      const actionUpper = String(action).toUpperCase();
      const sanitizedName =
        typeof name === 'string' ? name.trim().slice(0, 24) : undefined;

      if (actionUpper === 'RENAME' && !sanitizedName) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: 'نام هدهد نمی‌تواند خالی باشد.',
        });
      }

      // Only the RENAME action may change the pet name; other actions ignore it.
      const renameTo = actionUpper === 'RENAME' ? sanitizedName : undefined;

      const xpEarned =
        actionUpper === 'MOOD' || actionUpper === 'CUSTOMIZE' || actionUpper === 'RENAME'
          ? 0
          : typeof bonusXp === 'number' && Number.isFinite(bonusXp) && bonusXp >= 0
            ? Math.min(Math.round(bonusXp), 100)
            : Math.max(1, Math.min(Math.round(Number(intensity) || 1), 10)) * 10;

      const energy = actionUpper === 'FEED' || actionUpper === 'SLEEP' ? 95 : 85;
      const hungerLevel = actionUpper === 'FEED' ? 10 : 25;

      const updatedPetState = await prisma.$transaction(async (tx) => {
        const upserted = await tx.petState.upsert({
          where: { userId },
          create: {
            userId,
            name: renameTo || 'جهت‌یار',
            level: getPetLevel(xpEarned),
            currentXp: xpEarned,
            gems: 0,
            streakDays: 0,
            lastActiveDate: new Date(),
          },
          update: {
            ...(xpEarned > 0 ? { currentXp: { increment: xpEarned } } : {}),
            ...(renameTo ? { name: renameTo } : {}),
            lastActiveDate: new Date(),
          },
        });

        const nextLevel = getPetLevel(upserted.currentXp);
        if (upserted.level !== nextLevel) {
          return tx.petState.update({
            where: { userId },
            data: { level: nextLevel },
          });
        }

        return upserted;
      });

      const pet = formatPetState(updatedPetState, {
        mood: newMood || 'HAPPY',
        hungerLevel,
        energy,
        activeSkin: skin || 'cyber_gold',
        activeHat: hat || 'wizard_hat',
      });

      return {
        success: true,
        action,
        pet,
        xpEarned,
        xpGained: xpEarned,
        newEnergy: energy,
        message: 'جهت‌یار از تعامل با شما انرژی گرفت!',
      };
    }
  );

  // POST /api/v1/gamification/boss/battle
  fastify.post(
    '/boss/battle',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Gamification'],
        summary: 'Submit Boss Battle encounter answers and calculate rewards',
        body: {
          type: 'object',
          required: ['bossKey'],
          properties: {
            bossKey: { type: 'string' },
            nodeId: { type: 'string' },
            answers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  questionId: { type: 'string' },
                  answer: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { bossKey, nodeId, answers = [] } = (request.body as any) || {};

      // Calculate score based on answers (default simulation: >= 75% passes)
      const totalQuestions = Math.max(1, answers.length);
      const correctCount = answers.length; // Simulated passed answers
      const score = Math.round((correctCount / totalQuestions) * 100);
      const bossDefeated = score >= 75;

      const earnedXp = bossDefeated ? 500 : 50;
      const earnedGems = bossDefeated ? 10 : 0;
      const damageDealt = bossDefeated ? 100 : score;

      // Update or create PetState in database
      const pet = await prisma.petState.upsert({
        where: { userId },
        create: {
          userId,
          currentXp: earnedXp,
          gems: earnedGems,
          level: Math.floor(earnedXp / 200) + 1,
          lastActiveDate: new Date(),
        },
        update: {
          currentXp: { increment: earnedXp },
          gems: { increment: earnedGems },
          lastActiveDate: new Date(),
        },
      });

      const petLeveledUp = pet.currentXp >= pet.level * 200;
      const newPetLevel = petLeveledUp ? pet.level + 1 : pet.level;

      if (petLeveledUp) {
        await prisma.petState.update({
          where: { userId },
          data: { level: newPetLevel },
        });
      }

      return {
        success: true,
        data: {
          bossKey,
          bossDefeated,
          damageDealt,
          score,
          earnedXp,
          earnedGems,
          petLeveledUp,
          newPetLevel,
        },
      };
    }
  );
};
