import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { checkPgVector } from '../../database/index.js';

export const healthRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get(
    '/',
    {
      schema: {
        tags: ['Health'],
        summary: 'Core API health status',
      },
    },
    async () => {
      return { status: 'OK', timestamp: new Date().toISOString() };
    }
  );

  fastify.get(
    '/ready',
    {
      schema: {
        tags: ['Health'],
        summary: 'Readiness check verifying database and pgvector',
      },
    },
    async (request, reply) => {
      const isPgVector = await checkPgVector();
      if (isPgVector) {
        return { status: 'READY', database: 'OK', pgvector: 'OK' };
      }
      return reply.status(503).send({ status: 'NOT_READY', database: 'ERROR' });
    }
  );

  fastify.get(
    '/live',
    {
      schema: {
        tags: ['Health'],
        summary: 'Liveness check',
      },
    },
    async () => {
      return { status: 'LIVE' };
    }
  );
};
