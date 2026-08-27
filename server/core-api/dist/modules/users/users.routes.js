import { prisma } from '../../database/index.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
export const userRoutes = async (fastify) => {
    // Get Current User Profile
    fastify.get('/me', {
        preHandler: [authenticate],
        schema: {
            tags: ['Users'],
            summary: 'Get current user full profile',
        },
    }, async (request, reply) => {
        const user = await prisma.user.findUnique({
            where: { id: request.authUser.id },
            include: {
                certificates: true,
                lessonProgress: true,
                orders: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                },
            },
        });
        if (!user) {
            return reply.status(404).send({ error: 'User not found' });
        }
        return { user };
    });
    // Update Profile
    fastify.patch('/me', {
        preHandler: [authenticate],
        schema: {
            tags: ['Users'],
            summary: 'Update current user profile info',
            body: {
                type: 'object',
                properties: {
                    name: { type: 'string' },
                    avatar: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { name, avatar } = request.body;
        const updated = await prisma.user.update({
            where: { id: request.authUser.id },
            data: {
                ...(name !== undefined && { name }),
                ...(avatar !== undefined && { avatar }),
            },
        });
        return { user: updated };
    });
    // Admin List Users
    fastify.get('/', {
        preHandler: [requireRoles('ADMIN')],
        schema: {
            tags: ['Users'],
            summary: 'Admin list all users with pagination and search',
            querystring: {
                type: 'object',
                properties: {
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 20 },
                    search: { type: 'string' },
                    role: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { page = 1, limit = 20, search, role } = request.query;
        const skip = (Number(page) - 1) * Number(limit);
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { mobile: { contains: search } },
            ];
        }
        if (role) {
            where.role = role;
        }
        const [users, total] = await Promise.all([
            prisma.user.findMany({
                where,
                skip,
                take: Number(limit),
                orderBy: { createdAt: 'desc' },
                include: {
                    _count: {
                        select: { orders: true, certificates: true, posts: true },
                    },
                },
            }),
            prisma.user.count({ where }),
        ]);
        return {
            users,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    });
    // Admin Update User Role
    fastify.patch('/:id/role', {
        preHandler: [requireRoles('ADMIN')],
        schema: {
            tags: ['Users'],
            summary: 'Admin update user role',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
            body: {
                type: 'object',
                required: ['role'],
                properties: {
                    role: {
                        type: 'string',
                        enum: ['USER', 'WRITER', 'SUPER_WRITER', 'ADMIN', 'AGENT'],
                    },
                },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const { role } = request.body;
        const user = await prisma.user.update({
            where: { id },
            data: { role },
        });
        return { user };
    });
};
