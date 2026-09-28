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
