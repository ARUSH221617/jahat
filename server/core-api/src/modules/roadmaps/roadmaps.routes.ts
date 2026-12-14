import { FastifyPluginAsync } from 'fastify';
import { prisma } from '../../database/index.js';
import { requireRoles, requirePermission } from '../../middleware/auth.js';

export const roadmapRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    {
      preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
      schema: {
        tags: ['Roadmap'],
        summary: 'List all course roadmaps for admin index',
      },
    },
    async () => {
      const roadmaps = await prisma.roadmap.findMany({
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          courseId: true,
          title: true,
          description: true,
          isPublished: true,
          updatedAt: true,
          course: {
            select: {
              id: true,
              product: { select: { title: true } },
            },
          },
          _count: {
            select: { nodes: true },
          },
        },
      });

      return { roadmaps };
    }
  );
};
