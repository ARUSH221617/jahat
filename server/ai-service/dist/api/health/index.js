import { modelProviderManager } from '../../providers/index.js';
export const healthRoutes = async (fastify) => {
    fastify.get('/', async () => {
        return {
            status: 'ok',
            service: 'ai-service',
            timestamp: new Date().toISOString(),
        };
    });
    fastify.get('/ready', async (request, reply) => {
        const circuits = modelProviderManager.getCircuitStatuses();
        const hasAvailableProvider = circuits.some((c) => c.state !== 'OPEN');
        if (!hasAvailableProvider) {
            return reply.status(503).send({
                status: 'degraded',
                message: 'All AI model circuit breakers are currently OPEN',
                circuits,
            });
        }
        return {
            status: 'ready',
            circuits,
            timestamp: new Date().toISOString(),
        };
    });
    fastify.get('/live', async () => {
        return {
            status: 'alive',
            uptime: process.uptime(),
            memory: process.memoryUsage(),
        };
    });
};
