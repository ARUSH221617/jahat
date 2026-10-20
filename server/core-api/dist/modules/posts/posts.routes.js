import { prisma } from '../../database/index.js';
import { requirePermission, requireRoles } from '../../middleware/auth.js';
import { requireServiceAuth } from '../../middleware/service-auth.js';
export const postRoutes = async (fastify) => {
    // Public List Published Posts
    fastify.get('/', {
        schema: {
            tags: ['Posts'],
            summary: 'List published blog posts with pagination & filters',
            querystring: {
                type: 'object',
                properties: {
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 10 },
                    category: { type: 'string' },
                    tag: { type: 'string' },
                    search: { type: 'string' },
                },
            },
        },
    }, async (request) => {
        const { page = 1, limit = 10, category, tag, search } = request.query;
        const skip = (Number(page) - 1) * Number(limit);
        const where = { status: 'PUBLISHED' };
        if (category) {
            where.categories = { some: { slug: category } };
        }
        if (tag) {
            where.tags = { some: { slug: tag } };
        }
        if (search) {
            where.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { content: { contains: search, mode: 'insensitive' } },
            ];
        }
        const [posts, total] = await Promise.all([
            prisma.post.findMany({
                where,
                skip,
                take: Number(limit),
                orderBy: { publishedAt: 'desc' },
                include: {
                    author: { select: { id: true, name: true, avatar: true } },
                    categories: true,
                    tags: true,
                },
            }),
            prisma.post.count({ where }),
        ]);
        return {
            posts,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    });
    // Get Single Post by Slug or ID
    fastify.get('/:slugOrId', {
        schema: {
            tags: ['Posts'],
            summary: 'Get single blog post details',
            params: {
                type: 'object',
                required: ['slugOrId'],
                properties: { slugOrId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { slugOrId } = request.params;
        const post = await prisma.post.findFirst({
            where: {
                OR: [{ id: slugOrId }, { slug: slugOrId }],
            },
            include: {
                author: { select: { id: true, name: true, avatar: true } },
                categories: true,
                tags: true,
            },
        });
        if (!post) {
            return reply.status(404).send({ error: 'Post not found' });
        }
        return { post };
    });
    // Admin/Writer List All Posts (Draft, Preview, Published)
    fastify.get('/admin/all', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER'), requirePermission('blog.create')],
        schema: {
            tags: ['Posts'],
            summary: 'Admin list all posts (all statuses)',
            querystring: {
                type: 'object',
                properties: {
                    status: { type: 'string' },
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 20 },
                },
            },
        },
    }, async (request) => {
        const { status, page = 1, limit = 20 } = request.query;
        const skip = (Number(page) - 1) * Number(limit);
        const where = {};
        if (status)
            where.status = status;
        const [posts, total] = await Promise.all([
            prisma.post.findMany({
                where,
                skip,
                take: Number(limit),
                orderBy: { updatedAt: 'desc' },
                include: {
                    author: { select: { id: true, name: true } },
                    categories: true,
                    tags: true,
                },
            }),
            prisma.post.count({ where }),
        ]);
        return {
            posts,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    });
    // Internal Service / AI Route to create draft post
    fastify.post('/internal/draft', {
        preHandler: [requireServiceAuth(['posts:create:draft', 'ai:execute'])],
        schema: {
            tags: ['Posts'],
            summary: 'Scoped internal service endpoint to create AI generated draft post',
        },
    }, async (request, reply) => {
        const body = request.body;
        // Find or assign admin user as system author
        const admin = await prisma.user.findFirst({
            where: { role: 'ADMIN' },
        });
        const authorId = body.authorId || admin?.id;
        if (!authorId) {
            return reply.status(400).send({ error: 'System author not found' });
        }
        const slug = body.slug || body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const post = await prisma.post.create({
            data: {
                title: body.title,
                slug,
                excerpt: body.excerpt || null,
                content: body.content,
                featuredImage: body.featuredImage || null,
                status: 'DRAFT',
                metaTitle: body.metaTitle || body.title,
                metaDescription: body.metaDescription || body.excerpt || null,
                authorId,
                categories: body.categoryIds?.length
                    ? { connect: body.categoryIds.map((id) => ({ id })) }
                    : undefined,
                tags: body.tagIds?.length
                    ? { connect: body.tagIds.map((id) => ({ id })) }
                    : undefined,
            },
        });
        return reply.status(201).send({ post });
    });
    // Create Post (Writer / Admin)
    fastify.post('/', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER'), requirePermission('blog.create')],
        schema: {
            tags: ['Posts'],
            summary: 'Create a new blog post',
            body: {
                type: 'object',
                required: ['title', 'content'],
                properties: {
                    title: { type: 'string' },
                    slug: { type: 'string' },
                    excerpt: { type: 'string' },
                    content: { type: 'string' },
                    featuredImage: { type: 'string' },
                    status: { type: 'string', enum: ['DRAFT', 'PREVIEW', 'PUBLISHED'] },
                    metaTitle: { type: 'string' },
                    metaDescription: { type: 'string' },
                    categoryIds: { type: 'array', items: { type: 'string' } },
                    tagIds: { type: 'array', items: { type: 'string' } },
                },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const authorId = request.authUser.id;
        const isWriter = request.authUser.role === 'WRITER';
        // WRITER must go through DRAFT or PostAction proposal
        const initialStatus = isWriter ? 'DRAFT' : body.status || 'DRAFT';
        const slug = body.slug || body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const post = await prisma.post.create({
            data: {
                title: body.title,
                slug,
                excerpt: body.excerpt || null,
                content: body.content,
                featuredImage: body.featuredImage || null,
                status: initialStatus,
                publishedAt: initialStatus === 'PUBLISHED' ? new Date() : null,
                metaTitle: body.metaTitle || null,
                metaDescription: body.metaDescription || null,
                authorId,
                categories: body.categoryIds?.length
                    ? { connect: body.categoryIds.map((id) => ({ id })) }
                    : undefined,
                tags: body.tagIds?.length
                    ? { connect: body.tagIds.map((id) => ({ id })) }
                    : undefined,
            },
        });
        return reply.status(201).send({ post });
    });
    // Update Post
    fastify.put('/:id', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER'), requirePermission('blog.edit')],
        schema: {
            tags: ['Posts'],
            summary: 'Update blog post',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const body = request.body;
        const existing = await prisma.post.findUnique({ where: { id } });
        if (!existing) {
            return reply.status(404).send({ error: 'Post not found' });
        }
        const updated = await prisma.post.update({
            where: { id },
            data: {
                title: body.title !== undefined ? body.title : undefined,
                slug: body.slug !== undefined ? body.slug : undefined,
                excerpt: body.excerpt !== undefined ? body.excerpt : undefined,
                content: body.content !== undefined ? body.content : undefined,
                featuredImage: body.featuredImage !== undefined ? body.featuredImage : undefined,
                status: body.status !== undefined ? body.status : undefined,
                publishedAt: body.status === 'PUBLISHED' && !existing.publishedAt ? new Date() : undefined,
                metaTitle: body.metaTitle !== undefined ? body.metaTitle : undefined,
                metaDescription: body.metaDescription !== undefined ? body.metaDescription : undefined,
            },
        });
        return { post: updated };
    });
    // Delete Post
    fastify.delete('/:id', {
        preHandler: [requireRoles('ADMIN'), requirePermission('blog.delete')],
        schema: {
            tags: ['Posts'],
            summary: 'Delete blog post (Admin only)',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { id } = request.params;
        await prisma.post.delete({ where: { id } });
        return { success: true, message: 'Post deleted successfully' };
    });
};
