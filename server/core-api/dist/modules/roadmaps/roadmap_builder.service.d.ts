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
        type: import("@prisma/client").$Enums.RoadmapNodeType;
        positionX: number;
        positionY: number;
        xpReward: number;
        gemsReward: number;
        isRequired: boolean;
        unlockType: import("@prisma/client").$Enums.NodeUnlockType;
        unlockScore: number | null;
        chapterId: string | null;
        lessonId: string | null;
        examId: string | null;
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
