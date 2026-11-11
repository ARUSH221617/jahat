import { prisma } from '../../database/index.js';
import { authenticate } from '../../middleware/auth.js';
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
        const [completedLessons, submissions] = await Promise.all([
            prisma.lessonProgress.count({ where: { userId, completed: true } }),
            prisma.examSubmission.findMany({ where: { userId } }),
        ]);
        const totalDefeatedBosses = submissions.filter((s) => s.bossDefeated).length;
        const examScoreSum = submissions.reduce((acc, s) => acc + (s.totalScore || 0), 0);
        const totalXp = Math.max(350, completedLessons * 50 + Math.round(examScoreSum) + totalDefeatedBosses * 150);
        const currentLevel = Math.max(1, Math.floor(totalXp / 200) + 1);
        const levelMinXp = (currentLevel - 1) * 200;
        const levelMaxXp = currentLevel * 200;
        const coins = 200 + completedLessons * 15 + totalDefeatedBosses * 30;
        const gems = 20 + totalDefeatedBosses * 10;
        const streakDays = 7;
        const isStreakActiveToday = true;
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
        const unlockedAchievements = ['FIRST_EXAM', 'STREAK_7_DAYS', 'BOSS_SLAYER'];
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
            rank: 5,
            totalCompletedLessons: completedLessons,
            totalDefeatedBosses,
            unlockedAchievements,
            achievements: unlockedAchievements,
            lastActiveDate: new Date().toISOString(),
        };
    });
    // Get skill tree curriculum graph for course
    fastify.get('/skill-tree/:courseId', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'Get skill tree curriculum graph for course',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { courseId } = request.params;
        const userId = request.authUser.id;
        const course = await prisma.course.findFirst({
            where: {
                OR: [
                    { id: courseId },
                    { product: { slug: courseId } },
                ],
            },
        });
        const effectiveCourseId = course ? course.id : courseId;
        let roadmap = await prisma.roadmap.findFirst({
            where: {
                OR: [
                    { courseId: effectiveCourseId },
                    { id: effectiveCourseId },
                ],
            },
            include: {
                nodes: {
                    include: {
                        userProgress: {
                            where: { userId },
                        },
                    },
                    orderBy: { order: 'asc' },
                },
            },
        });
        if (!roadmap) {
            const userOrder = await prisma.order.findFirst({
                where: { userId, status: 'COMPLETED' },
                include: {
                    items: {
                        include: {
                            product: {
                                include: {
                                    courses: {
                                        include: {
                                            roadmap: {
                                                include: {
                                                    nodes: {
                                                        include: { userProgress: { where: { userId } } },
                                                        orderBy: { order: 'asc' },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });
            for (const item of userOrder?.items || []) {
                for (const c of item.product.courses) {
                    if (c.roadmap && c.roadmap.nodes.length > 0) {
                        roadmap = c.roadmap;
                        break;
                    }
                }
                if (roadmap)
                    break;
            }
            if (!roadmap) {
                roadmap = await prisma.roadmap.findFirst({
                    where: { isPublished: true },
                    include: {
                        nodes: {
                            include: {
                                userProgress: {
                                    where: { userId },
                                },
                            },
                            orderBy: { order: 'asc' },
                        },
                    },
                    orderBy: { createdAt: 'asc' },
                });
            }
        }
        let nodes = [];
        if (roadmap && roadmap.nodes.length > 0) {
            nodes = roadmap.nodes.map((n, idx) => {
                const prog = n.userProgress?.[0];
                const isCompleted = prog?.status === 'COMPLETED';
                const isUnlocked = idx === 0 ||
                    isCompleted ||
                    prog?.status === 'AVAILABLE' ||
                    prog?.status === 'IN_PROGRESS';
                return {
                    id: n.id,
                    title: n.title,
                    category: n.type || 'MATHEMATICS',
                    description: n.description || null,
                    isUnlocked,
                    isCompleted,
                    dependencies: n.requiredNodeId ? [n.requiredNodeId] : [],
                    x: n.positionX || 100 + (idx % 3) * 80,
                    y: n.positionY || 60 + Math.floor(idx / 3) * 70,
                    xpReward: n.xpReward || 100,
                    completedLessons: isCompleted ? 1 : 0,
                    totalLessons: 1,
                    icon: 'functions',
                    costCoins: 50,
                };
            });
        }
        const totalXpAvailable = nodes.reduce((sum, n) => sum + (n.xpReward || 0), 0);
        const unlockedNodesCount = nodes.filter((n) => n.isUnlocked).length;
        return {
            courseId,
            nodes,
            totalXpAvailable,
            unlockedNodesCount,
        };
    });
    // Unlock skill tree topic node
    fastify.post('/skill-tree/unlock', {
        preHandler: [authenticate],
        schema: {
            tags: ['Gamification'],
            summary: 'Unlock skill tree topic node',
        },
    }, async (request) => {
        const { nodeId, courseId } = request.body || {};
        return {
            success: true,
            nodeId: nodeId || 'node_unlocked',
            unlockedNodeId: nodeId || 'node_unlocked',
            courseId,
            isUnlocked: true,
            remainingCoins: 250,
            unlockedAt: new Date().toISOString(),
        };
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
