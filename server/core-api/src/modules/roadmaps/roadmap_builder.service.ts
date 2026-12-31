import { NodeProgressStatus, NodeUnlockType, Prisma, RoadmapNodeType, UserRoadmapStatus } from '@prisma/client';
import type { Roadmap, RoadmapNode } from '@prisma/client';
import { prisma } from '../../database/index.js';
import { grantRewards } from '../gamification/achievement.service.js';
import { hasEnrollment } from '../courses/student-access.js';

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
type AwardRoadmap = (
  input: Parameters<typeof grantRewards>[0],
  tx: Prisma.TransactionClient,
) => Promise<{ xp: number; gems: number } | void>;

type RoadmapStepProgress = {
  nodeId: string;
  userId: string;
  status: NodeProgressStatus;
  score: number | null;
  stars: number;
  attempts: number;
  completedAt: Date | null;
};

function starsForScore(score: number): number {
  return score >= 90 ? 3 : score >= 75 ? 2 : 1;
}

/** Reconcile evidence, progression and new rewards under one account-roadmap lock. */
async function reconcileRoadmap(
  tx: Prisma.TransactionClient,
  userId: string,
  roadmapId: string,
  award: AwardRoadmap,
) {
  const roadmap = await tx.roadmap.findUnique({
    where: { id: roadmapId },
    include: { nodes: { orderBy: [{ order: 'asc' }, { id: 'asc' }] } },
  });
  if (!roadmap) return null;

  await tx.userRoadmap.createMany({ data: [{ userId, roadmapId }], skipDuplicates: true });
  const [userRoadmap] = await tx.$queryRaw<
    { id: string; status: UserRoadmapStatus; currentOrder: number }[]
  >`
    SELECT id, status, "currentOrder" FROM "UserRoadmap"
    WHERE "userId" = ${userId} AND "roadmapId" = ${roadmapId}
    FOR NO KEY UPDATE
  `;
  const { nodes } = roadmap;
  const mayComplete = roadmap.isPublished && await hasEnrollment(userId, roadmap.courseId, tx);
  const lessonIds = nodes.flatMap(node => node.lessonId ? [node.lessonId] : []);
  const examIds = nodes.flatMap(node => node.examId ? [node.examId] : []);
  const [existingProgress, lessonProgress, submittedExams] = await Promise.all([
    tx.userNodeProgress.findMany({ where: { userRoadmapId: userRoadmap.id } }),
    mayComplete && lessonIds.length
      ? tx.lessonProgress.findMany({ where: { userId, lessonId: { in: lessonIds } } })
      : [],
    mayComplete && examIds.length
      ? tx.examSubmission.findMany({
          where: {
            userId,
            examId: { in: examIds },
            submittedAt: { not: null },
            status: { not: 'PENDING_REVIEW' },
          },
          orderBy: [{ isPassed: 'desc' }, { totalScore: 'desc' }, { submittedAt: 'desc' }],
          distinct: ['examId'],
        })
      : [],
  ]);
  const existingById = new Map(existingProgress.map(row => [row.nodeId, row]));
  const lessonById = new Map(lessonProgress.map(row => [row.lessonId, row]));
  const examById = new Map(submittedExams.map(row => [row.examId, row]));
  const nodesById = new Map(nodes.map(node => [node.id, node]));
  const computed = new Map<string, RoadmapStepProgress>();
  const resolving = new Set<string>();

  function compute(node: RoadmapNode, index: number): RoadmapStepProgress {
    const ready = computed.get(node.id);
    if (ready) return ready;
    const existing = existingById.get(node.id);
    if (existing?.status === NodeProgressStatus.COMPLETED) return existing;

    // An imported graph may include forward prerequisites. Resolve each
    // against fresh evidence and fail closed if its prerequisite chain cycles.
    const prerequisite = (node.requiredNodeId && nodesById.get(node.requiredNodeId)) || nodes[index - 1];
    const prerequisiteIndex = prerequisite ? indices.get(prerequisite.id)! : -1;
    resolving.add(node.id);
    const unlocks = prerequisite && resolving.has(prerequisite.id)
      ? false
      : evaluateUnlock(node, prerequisite ? compute(prerequisite, prerequisiteIndex) : null);
    resolving.delete(node.id);
    const adminUnlocked = node.unlockType === NodeUnlockType.MANUAL_BY_ADMIN &&
      existing?.status != null && existing.status !== NodeProgressStatus.LOCKED;
    const available = unlocks || adminUnlocked;
    const lesson = node.lessonId ? lessonById.get(node.lessonId) : undefined;
    const exam = node.examId ? examById.get(node.examId) : undefined;
    const examQualified = exam && !exam.exitPenaltyApplied &&
      (exam.isPassed || exam.totalScore >= (node.unlockScore ?? DEFAULT_MIN_PASS_SCORE));
    const lessonQualified = lesson && (lesson.completed || lesson.progress >= 90);
    const evidence = examQualified
      ? { score: exam.totalScore, completedAt: exam.submittedAt }
      : lessonQualified && !node.examId
        ? { score: lesson.progress, completedAt: lesson.lastWatchedAt }
        : null;
    const complete = available && evidence;
    let status: NodeProgressStatus = NodeProgressStatus.LOCKED;
    if (available) {
      status = complete ? NodeProgressStatus.COMPLETED
        : exam ? NodeProgressStatus.FAILED
          : lesson && (lesson.progress > 0 || lesson.currentTime > 0)
            ? NodeProgressStatus.IN_PROGRESS
            : NodeProgressStatus.AVAILABLE;
    }
    const row = {
      nodeId: node.id,
      userId,
      status,
      score: available ? (evidence?.score ?? lesson?.progress ?? exam?.totalScore ?? existing?.score ?? null) : null,
      stars: complete ? starsForScore(evidence.score) : 0,
      attempts: complete ? Math.max(existing?.attempts ?? 0, 1) : existing?.attempts ?? 0,
      completedAt: complete ? evidence.completedAt : null,
    };
    computed.set(node.id, row);
    return row;
  }

  const indices = new Map(nodes.map((node, index) => [node.id, index]));
  const nodesProgress = nodes.map(compute);
  const rewards = new Map<string, { xp: number; gems: number }>();
  for (const row of nodesProgress) {
    const existing = existingById.get(row.nodeId);
    if (existing &&
      existing.status === row.status &&
      existing.score === row.score &&
      existing.stars === row.stars &&
      existing.attempts === row.attempts &&
      existing.completedAt?.getTime() === row.completedAt?.getTime()
    ) continue;
    const { nodeId, status, score, stars, attempts, completedAt } = row;
    await tx.userNodeProgress.upsert({
      where: { userRoadmapId_nodeId: { userRoadmapId: userRoadmap.id, nodeId } },
      create: { nodeId, userId, userRoadmapId: userRoadmap.id, status, score, stars, attempts, completedAt },
      update: { status, score, stars, attempts, completedAt },
    });

    if (status === NodeProgressStatus.COMPLETED && existing?.status !== NodeProgressStatus.COMPLETED) {
      const { xpReward, gemsReward } = nodesById.get(nodeId)!;
      const granted = await award({ userId, xpReward, gemsReward }, tx);
      rewards.set(nodeId, granted ?? { xp: xpReward, gems: gemsReward });
    }
  }

  const firstIncomplete = nodesProgress.findIndex(row => row.status !== NodeProgressStatus.COMPLETED);
  const finished = nodes.length > 0 && firstIncomplete === -1;
  const status = finished ? UserRoadmapStatus.COMPLETED : UserRoadmapStatus.IN_PROGRESS;
  const currentOrder = nodes.length === 0 ? userRoadmap.currentOrder
    : finished ? nodes.length : nodes[firstIncomplete].order || firstIncomplete + 1;
  if (status !== userRoadmap.status || currentOrder !== userRoadmap.currentOrder) {
    await tx.userRoadmap.update({ where: { id: userRoadmap.id }, data: { status, currentOrder } });
  }

  return { progress: { roadmapId, status, currentOrder, nodesProgress }, rewards };
}

export async function syncUserRoadmapProgress(userId: string, roadmapId: string) {
  const result = await prisma.$transaction(tx => reconcileRoadmap(tx, userId, roadmapId, grantRewards));
  return result?.progress ?? null;
}

export interface CompleteNodeOptions {
  score?: number;
  stars?: number;
}

/** Verify a requested completion against the same evidence used on return to the roadmap. */
export async function completeRoadmapNodeForUser(
  userId: string,
  nodeId: string,
  _options: CompleteNodeOptions = {},
  award: AwardRoadmap = grantRewards,
) {
  const node = await prisma.roadmapNode.findUnique({ where: { id: nodeId }, select: { roadmapId: true } });
  if (!node) return null;
  return prisma.$transaction(async (tx) => {
    const result = await reconcileRoadmap(tx, userId, node.roadmapId, award);
    const target = result?.progress.nodesProgress.find(row => row.nodeId === nodeId);
    if (!result || !target) return null;
    if (target.status === NodeProgressStatus.LOCKED) throw new NodeLockedError(nodeId);
    if (target.status !== NodeProgressStatus.COMPLETED) throw new NodeNotPassedError(nodeId);
    return { ...result.progress, rewards: result.rewards.get(nodeId) ?? { xp: 0, gems: 0 } };
  });
}

/** Propagate persisted lesson completion through each published roadmap that uses it. */
export async function syncLessonToRoadmaps(
  userId: string,
  lessonIdOrNodeId: string,
  _progress: number,
  _isCompleted: boolean,
  award: AwardRoadmap = grantRewards,
) {
  const linkedNodes = await prisma.roadmapNode.findMany({
    where: {
      OR: [{ id: lessonIdOrNodeId }, { lessonId: lessonIdOrNodeId }],
      roadmap: { isPublished: true },
    },
    select: { roadmapId: true },
    distinct: ['roadmapId'],
  });
  for (const { roadmapId } of linkedNodes) {
    await prisma.$transaction(tx => reconcileRoadmap(tx, userId, roadmapId, award));
  }
}

