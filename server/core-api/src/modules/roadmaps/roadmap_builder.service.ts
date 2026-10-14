import { prisma } from '../../database/index.js';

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
export function detectGraphCycles(
  nodes: GraphNodeInput[],
  edges?: GraphEdgeInput[]
): CycleDetectionResult {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const id of nodeIds) {
    adj.set(id, []);
    inDegree.set(id, 0);
  }

  // Construct edges from explicit edges list or requiredNodeId pointers
  if (edges && edges.length > 0) {
    for (const edge of edges) {
      if (nodeIds.has(edge.sourceNodeId) && nodeIds.has(edge.targetNodeId)) {
        adj.get(edge.sourceNodeId)!.push(edge.targetNodeId);
        inDegree.set(edge.targetNodeId, (inDegree.get(edge.targetNodeId) || 0) + 1);
      }
    }
  } else {
    for (const node of nodes) {
      if (node.requiredNodeId && nodeIds.has(node.requiredNodeId)) {
        // requiredNodeId -> node.id (dependency)
        adj.get(node.requiredNodeId)!.push(node.id);
        inDegree.set(node.id, (inDegree.get(node.id) || 0) + 1);
      }
    }
  }

  // Find all nodes with 0 in-degree
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(id);
    }
  }

  let visitedCount = 0;
  while (queue.length > 0) {
    const current = queue.shift()!;
    visitedCount++;

    const neighbors = adj.get(current) || [];
    for (const neighbor of neighbors) {
      const newDeg = (inDegree.get(neighbor) || 0) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) {
        queue.push(neighbor);
      }
    }
  }

  if (visitedCount !== nodeIds.size) {
    // Unvisited nodes are part of or trapped by circular dependencies
    const cycleNodes: string[] = [];
    for (const [id, deg] of inDegree.entries()) {
      if (deg > 0) {
        cycleNodes.push(id);
      }
    }
    return { hasCycle: true, cycleNodes };
  }

  return { hasCycle: false };
}

/**
 * Saves and validates course visual roadmap graph atomically.
 */
export async function saveCourseRoadmapGraph(
  courseId: string,
  title: string,
  nodes: GraphNodeInput[]
) {
  // Validate cycle presence before database mutation
  const cycleCheck = detectGraphCycles(nodes);
  if (cycleCheck.hasCycle) {
    throw new Error(`CYCLIC_DEPENDENCY_DETECTED: [${cycleCheck.cycleNodes?.join(', ')}]`);
  }

  return prisma.$transaction(async (tx) => {
    let roadmap = await tx.roadmap.findFirst({ where: { courseId } });
    if (!roadmap) {
      roadmap = await tx.roadmap.create({
        data: {
          courseId,
          title: title || 'نقشه راه دوره',
          isPublished: true,
        },
      });
    }

    // Delete obsolete nodes
    await tx.roadmapNode.deleteMany({ where: { roadmapId: roadmap.id } });

    // Upsert nodes in order
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      await tx.roadmapNode.create({
        data: {
          id: n.id,
          roadmapId: roadmap.id,
          title: (n.title as string) || `گره ${i + 1}`,
          type: (n.type as any) || 'VIDEO_LESSON',
          order: i + 1,
          positionX: (n.positionX as number) || 200,
          positionY: (n.positionY as number) || 100 + i * 100,
          requiredNodeId: (n.requiredNodeId as string) || null,
        },
      });
    }

    return tx.roadmap.findUnique({
      where: { id: roadmap.id },
      include: { nodes: { orderBy: { order: 'asc' } } },
    });
  });
}

/**
 * Synchronizes a user's UserRoadmap and UserNodeProgress records with their
 * LessonProgress and ExamSubmission records, unlocking subsequent nodes in order.
 */
export async function syncUserRoadmapProgress(userId: string, roadmapId: string) {
  const roadmap = await prisma.roadmap.findUnique({
    where: { id: roadmapId },
    include: {
      nodes: {
        orderBy: { order: 'asc' },
      },
    },
  });

  if (!roadmap) {
    return null;
  }

  const userRoadmap = await prisma.userRoadmap.upsert({
    where: {
      userId_roadmapId: {
        userId,
        roadmapId: roadmap.id,
      },
    },
    create: {
      userId,
      roadmapId: roadmap.id,
      status: 'IN_PROGRESS',
      currentOrder: 1,
    },
    update: {},
    include: {
      nodeProgress: true,
    },
  });

  const nodes = roadmap.nodes;
  if (nodes.length === 0) {
    return {
      roadmapId: roadmap.id,
      status: userRoadmap.status,
      currentOrder: userRoadmap.currentOrder,
      nodesProgress: [],
    };
  }

  const existingByNodeId = new Map(
    userRoadmap.nodeProgress.map((np) => [np.nodeId, np])
  );

  const lessonIds = nodes
    .map((n) => n.lessonId)
    .filter((id): id is string => Boolean(id));
  const examIds = nodes
    .map((n) => n.examId)
    .filter((id): id is string => Boolean(id));

  const [lessonProgressList, examSubmissions] = await Promise.all([
    lessonIds.length > 0
      ? prisma.lessonProgress.findMany({
          where: { userId, lessonId: { in: lessonIds } },
        })
      : Promise.resolve([]),
    examIds.length > 0
      ? prisma.examSubmission.findMany({
          where: { userId, examId: { in: examIds } },
          orderBy: { submittedAt: 'desc' },
        })
      : Promise.resolve([]),
  ]);

  const lessonProgressByLessonId = new Map(
    lessonProgressList.map((lp) => [lp.lessonId, lp])
  );
  const bestExamSubByExamId = new Map<string, (typeof examSubmissions)[0]>();
  for (const sub of examSubmissions) {
    const prev = bestExamSubByExamId.get(sub.examId);
    if (!prev || sub.totalScore > prev.totalScore || (sub.isPassed && !prev.isPassed)) {
      bestExamSubByExamId.set(sub.examId, sub);
    }
  }

  // Pass 1: Determine which nodes are completed
  const completedNodeIds = new Set<string>();
  for (const node of nodes) {
    const existing = existingByNodeId.get(node.id);
    const lessonProg = node.lessonId ? lessonProgressByLessonId.get(node.lessonId) : undefined;
    const examSub = node.examId ? bestExamSubByExamId.get(node.examId) : undefined;

    const isLessonDone = Boolean(
      lessonProg && (lessonProg.completed || lessonProg.progress >= 90)
    );
    const minPassScore = node.unlockScore ?? 60;
    const isExamDone = Boolean(
      examSub && (examSub.isPassed || examSub.totalScore >= minPassScore)
    );

    if (existing?.status === 'COMPLETED' || isLessonDone || isExamDone) {
      completedNodeIds.add(node.id);
    }
  }

  // Pass 2: Compute status and metadata for every node in sequence
  const nodeIdsInRoadmap = new Set(nodes.map((n) => n.id));
  const syncedNodesProgress: Array<{
    nodeId: string;
    userId: string;
    status: string;
    score: number | null;
    stars: number;
    attempts: number;
    completedAt: Date | null;
  }> = [];

  for (let idx = 0; idx < nodes.length; idx++) {
    const node = nodes[idx];
    const existing = existingByNodeId.get(node.id);
    const lessonProg = node.lessonId ? lessonProgressByLessonId.get(node.lessonId) : undefined;
    const examSub = node.examId ? bestExamSubByExamId.get(node.examId) : undefined;

    if (completedNodeIds.has(node.id)) {
      const rawScore =
        existing?.score ??
        (lessonProg ? lessonProg.progress : examSub ? examSub.totalScore : 100);
      const score = rawScore != null ? Number(rawScore) : 100;
      const stars =
        existing?.stars && existing.stars > 0
          ? existing.stars
          : score >= 90
            ? 3
            : score >= 75
              ? 2
              : 1;
      const attempts = Math.max(existing?.attempts || 0, 1);
      const completedAt =
        existing?.completedAt ??
        lessonProg?.lastWatchedAt ??
        examSub?.submittedAt ??
        new Date();

      syncedNodesProgress.push({
        nodeId: node.id,
        userId,
        status: 'COMPLETED',
        score,
        stars,
        attempts,
        completedAt,
      });
    } else {
      let isPrerequisiteMet = false;
      if (idx === 0 && (!node.requiredNodeId || !nodeIdsInRoadmap.has(node.requiredNodeId))) {
        isPrerequisiteMet = true;
      } else if (node.requiredNodeId && nodeIdsInRoadmap.has(node.requiredNodeId)) {
        isPrerequisiteMet = completedNodeIds.has(node.requiredNodeId);
      } else if (idx > 0) {
        isPrerequisiteMet = completedNodeIds.has(nodes[idx - 1].id);
      }

      const status = isPrerequisiteMet ? 'AVAILABLE' : 'LOCKED';
      const partialScore =
        lessonProg && lessonProg.progress > 0
          ? Number(lessonProg.progress)
          : existing?.score ?? null;

      syncedNodesProgress.push({
        nodeId: node.id,
        userId,
        status,
        score: partialScore,
        stars: existing?.stars ?? 0,
        attempts: existing?.attempts ?? 0,
        completedAt: null,
      });
    }
  }

  // Only persist rows that have actually changed or are newly created
  const modifiedRows = syncedNodesProgress.filter((np) => {
    const existing = existingByNodeId.get(np.nodeId);
    if (!existing) return true;
    return (
      existing.status !== np.status ||
      existing.score !== np.score ||
      existing.stars !== np.stars ||
      existing.attempts !== np.attempts ||
      (existing.completedAt?.getTime() !== np.completedAt?.getTime())
    );
  });

  if (modifiedRows.length > 0) {
    await prisma.$transaction(
      modifiedRows.map((np) =>
        prisma.userNodeProgress.upsert({
          where: {
            userRoadmapId_nodeId: {
              userRoadmapId: userRoadmap.id,
              nodeId: np.nodeId,
            },
          },
          create: {
            userRoadmapId: userRoadmap.id,
            nodeId: np.nodeId,
            userId: np.userId,
            status: np.status,
            score: np.score,
            stars: np.stars,
            attempts: np.attempts,
            completedAt: np.completedAt,
          },
          update: {
            status: np.status,
            score: np.score,
            stars: np.stars,
            attempts: np.attempts,
            completedAt: np.completedAt,
          },
        })
      )
    );
  }

  const allCompleted =
    syncedNodesProgress.length > 0 &&
    syncedNodesProgress.every((np) => np.status === 'COMPLETED');
  const firstIncompleteIdx = syncedNodesProgress.findIndex(
    (np) => np.status !== 'COMPLETED'
  );
  const currentOrder =
    firstIncompleteIdx !== -1
      ? nodes[firstIncompleteIdx].order || firstIncompleteIdx + 1
      : nodes.length;
  const roadmapStatus = allCompleted ? 'COMPLETED' : 'IN_PROGRESS';

  if (
    userRoadmap.status !== roadmapStatus ||
    userRoadmap.currentOrder !== currentOrder
  ) {
    await prisma.userRoadmap.update({
      where: { id: userRoadmap.id },
      data: {
        status: roadmapStatus,
        currentOrder,
      },
    });
  }

  return {
    roadmapId: roadmap.id,
    status: roadmapStatus,
    currentOrder,
    nodesProgress: syncedNodesProgress,
  };
}

/**
 * Marks a specific roadmap node completed for a user and unlocks subsequent nodes.
 */
export async function completeRoadmapNodeForUser(
  userId: string,
  nodeId: string,
  options?: { score?: number; stars?: number }
) {
  const node = await prisma.roadmapNode.findUnique({
    where: { id: nodeId },
  });
  if (!node) return null;

  const userRoadmap = await prisma.userRoadmap.upsert({
    where: {
      userId_roadmapId: {
        userId,
        roadmapId: node.roadmapId,
      },
    },
    create: {
      userId,
      roadmapId: node.roadmapId,
      status: 'IN_PROGRESS',
      currentOrder: 1,
    },
    update: {},
  });

  const score = options?.score ?? 100;
  const stars =
    options?.stars ?? (score >= 90 ? 3 : score >= 75 ? 2 : 1);

  await prisma.userNodeProgress.upsert({
    where: {
      userRoadmapId_nodeId: {
        userRoadmapId: userRoadmap.id,
        nodeId: node.id,
      },
    },
    create: {
      userRoadmapId: userRoadmap.id,
      nodeId: node.id,
      userId,
      status: 'COMPLETED',
      score,
      stars,
      attempts: 1,
      completedAt: new Date(),
    },
    update: {
      status: 'COMPLETED',
      score,
      stars,
      attempts: { increment: 1 },
      completedAt: new Date(),
    },
  });

  return syncUserRoadmapProgress(userId, node.roadmapId);
}

/**
 * Propagates lesson progress to any RoadmapNodes referencing that lessonId (or nodeId).
 */
export async function syncLessonToRoadmaps(
  userId: string,
  lessonIdOrNodeId: string,
  progress: number,
  isCompleted: boolean
) {
  const directNode = await prisma.roadmapNode.findUnique({
    where: { id: lessonIdOrNodeId },
  });

  const roadmapIds = new Set<string>();
  if (directNode) {
    roadmapIds.add(directNode.roadmapId);
    if (isCompleted) {
      await completeRoadmapNodeForUser(userId, directNode.id, {
        score: progress,
      });
    }
  }

  const linkedNodes = await prisma.roadmapNode.findMany({
    where: { lessonId: lessonIdOrNodeId },
    select: { id: true, roadmapId: true },
  });

  for (const ln of linkedNodes) {
    roadmapIds.add(ln.roadmapId);
  }

  for (const rId of roadmapIds) {
    await syncUserRoadmapProgress(userId, rId);
  }
}

