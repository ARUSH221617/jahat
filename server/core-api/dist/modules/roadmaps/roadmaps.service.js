import { prisma } from '../../database/index.js';
export const MILESTONE_PASS_THRESHOLD = 75.0; // >= 75% required to pass
export async function getCourseRoadmap(courseId, userId) {
    const roadmap = await prisma.roadmap.findFirst({
        where: { courseId },
        include: {
            nodes: {
                orderBy: { order: 'asc' },
                include: {
                    userProgress: userId
                        ? {
                            where: { userId },
                        }
                        : false,
                },
            },
        },
    });
    if (!roadmap) {
        return null;
    }
    // Map nodes with dynamic status calculation
    const nodes = roadmap.nodes.map((node, index) => {
        const userProg = node.userProgress?.[0];
        let status = userProg?.status || 'LOCKED';
        // First node is available by default
        if (index === 0 && status === 'LOCKED') {
            status = 'AVAILABLE';
        }
        return {
            id: node.id,
            title: node.title,
            description: node.description,
            type: node.type,
            order: node.order,
            posX: node.positionX,
            posY: node.positionY,
            xpReward: node.xpReward,
            gemsReward: node.gemsReward,
            requiredNodeId: node.requiredNodeId,
            status,
            stars: userProg?.stars || 0,
            score: userProg?.score || null,
        };
    });
    return {
        id: roadmap.id,
        courseId: roadmap.courseId,
        title: roadmap.title,
        nodes,
    };
}
export async function evaluateMilestone(userId, nodeId, score) {
    const node = await prisma.roadmapNode.findUnique({
        where: { id: nodeId },
        include: {
            roadmap: true,
            dependentNodes: true,
        },
    });
    if (!node) {
        throw new Error('NODE_NOT_FOUND');
    }
    const passed = score >= MILESTONE_PASS_THRESHOLD;
    let stars = 0;
    let status = 'FAILED';
    if (passed) {
        if (score >= 100) {
            stars = 3;
            status = 'MASTERED';
        }
        else if (score >= 90) {
            stars = 2;
            status = 'COMPLETED';
        }
        else {
            stars = 1;
            status = 'COMPLETED';
        }
    }
    const unlockedNodeIds = [];
    // Update progress in database
    if (passed) {
        await prisma.userNodeProgress.upsert({
            where: {
                userRoadmapId_nodeId: {
                    userRoadmapId: node.roadmapId,
                    nodeId: node.id,
                },
            },
            create: {
                userId,
                nodeId: node.id,
                userRoadmapId: node.roadmapId,
                status,
                score,
                stars,
                completedAt: new Date(),
            },
            update: {
                status,
                score,
                stars,
                completedAt: new Date(),
            },
        });
        // Unlock dependent nodes
        for (const dep of node.dependentNodes) {
            unlockedNodeIds.push(dep.id);
            await prisma.userNodeProgress.upsert({
                where: {
                    userRoadmapId_nodeId: {
                        userRoadmapId: node.roadmapId,
                        nodeId: dep.id,
                    },
                },
                create: {
                    userId,
                    nodeId: dep.id,
                    userRoadmapId: node.roadmapId,
                    status: 'AVAILABLE',
                },
                update: {
                    status: 'AVAILABLE',
                },
            });
        }
        // Award XP and Gems to user pet state
        await prisma.petState.upsert({
            where: { userId },
            create: {
                userId,
                currentXp: node.xpReward,
                gems: node.gemsReward,
                level: Math.floor(node.xpReward / 200) + 1,
                lastActiveDate: new Date(),
            },
            update: {
                currentXp: { increment: node.xpReward },
                gems: { increment: node.gemsReward },
                lastActiveDate: new Date(),
            },
        });
    }
    return {
        passed,
        score,
        stars,
        status,
        unlockedNodeIds,
        earnedXp: passed ? node.xpReward : 0,
        earnedGems: passed ? node.gemsReward : 0,
    };
}
