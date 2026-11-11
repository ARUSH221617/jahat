import { prisma } from '../../database/index.js';
import { authenticate } from '../../middleware/auth.js';
export const notificationsRoutes = async (fastify) => {
    // Get User Notifications and unread counter
    fastify.get('/', {
        preHandler: [authenticate],
        schema: {
            tags: ['Notifications'],
            summary: 'Get user notifications and unread counter',
            querystring: {
                type: 'object',
                properties: {
                    page: { type: 'integer', minimum: 1, default: 1 },
                    limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
                    unreadOnly: { type: 'boolean', default: false },
                },
            },
        },
    }, async (request) => {
        const userId = request.authUser.id;
        const { page = 1, limit = 50, unreadOnly = false } = request.query || {};
        const [notifications, unreadCount] = await Promise.all([
            prisma.notification.findMany({
                where: {
                    userId,
                    ...(unreadOnly ? { read: false } : {}),
                },
                orderBy: { createdAt: 'desc' },
                take: Number(limit),
                skip: (Number(page) - 1) * Number(limit),
            }),
            prisma.notification.count({
                where: { userId, read: false },
            }),
        ]);
        return { notifications, unreadCount };
    });
    // Mark single notification as read (supports both PATCH and PUT)
    const markAsReadHandler = async (request, reply) => {
        const { id } = request.params;
        const userId = request.authUser.id;
        const result = await prisma.notification.updateMany({
            where: { id, userId },
            data: { read: true },
        });
        if (result.count === 0) {
            return reply.status(404).send({ error: 'Notification not found' });
        }
        return { success: true };
    };
    fastify.patch('/:id/read', {
        preHandler: [authenticate],
        schema: {
            tags: ['Notifications'],
            summary: 'Mark single notification as read',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, markAsReadHandler);
    fastify.put('/:id/read', {
        preHandler: [authenticate],
        schema: {
            tags: ['Notifications'],
            summary: 'Mark single notification as read (PUT fallback)',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, markAsReadHandler);
    // Mark all notifications as read (supports both POST and PUT)
    const markAllHandler = async (request) => {
        const userId = request.authUser.id;
        await prisma.notification.updateMany({
            where: { userId, read: false },
            data: { read: true },
        });
        return { success: true };
    };
    fastify.post('/read-all', {
        preHandler: [authenticate],
        schema: {
            tags: ['Notifications'],
            summary: 'Mark all notifications as read',
        },
    }, markAllHandler);
    fastify.put('/read-all', {
        preHandler: [authenticate],
        schema: {
            tags: ['Notifications'],
            summary: 'Mark all notifications as read (PUT fallback)',
        },
    }, markAllHandler);
};
