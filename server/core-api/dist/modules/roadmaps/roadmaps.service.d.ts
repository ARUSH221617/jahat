export interface MilestoneEvaluationResult {
    passed: boolean;
    score: number;
    stars: number;
    status: 'COMPLETED' | 'MASTERED' | 'FAILED';
    unlockedNodeIds: string[];
    earnedXp: number;
    earnedGems: number;
}
export declare const MILESTONE_PASS_THRESHOLD = 75;
export declare function getCourseRoadmap(courseId: string, userId?: string): Promise<{
    id: string;
    courseId: string;
    title: string;
    nodes: {
        id: string;
        title: string;
        description: string | null;
        type: import("@prisma/client").$Enums.RoadmapNodeType;
        order: number;
        posX: number;
        posY: number;
        xpReward: number;
        gemsReward: number;
        requiredNodeId: string | null;
        status: string;
        stars: number;
        score: number | null;
    }[];
} | null>;
export declare function evaluateMilestone(userId: string, nodeId: string, score: number): Promise<MilestoneEvaluationResult>;
