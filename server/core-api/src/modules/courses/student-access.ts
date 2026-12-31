import type { Prisma } from '@prisma/client';
import { prisma } from '../../database/index.js';

export function enrolledOrders(userId: string) {
  return {
    userId,
    OR: [
      { status: { in: ['SUCCESS', 'PAID'] } },
      { status: 'COMPLETED', priceAfterDiscount: 0 },
      {
        status: 'COMPLETED', paymentRefId: { not: null },
        NOT: [{ paymentRefId: { startsWith: 'DEV_REF_' } }, { paymentRefId: '' }, { paymentRefId: 'undefined' }],
      },
    ],
  };
}

export async function hasEnrollment(
  userId: string,
  courseId: string,
  db: Pick<Prisma.TransactionClient, 'order'> = prisma,
) {
  const courses = { some: { id: courseId } };
  const order = await db.order.findFirst({
    where: {
      ...enrolledOrders(userId),
      items: { some: { product: { OR: [{ courses }, { bundleItems: { some: { courses } } }] } } },
    },
    select: { id: true },
  });
  return Boolean(order);
}

export async function canTakeExam(userId: string, exam: { id: string; courseId: string }) {
  if (!(await hasEnrollment(userId, exam.courseId))) return false;
  const nodes = await prisma.roadmapNode.findMany({
    where: { examId: exam.id, roadmap: { courseId: exam.courseId, isPublished: true } },
    select: { id: true, roadmapId: true },
  });
  if (!nodes.length) return true;
  const { syncUserRoadmapProgress } = await import('../roadmaps/roadmap_builder.service.js');
  const progress = await syncUserRoadmapProgress(userId, nodes[0].roadmapId);
  return Boolean(progress?.nodesProgress.some(p =>
    p.status !== 'LOCKED' && nodes.some(n => n.id === p.nodeId)));
}

