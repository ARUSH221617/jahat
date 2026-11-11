export interface GraphNodeInput {
    id: string;
    title?: string;
    requiredNodeId?: string | null;
    [key: string]: unknown;
}
export interface GraphEdgeInput {
    sourceNodeId: string;
    targetNodeId: string;
}
export interface CycleDetectionResult {
    hasCycle: boolean;
    cycleNodes?: string[];
}
/**
 * Kahn's algorithm (Topological sort) for cycle detection in curriculum graph.
 * Returns hasCycle: true if any circular dependencies exist.
 */
export declare function detectGraphCycles(nodes: GraphNodeInput[], edges?: GraphEdgeInput[]): CycleDetectionResult;
/**
 * Saves and validates course visual roadmap graph atomically.
 */
export declare function saveCourseRoadmapGraph(courseId: string, title: string, nodes: GraphNodeInput[]): Promise<({
    nodes: {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        config: import("@prisma/client/runtime/library").JsonValue | null;
        title: string;
        description: string | null;
        requiredNodeId: string | null;
        order: number;
        roadmapId: string;
        chapterId: string | null;
        lessonId: string | null;
        examId: string | null;
        type: import("@prisma/client").$Enums.RoadmapNodeType;
        positionX: number;
        positionY: number;
        xpReward: number;
        gemsReward: number;
        isRequired: boolean;
        unlockType: import("@prisma/client").$Enums.NodeUnlockType;
        unlockScore: number | null;
    }[];
} & {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    title: string;
    description: string | null;
    courseId: string;
    gradeId: string | null;
    isPublished: boolean;
    canvasConfig: import("@prisma/client/runtime/library").JsonValue | null;
}) | null>;
/**
 * Synchronizes a user's UserRoadmap and UserNodeProgress records with their
 * LessonProgress and ExamSubmission records, unlocking subsequent nodes in order.
 */
export declare function syncUserRoadmapProgress(userId: string, roadmapId: string): Promise<{
    roadmapId: string;
    status: string;
    currentOrder: number;
    nodesProgress: {
        nodeId: string;
        userId: string;
        status: string;
        score: number | null;
        stars: number;
        attempts: number;
        completedAt: Date | null;
    }[];
} | null>;
/**
 * Marks a specific roadmap node completed for a user and unlocks subsequent nodes.
 */
export declare function completeRoadmapNodeForUser(userId: string, nodeId: string, options?: {
    score?: number;
    stars?: number;
}): Promise<{
    roadmapId: string;
    status: string;
    currentOrder: number;
    nodesProgress: {
        nodeId: string;
        userId: string;
        status: string;
        score: number | null;
        stars: number;
        attempts: number;
        completedAt: Date | null;
    }[];
} | null>;
/**
 * Propagates lesson progress to any RoadmapNodes referencing that lessonId (or nodeId).
 */
export declare function syncLessonToRoadmaps(userId: string, lessonIdOrNodeId: string, progress: number, isCompleted: boolean): Promise<void>;
