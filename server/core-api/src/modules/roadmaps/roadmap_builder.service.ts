import { NodeProgressStatus, NodeUnlockType, Prisma, RoadmapNodeType, UserRoadmapStatus } from '@prisma/client';
import type { Roadmap, RoadmapNode } from '@prisma/client';
import { prisma } from '../../database/index.js';
import { grantRewards } from '../gamification/achievement.service.js';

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

export interface RoadmapSaveInput {
  courseId: string;
  title?: string;
  description?: string | null;
  canvasConfig?: unknown;
  nodes?: unknown[]; // raw client nodes; normalise inside
}

/**
 * Thrown by saveCourseRoadmap when the submitted graph contains a circular
 * dependency. Routes map it to a 400 response; nothing is written.
 */
export class RoadmapCycleError extends Error {
  readonly code = 'CYCLIC_DEPENDENCY_DETECTED';
  readonly cycleNodes: string[];

  constructor(cycleNodes: string[]) {
    super(`CYCLIC_DEPENDENCY_DETECTED: [${cycleNodes.join(', ')}]`);
    this.name = 'RoadmapCycleError';
    this.cycleNodes = cycleNodes;
  }
}

/**
 * Thrown by saveCourseRoadmap when the submitted payload is structurally
 * invalid in a way the client must fix (e.g. the same client id twice).
 * Routes map it to a 400 response; nothing is written.
 */
export class RoadmapSaveValidationError extends Error {
  readonly code = 'INVALID_ROADMAP_PAYLOAD';

  constructor(message: string) {
    super(message);
    this.name = 'RoadmapSaveValidationError';
  }
}

/**
 * Thrown when a completion is requested for a node the learner has not
 * unlocked. Routes map it to 409; nothing is written and no reward is granted.
 */
export class NodeLockedError extends Error {
  readonly code = 'NODE_LOCKED';

  constructor(nodeId: string) {
    super(`NODE_LOCKED: ${nodeId}`);
    this.name = 'NodeLockedError';
  }
}

/**
 * Thrown when an exam node is completed without a passing submission.
 * Routes map it to 409; nothing is written and no reward is granted.
 */
export class NodeNotPassedError extends Error {
  readonly code = 'NODE_NOT_PASSED';

  constructor(nodeId: string) {
    super(`NODE_NOT_PASSED: ${nodeId}`);
    this.name = 'NodeNotPassedError';
  }
}

/** Default threshold a MIN_SCORE node uses when `unlockScore` is unset. */
export const DEFAULT_MIN_PASS_SCORE = 60;

export interface UnlockableNode {
  unlockType: string;
  unlockScore?: number | null;
}

export interface PrerequisiteProgress {
  status: NodeProgressStatus | string;
  score?: number | null;
  stars?: number;
}

/**
 * Decides whether `node`'s rule (data-model.md §3.4) is satisfied by the
 * prerequisite's progress. `prerequisite` is null when the node has no
 * prerequisite at all (first in order), which satisfies every rule except
 * MANUAL_BY_ADMIN - that one is only ever unlocked by an admin.
 */
export function evaluateUnlock(
  node: UnlockableNode,
  prerequisite: PrerequisiteProgress | null
): boolean {
  switch (node.unlockType) {
    case 'MANUAL_BY_ADMIN':
      return false;
    case 'MIN_SCORE': {
      const threshold = node.unlockScore ?? DEFAULT_MIN_PASS_SCORE;
      return Boolean(prerequisite && (prerequisite.score ?? 0) >= threshold);
    }
    case 'STARS_COUNT': {
      const threshold = node.unlockScore ?? DEFAULT_MIN_PASS_SCORE;
      return Boolean(prerequisite && (prerequisite.stars ?? 0) >= threshold);
    }
    case 'PREVIOUS_COMPLETED':
    default:
      return prerequisite === null || prerequisite.status === NodeProgressStatus.COMPLETED;
  }
}

/**
 * The node whose progress gates `node`: its `requiredNodeId` when that is a
 * node of the same roadmap, otherwise the previous node in `order`.
 */
export function resolvePrerequisite<T extends { id: string; order: number; requiredNodeId: string | null }>(
  node: T,
  nodes: T[]
): T | null {
  const ids = new Set(nodes.map((n) => n.id));
  if (node.requiredNodeId && ids.has(node.requiredNodeId)) {
    return nodes.find((n) => n.id === node.requiredNodeId) ?? null;
  }
  const ordered = [...nodes].sort((a, b) => a.order - b.order);
  const index = ordered.findIndex((n) => n.id === node.id);
  return index > 0 ? ordered[index - 1] : null;
}

/**
 * Builds the node list auto-generate submits to saveCourseRoadmap: one
 * VIDEO_LESSON per lesson and one BOSS_BATTLE per chapter, laid out as a
 * zigzag. A generated node whose lessonId / chapterId matches an existing
 * node keeps that node's id, so a regenerate preserves its progress.
 */
export function buildAutoGeneratedNodes(
  course: {
    chapters: Array<{ id: string; title: string; lessons: Array<{ id: string; title: string }> }>;
  },
  existingNodes: Array<{ id: string; lessonId: string | null; chapterId: string | null; type: string }>
): Array<Record<string, unknown>> {
  const byLesson = new Map(
    existingNodes.filter((n) => n.lessonId).map((n) => [n.lessonId as string, n.id])
  );
  const byChapterBoss = new Map(
    existingNodes
      .filter((n) => n.type === 'BOSS_BATTLE' && n.chapterId)
      .map((n) => [n.chapterId as string, n.id])
  );
  const usedIds = new Set<string>();
  const takeId = (candidate: string | undefined): string | undefined => {
    if (!candidate || usedIds.has(candidate)) return undefined;
    usedIds.add(candidate);
    return candidate;
  };

  const nodes: Array<Record<string, unknown>> = [];
  let order = 1;
  let posY = 100;

  for (const chapter of course.chapters) {
    for (const lesson of chapter.lessons) {
      const id = takeId(byLesson.get(lesson.id));
      nodes.push({
        ...(id ? { id } : {}),
        title: lesson.title,
        type: 'VIDEO_LESSON',
        chapterId: chapter.id,
        lessonId: lesson.id,
        order: order++,
        positionX: 160 + (order % 2 === 0 ? 80 : -40),
        positionY: posY,
        xpReward: 50,
        gemsReward: 5,
        isRequired: true,
        unlockType: 'PREVIOUS_COMPLETED',
      });
      posY += 140;
    }

    const bossId = takeId(byChapterBoss.get(chapter.id));
    nodes.push({
      ...(bossId ? { id: bossId } : {}),
      title: `ارزیابی و چالش فصل ${chapter.title}`,
      type: 'BOSS_BATTLE',
      chapterId: chapter.id,
      order: order++,
      positionX: 200,
      positionY: posY,
      xpReward: 200,
      gemsReward: 25,
      isRequired: true,
      unlockType: 'PREVIOUS_COMPLETED',
    });
    posY += 160;
  }

  return nodes;
}

/**
 * A node as the client submits it: every field is optional and untyped.
 */
type RawRoadmapNode = Record<string, unknown>;

const NODE_TYPES = Object.values(RoadmapNodeType);
const UNLOCK_TYPES = Object.values(NodeUnlockType);

/**
 * Resolves an enum column's value. An absent field (undefined) keeps the
 * schema default on create and leaves the column untouched on update; any
 * other value that is not a member of the enum is rejected, because silently
 * coercing a client bug into a different node type is wrong data (R4).
 */
function toEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T, field: string): T {
  if (value === undefined) return fallback;
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  throw new RoadmapSaveValidationError(`Invalid ${field}: ${JSON.stringify(value) ?? 'null'}`);
}

interface NormalizedNode {
  /** Client-side id, if any (`temp-*` or an existing server id). */
  clientId: string | null;
  /** Normalised field values shared by create and update. */
  data: Omit<Prisma.RoadmapNodeUncheckedCreateInput, 'roadmapId' | 'requiredNodeId'>;
  /** Raw prerequisite pointer; resolved against the id map in pass 2. */
  requiredNodeId: string | null;
}

function toNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * A Json column holds either a JSON value or SQL NULL. An absent value is
 * expressed with the `Prisma.DbNull` sentinel (Prisma's documented way to
 * store SQL NULL in a Json column) rather than a bare JS `null`.
 */
function toNullableJson(value: unknown): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue {
  return value == null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}

/**
 * Applies the route's historical defaults so a node saved with only a title
 * ends up identical to what a fresh create used to produce.
 */
function normalizeNode(raw: unknown, index: number): NormalizedNode {
  const n = (raw && typeof raw === 'object' ? raw : {}) as RawRoadmapNode;

  return {
    clientId: toNullableString(n.id),
    data: {
      title: typeof n.title === 'string' ? n.title : `گره ${index + 1}`,
      // `undefined` (field absent) leaves the column untouched on update,
      // while an explicit `null` or '' clears it - the inspector sends null
      // when the admin empties the textarea.
      description: n.description === undefined ? undefined : toNullableString(n.description),
      type: toEnum(n.type, NODE_TYPES, 'VIDEO_LESSON', 'type'),
      order: typeof n.order === 'number' ? n.order : index + 1,
      positionX: typeof n.positionX === 'number' ? n.positionX : 200,
      positionY: typeof n.positionY === 'number' ? n.positionY : (index + 1) * 150,
      xpReward: typeof n.xpReward === 'number' ? n.xpReward : 50,
      gemsReward: typeof n.gemsReward === 'number' ? n.gemsReward : 5,
      isRequired: typeof n.isRequired === 'boolean' ? n.isRequired : true,
      unlockType: toEnum(n.unlockType, UNLOCK_TYPES, 'PREVIOUS_COMPLETED', 'unlockType'),
      unlockScore: typeof n.unlockScore === 'number' ? n.unlockScore : null,
      chapterId: toNullableString(n.chapterId),
      lessonId: toNullableString(n.lessonId),
      examId: toNullableString(n.examId),
      config: toNullableJson(n.config),
    },
    requiredNodeId: toNullableString(n.requiredNodeId),
  };
}

/**
 * Saves a course roadmap and its nodes inside the caller's transaction using
 * a diff-based 2-pass sync, so existing nodes keep their server ids (and thus
 * their UserNodeProgress rows) instead of being deleted and re-created.
 *
 * Pass 1 updates/creates every submitted node with `requiredNodeId` cleared,
 * removed nodes are deleted, then pass 2 resolves prerequisites through an
 * id map so client `temp-*` ids end up pointing at real server ids.
 *
 * Returns the roadmap with nodes ordered by `order` asc, or rejects with
 * RoadmapCycleError before any write if the graph is cyclic.
 */
export async function saveCourseRoadmap(
  tx: Prisma.TransactionClient,
  input: RoadmapSaveInput
): Promise<Roadmap & { nodes: RoadmapNode[] }> {
  const { courseId } = input;
  const hasNodes = Array.isArray(input.nodes);
  const incomingNodes = (hasNodes ? (input.nodes as unknown[]) : []).map(normalizeNode);

  // The same client id twice would make id-mapping ambiguous (a prerequisite
  // could bind to either copy) and can look like a cycle to the detector.
  const seenClientIds = new Set<string>();
  for (const node of incomingNodes) {
    if (node.clientId !== null) {
      if (seenClientIds.has(node.clientId)) {
        throw new RoadmapSaveValidationError(`Duplicate node id in payload: ${node.clientId}`);
      }
      seenClientIds.add(node.clientId);
    }
  }

  // Validate cycle presence before database mutation. Self-reference is not
  // a cycle (it is cleared in pass 2), so it is excluded from detection;
  // nodes without an id cannot be referenced and get a unique key for
  // detection only.
  const cycleCheck = detectGraphCycles(
    incomingNodes.map((node, index) => {
      // Ids are cuids or `temp-*`; the NUL prefix cannot occur in either, so
      // this key can never collide with a real client id.
      const id = node.clientId ?? `\u0000no_id_${index}`;
      return { id, requiredNodeId: node.requiredNodeId === id ? null : node.requiredNodeId };
    })
  );
  if (cycleCheck.hasCycle) {
    throw new RoadmapCycleError(cycleCheck.cycleNodes ?? []);
  }

  // Publish state is never written by a save: a roadmap is created as a
  // draft and only /publish changes it (A2, B5).
  let roadmap = await tx.roadmap.findUnique({ where: { courseId } });
  if (!roadmap) {
    roadmap = await tx.roadmap.create({
      data: {
        courseId,
        title: input.title || 'مسیر آموزشی دوره',
        description: toNullableString(input.description) ?? undefined,
        isPublished: false,
        canvasConfig: toNullableJson(input.canvasConfig),
      },
    });
  } else {
    roadmap = await tx.roadmap.update({
      where: { id: roadmap.id },
      data: {
        title: input.title,
        description: input.description,
        canvasConfig: input.canvasConfig === undefined ? undefined : toNullableJson(input.canvasConfig),
      },
    });
  }

  // Without a nodes array only the roadmap row is saved; existing nodes are
  // left exactly as they are (matching the route's historical guard).
  if (hasNodes) {
    const existingNodes = await tx.roadmapNode.findMany({ where: { roadmapId: roadmap.id } });
    // Only ids owned by this roadmap may be updated; anything else (client
    // `temp-*` ids or a node of another roadmap) is created as a new node.
    const existingNodeIds = new Set(existingNodes.map((n) => n.id));

    // Map incoming node IDs to handle client-side temporary IDs or real IDs
    const idMapping = new Map<string, string>();
    const submittedIds = new Set<string>();
    /** Server id of each submitted node, in input order (used by pass 2). */
    const resolvedIds: string[] = [];

    // 1st Pass: Create or update nodes WITHOUT requiredNodeId
    // to avoid foreign key / self-reference issues
    for (let i = 0; i < incomingNodes.length; i++) {
      const node = incomingNodes[i];
      const isExisting = node.clientId !== null && existingNodeIds.has(node.clientId);

      if (isExisting) {
        const nodeId = node.clientId as string;
        submittedIds.add(nodeId);
        idMapping.set(nodeId, nodeId);
        resolvedIds.push(nodeId);
        await tx.roadmapNode.update({
          where: { id: nodeId },
          data: { ...node.data, requiredNodeId: null },
        });
      } else {
        // Create new node; the server generates its id
        const created = await tx.roadmapNode.create({
          data: { roadmapId: roadmap.id, ...node.data },
        });
        if (node.clientId) {
          idMapping.set(node.clientId, created.id);
        }
        submittedIds.add(created.id);
        resolvedIds.push(created.id);
      }
    }

    // Delete removed nodes that weren't in incomingNodes
    const nodesToDelete = existingNodes.filter((n) => !submittedIds.has(n.id));
    if (nodesToDelete.length > 0) {
      await tx.roadmapNode.deleteMany({
        where: { id: { in: nodesToDelete.map((n) => n.id) } },
      });
    }

    // 2nd Pass: Update requiredNodeId relationships
    for (let i = 0; i < incomingNodes.length; i++) {
      const node = incomingNodes[i];
      const resolvedNodeId = resolvedIds[i];

      // A prerequisite must be one of the submitted nodes; otherwise it would
      // dangle, so it is cleared instead of stored.
      let resolvedRequiredId: string | null = null;
      if (node.requiredNodeId) {
        const candidate = idMapping.get(node.requiredNodeId) ?? node.requiredNodeId;
        if (candidate !== resolvedNodeId && submittedIds.has(candidate)) {
          resolvedRequiredId = candidate;
        }
      }

      await tx.roadmapNode.update({
        where: { id: resolvedNodeId },
        data: { requiredNodeId: resolvedRequiredId },
      });
    }
  }

  return tx.roadmap.findUnique({
    where: { id: roadmap.id },
    include: { nodes: { orderBy: { order: 'asc' } } },
  }) as Promise<Roadmap & { nodes: RoadmapNode[] }>;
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
      status: UserRoadmapStatus.IN_PROGRESS,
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

  // Pass 2: Compute status and metadata for every node in sequence. The
  // computed rows are kept so a node's rule can read its prerequisite's
  // freshly computed progress (needed for MIN_SCORE / STARS_COUNT).
  const syncedNodesProgress: Array<{
    nodeId: string;
    userId: string;
    status: NodeProgressStatus;
    score: number | null;
    stars: number;
    attempts: number;
    completedAt: Date | null;
  }> = [];
  const computedByNodeId = new Map<string, (typeof syncedNodesProgress)[number]>();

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

      const completedRow = {
        nodeId: node.id,
        userId,
        status: NodeProgressStatus.COMPLETED,
        score,
        stars,
        attempts,
        completedAt,
      };
      syncedNodesProgress.push(completedRow);
      computedByNodeId.set(node.id, completedRow);
    } else {
      // The node's own unlockType decides whether it is open (A5,
      // data-model.md §3.4); a MANUAL_BY_ADMIN node is only ever unlocked
      // by the admin endpoint, which writes AVAILABLE directly.
      const prerequisite = resolvePrerequisite(node, nodes);
      const prerequisiteProgress = prerequisite
        ? (computedByNodeId.get(prerequisite.id) ??
          (existingByNodeId.get(prerequisite.id) ?? null))
        : null;
      const ruleSatisfied = evaluateUnlock(node, prerequisiteProgress);
      const isAdminUnlocked =
        node.unlockType === NodeUnlockType.MANUAL_BY_ADMIN && existing?.status === NodeProgressStatus.AVAILABLE;
      const status = ruleSatisfied || isAdminUnlocked ? NodeProgressStatus.AVAILABLE : NodeProgressStatus.LOCKED;

      const partialScore =
        lessonProg && lessonProg.progress > 0
          ? Number(lessonProg.progress)
          : existing?.score ?? null;

      const pendingRow = {
        nodeId: node.id,
        userId,
        status,
        score: partialScore,
        stars: existing?.stars ?? 0,
        attempts: existing?.attempts ?? 0,
        completedAt: null,
      };
      syncedNodesProgress.push(pendingRow);
      computedByNodeId.set(node.id, pendingRow);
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
    syncedNodesProgress.every((np) => np.status === NodeProgressStatus.COMPLETED);
  const firstIncompleteIdx = syncedNodesProgress.findIndex(
    (np) => np.status !== NodeProgressStatus.COMPLETED
  );
  const currentOrder =
    firstIncompleteIdx !== -1
      ? nodes[firstIncompleteIdx].order || firstIncompleteIdx + 1
      : nodes.length;
  const roadmapStatus = allCompleted ? UserRoadmapStatus.COMPLETED : UserRoadmapStatus.IN_PROGRESS;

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

export interface CompleteNodeOptions {
  score?: number;
  stars?: number;
}

/** Stars for a score, the same curve syncUserRoadmapProgress uses. */
function starsForScore(score: number): number {
  return score >= 90 ? 3 : score >= 75 ? 2 : 1;
}

/**
 * Marks a specific roadmap node completed for a user, after verifying the
 * learner may complete it, and unlocks subsequent nodes.
 *
 * Verification (A4, data-model.md §3.5): the node must be AVAILABLE or
 * IN_PROGRESS (else 409 NODE_LOCKED); an exam node needs a passing
 * ExamSubmission or a score at or above its unlockScore (else 409
 * NODE_NOT_PASSED). score/stars are derived from that evidence - a
 * client-supplied value is ignored. Rewards are granted only on the
 * transition into COMPLETED, so a repeat call grants nothing.
 */
export async function completeRoadmapNodeForUser(
  userId: string,
  nodeId: string,
  options: CompleteNodeOptions = {},
  /** Injected by the route so the gamification module stays the only XP/gem writer. */
  grantRewards?: (input: { userId: string; xpReward: number; gemsReward: number }) => Promise<unknown>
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
      status: UserRoadmapStatus.IN_PROGRESS,
      currentOrder: 1,
    },
    update: {},
  });

  const existingProgress = await prisma.userNodeProgress.findUnique({
    where: {
      userRoadmapId_nodeId: {
        userRoadmapId: userRoadmap.id,
        nodeId: node.id,
      },
    },
  });
  const alreadyCompleted = existingProgress?.status === NodeProgressStatus.COMPLETED;

  if (
    !alreadyCompleted &&
    existingProgress?.status !== NodeProgressStatus.AVAILABLE &&
    existingProgress?.status !== NodeProgressStatus.IN_PROGRESS
  ) {
    throw new NodeLockedError(node.id);
  }

  // Evidence, in order of authority: the best exam submission for an exam
  // node, else the learner's lesson progress.
  let evidenceScore: number | null = null;
  let evidenceAt: Date | null = null;
  if (node.examId && !alreadyCompleted) {
    const best = await prisma.examSubmission.findFirst({
      where: { userId, examId: node.examId },
      orderBy: [{ isPassed: 'desc' }, { totalScore: 'desc' }],
    });
    const threshold = node.unlockScore ?? DEFAULT_MIN_PASS_SCORE;
    const passed = Boolean(best && (best.isPassed || best.totalScore >= threshold));
    if (!passed) {
      throw new NodeNotPassedError(node.id);
    }
    evidenceScore = best!.totalScore;
    evidenceAt = best!.submittedAt;
  } else if (node.lessonId) {
    const lessonProgress = await prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId: node.lessonId } },
    });
    evidenceScore = lessonProgress ? Number(lessonProgress.progress) : null;
    evidenceAt = lessonProgress?.lastWatchedAt ?? null;
  }

  // A repeat completion keeps the recorded score/stars; a first completion
  // records what the evidence says (100 when there is none to read).
  const score = alreadyCompleted ? (existingProgress.score ?? 100) : (evidenceScore ?? 100);
  const stars = alreadyCompleted ? existingProgress.stars : starsForScore(score);
  const now = new Date();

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
      status: NodeProgressStatus.COMPLETED,
      score,
      stars,
      attempts: 1,
      completedAt: evidenceAt ?? now,
    },
    update: {
      status: NodeProgressStatus.COMPLETED,
      score,
      stars,
      attempts: { increment: 1 },
      completedAt: existingProgress?.completedAt ?? evidenceAt ?? now,
    },
  });

  // Rewards on the transition into COMPLETED only (R12).
  let rewards = { xp: 0, gems: 0 };
  if (!alreadyCompleted) {
    rewards = { xp: node.xpReward, gems: node.gemsReward };
    await grantRewards?.({
      userId,
      xpReward: node.xpReward,
      gemsReward: node.gemsReward,
    });
  }

  const synced = await syncUserRoadmapProgress(userId, node.roadmapId);
  return { ...synced, rewards };
}

/** Completion rejections that a lesson-progress side effect must swallow. */
function isCompletionRejection(error: unknown): boolean {
  return error instanceof NodeLockedError || error instanceof NodeNotPassedError;
}

/**
 * Propagates lesson progress to any RoadmapNodes referencing that lessonId (or nodeId).
 *
 * This runs as a side effect of saving lesson progress, so a node that cannot
 * be completed from it (locked, or an exam node without a passing
 * submission) is skipped; the progress sync still runs.
 */
export async function syncLessonToRoadmaps(
  userId: string,
  lessonIdOrNodeId: string,
  progress: number,
  isCompleted: boolean,
  grantRewardsOverride?: typeof grantRewards
) {
  const directNode = await prisma.roadmapNode.findUnique({
    where: { id: lessonIdOrNodeId },
  });

  const roadmapIds = new Set<string>();
  if (directNode) {
    roadmapIds.add(directNode.roadmapId);
    if (isCompleted) {
      try {
        await completeRoadmapNodeForUser(
          userId,
          directNode.id,
          { score: progress },
          grantRewardsOverride ?? grantRewards
        );
      } catch (error) {
        if (!isCompletionRejection(error)) throw error;
      }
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

