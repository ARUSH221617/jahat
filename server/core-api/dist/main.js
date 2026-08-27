import Fastify from 'fastify';
import cors from '@fastify/cors';
import dotenv from 'dotenv';
import { checkPgVector } from './database/index.js';
dotenv.config();
const fastify = Fastify({
    logger: true,
});
await fastify.register(cors, {
    origin: '*',
});
fastify.get('/api/v1/health', async () => {
    return { status: 'OK' };
});
fastify.get('/api/v1/health/ready', async (request, reply) => {
    const isPgVector = await checkPgVector();
    if (isPgVector) {
        return { status: 'READY', database: 'OK', pgvector: 'OK' };
    }
    return reply.status(503).send({ status: 'NOT_READY', database: 'ERROR' });
});
fastify.get('/api/v1/health/live', async () => {
    return { status: 'LIVE' };
});
const start = async () => {
    try {
        const port = process.env.PORT ? parseInt(process.env.PORT) : 3001;
        const host = process.env.HOST || '0.0.0.0';
        await fastify.listen({ port, host });
    }
    catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};
start();
