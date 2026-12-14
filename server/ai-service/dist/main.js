import 'dotenv/config';
import Fastify from 'fastify';
import { audioRoutes } from './api/audio/index.js';
import { chatRoutes } from './api/chat/index.js';
import { quizRoutes } from './api/quiz/index.js';
import { examRoutes } from './api/exam/index.js';
import { healthRoutes } from './api/health/index.js';
import { biomeAgentRoutes } from './api/biome-agent/index.js';
import { startWorkers } from './workers/index.js';
export async function buildServer() {
    const fastify = Fastify({
        logger: process.env.NODE_ENV !== 'test',
    });
    // Register synchronous AI API routes
    await fastify.register(healthRoutes, { prefix: '/ai/v1/health' });
    await fastify.register(chatRoutes, { prefix: '/ai/v1/chat' });
    await fastify.register(quizRoutes, { prefix: '/ai/v1/quiz' });
    await fastify.register(examRoutes, { prefix: '/ai/v1/exam' });
    await fastify.register(audioRoutes, { prefix: '/ai/v1/audio' });
    await fastify.register(biomeAgentRoutes, { prefix: '/ai/v1/biome-agent' });
    return fastify;
}
async function start() {
    try {
        const server = await buildServer();
        const port = Number(process.env.PORT || 3002);
        const host = process.env.HOST || '0.0.0.0';
        await server.listen({ port, host });
        console.info(`[AI Service] HTTP server listening on http://${host}:${port}`);
        // Start background BullMQ workers
        startWorkers();
    }
    catch (err) {
        console.error('[AI Service] Failed to start:', err);
        process.exit(1);
    }
}
if (process.env.NODE_ENV !== 'test') {
    start();
}
