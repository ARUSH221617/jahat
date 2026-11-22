import { prisma } from '../../database/index.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { evaluateAndUnlockForUser, grantAchievementToUser, } from './achievement.service.js';
function buildAchievementCatalog(achievements, unlockedAtByAchievementId) {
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
function isSameCalendarDay(a, b) {
    return (a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate());
}
export const gamificationRoutes = async (fastify) => {
    // Get student gamification profile
    fastify.get('/profile', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'Get student gamification profile',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        const [completedLessons, submissions, petState, userAchievements, activeAchievements] = await Promise.all([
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
        const totalXp = Math.max(350, completedLessons * 50 +
            Math.round(examScoreSum) +
            totalDefeatedBosses * 150 +
            achievementXp);
        const currentLevel = Math.max(1, Math.floor(totalXp / 200) + 1);
        const levelMinXp = (currentLevel - 1) * 200;
        const levelMaxXp = currentLevel * 200;
        const coins = 200 + completedLessons * 15 + totalDefeatedBosses * 30;
        const gems = 20 + totalDefeatedBosses * 10 + (petState?.gems ?? 0);
        const streakDays = petState?.streakDays ?? 0;
        const isStreakActiveToday = petState?.lastActiveDate
            ? isSameCalendarDay(new Date(petState.lastActiveDate), new Date())
            : false;
        let leagueTier = 'BRONZE';
        if (totalXp >= 3000)
            leagueTier = 'MASTER';
        else if (totalXp >= 2000)
            leagueTier = 'DIAMOND';
        else if (totalXp >= 1200)
            leagueTier = 'PLATINUM';
        else if (totalXp >= 700)
            leagueTier = 'GOLD';
        else if (totalXp >= 300)
            leagueTier = 'SILVER';
        let rank = null;
        if (petState) {
            const ahead = await prisma.petState.count({
                where: { currentXp: { gt: petState.currentXp } },
            });
            rank = ahead + 1;
        }
        const unlockedAtByAchievementId = new Map(userAchievements.map((item) => [item.achievementId, item.unlockedAt]));
        const visibleAchievements = activeAchievements.filter((achievement) => achievement.isActive ||
            unlockedAtByAchievementId.has(achievement.id));
        const achievementCatalog = buildAchievementCatalog(visibleAchievements, unlockedAtByAchievementId);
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
    });
    // Get the achievements catalog with the current student's unlock status
    fastify.get('/achievements', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'List active achievements and unlock status for the student',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        const [allAchievements, userAchievements] = await Promise.all([
            prisma.achievement.findMany({
                orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
            }),
            prisma.userAchievement.findMany({
                where: { userId },
                select: { achievementId: true, unlockedAt: true },
            }),
        ]);
        const unlockedAtByAchievementId = new Map(userAchievements.map((item) => [item.achievementId, item.unlockedAt]));
        const visibleAchievements = allAchievements.filter((achievement) => achievement.isActive || unlockedAtByAchievementId.has(achievement.id));
        return {
            achievements: buildAchievementCatalog(visibleAchievements, unlockedAtByAchievementId),
        };
    });
    // Evaluate achievement conditions, unlock newly earned badges and award rewards
    fastify.post('/achievements/check', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'Evaluate and unlock newly earned achievements',
        },
    }, async (request) => {
        const userId = request.authUser.id;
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
    });
    // Manually grant an achievement to a user (admin / support tooling)
    fastify.post('/achievements/grant', {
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
    }, async (request, reply) => {
        const { userId, achievement } = request.body || {};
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
        }
        catch (error) {
            if (error instanceof Error && error.message === 'ACHIEVEMENT_NOT_FOUND') {
                return reply.status(404).send({ error: 'Achievement not found' });
            }
            throw error;
        }
    });
    // Get student virtual pet companion state
    fastify.get('/pet', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'Get student virtual pet companion state',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        const pet = {
            id: `pet_${userId}`,
            name: 'جهت‌یار',
            stage: 'TEEN',
            mood: 'HAPPY',
            level: 3,
            currentXp: 280,
            requiredXpForNextStage: 600,
            hungerLevel: 25,
            energy: 85,
            activeSkin: 'cyber_gold',
            activeHat: 'wizard_hat',
            lastInteractedAt: new Date().toISOString(),
        };
        return {
            ...pet,
            pet,
        };
    });
    // Interact with virtual pet companion
    fastify.post('/pet/interact', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'Interact with virtual pet companion',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        const body = request.body || {};
        const { action = 'INTERACT', newMood, bonusXp, skin, hat, intensity = 1 } = body;
        const xpEarned = bonusXp ?? intensity * 10;
        const energy = action === 'FEED' || action === 'SLEEP' ? 95 : 85;
        const pet = {
            id: `pet_${userId}`,
            name: 'جهت‌یار',
            stage: 'TEEN',
            mood: newMood || 'HAPPY',
            level: 3,
            currentXp: 280 + xpEarned,
            requiredXpForNextStage: 600,
            hungerLevel: action === 'FEED' ? 10 : 25,
            energy,
            activeSkin: skin || 'cyber_gold',
            activeHat: hat || 'wizard_hat',
            lastInteractedAt: new Date().toISOString(),
        };
        return {
            success: true,
            action,
            pet,
            xpEarned,
            xpGained: xpEarned,
            newEnergy: energy,
            message: 'جهت‌یار از تعامل با شما انرژی گرفت!',
        };
    });
    // POST /api/v1/gamification/boss/battle
    fastify.post('/boss/battle', {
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
    }, async (request, reply) => {
        const userId = request.authUser.id;
        const { bossKey, nodeId, answers = [] } = request.body || {};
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
    });
};
