import { authenticate, optionalAuthenticate, requireRoles } from '../../middleware/auth.js';
import { listComments, createComment, toggleCommentVote, getBatchCommentVoteStats, listAdminComments, updateComment, deleteComment, } from './comments.service.js';
export const commentRoutes = async (fastify) => {
    // GET /api/v1/comments
    // List approved comments for course, lesson, post, product, etc.
    fastify.get('/', {
        schema: {
            tags: ['Comments'],
            summary: 'List approved discussion or student lesson comments',
            querystring: {
                type: 'object',
                properties: {
                    type: { type: 'string' },
                    targetType: { type: 'string' },
                    connectId: { type: 'string' },
                    targetId: { type: 'string' },
                    status: { type: 'string', default: 'APPROVED' },
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 50 },
                },
            },
        },
    }, async (request, reply) => {
        await optionalAuthenticate(request);
        const query = request.query;
        const resolvedType = query.type || query.targetType;
        const resolvedConnectId = query.connectId || query.targetId;
        try {
            const result = await listComments({
                type: resolvedType,
                connectId: resolvedConnectId,
                status: query.status,
                page: query.page,
                limit: query.limit,
                userId: request.authUser?.id,
                isAdmin: request.authUser?.role === 'ADMIN',
            });
            return {
                success: true,
                comments: result.comments,
                pagination: result.pagination,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (message === 'AUTH_REQUIRED_FOR_STUDENT_COMMENTS') {
                return reply.status(401).send({
                    success: false,
                    error: 'AUTH_REQUIRED',
                    message: 'برای مشاهده دیدگاه‌های این دوره ابتدا وارد حساب کاربری خود شوید.',
                });
            }
            if (message === 'ENROLLMENT_REQUIRED') {
                return reply.status(403).send({
                    success: false,
                    error: 'ENROLLMENT_REQUIRED',
                    message: 'دسترسی به دیدگاه‌های این دوره تنها برای دانشجویان خریدار دوره امکان‌پذیر است.',
                });
            }
            return reply.status(500).send({
                success: false,
                error: 'FETCH_COMMENTS_FAILED',
                message: 'خطا در بارگذاری دیدگاه‌ها',
            });
        }
    });
    // POST /api/v1/comments
    // Create a new comment or reply (with optional timestamp & rating)
    fastify.post('/', {
        preHandler: [authenticate],
        schema: {
            tags: ['Comments'],
            summary: 'Submit a new comment, student lesson question, or reply',
            body: {
                type: 'object',
                required: ['content'],
                properties: {
                    content: { type: 'string' },
                    type: { type: 'string' },
                    targetType: { type: 'string' },
                    connectId: { type: 'string' },
                    targetId: { type: 'string' },
                    parentId: { type: 'string' },
                    rating: { type: 'number' },
                    timestampSec: { type: 'number' },
                    timestampSeconds: { type: 'number' },
                },
            },
        },
    }, async (request, reply) => {
        const user = request.authUser;
        const body = request.body;
        const resolvedType = body.type || body.targetType || (body.parentId ? '' : 'course');
        const resolvedConnectId = body.connectId || body.targetId || '';
        const resolvedTimestamp = body.timestampSec ?? body.timestampSeconds ?? null;
        if (!resolvedConnectId && !body.parentId) {
            return reply.status(400).send({
                success: false,
                error: 'MISSING_CONNECT_ID',
                message: 'شناسه هدف (connectId یا targetId) الزامی است.',
            });
        }
        try {
            const comment = await createComment({
                userId: user.id,
                content: body.content,
                type: resolvedType,
                connectId: resolvedConnectId,
                parentId: body.parentId,
                rating: body.rating,
                timestampSec: resolvedTimestamp,
                userRole: user.role,
            });
            return reply.status(201).send({
                success: true,
                comment,
                ...comment,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (message === 'ENROLLMENT_REQUIRED') {
                return reply.status(403).send({
                    success: false,
                    error: 'ENROLLMENT_REQUIRED',
                    message: 'ثبت دیدگاه در این بخش تنها برای دانشجویانی که این دوره را خریداری کرده‌اند امکان‌پذیر است.',
                });
            }
            if (message === 'CONTENT_REQUIRED') {
                return reply.status(400).send({
                    success: false,
                    error: 'CONTENT_REQUIRED',
                    message: 'متن دیدگاه نمی‌تواند خالی باشد.',
                });
            }
            return reply.status(500).send({
                success: false,
                error: 'CREATE_COMMENT_FAILED',
                message: 'خطا در ثبت دیدگاه',
            });
        }
    });
    // GET /api/v1/comments/:id/vote
    fastify.get('/:id/vote', {
        schema: {
            tags: ['Comments'],
            summary: 'Get like and dislike stats for comment',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request) => {
        await optionalAuthenticate(request);
        const { id } = request.params;
        const stats = await getBatchCommentVoteStats([id], request.authUser?.id);
        return {
            success: true,
            ...(stats[id] || { likes: 0, dislikes: 0, userVote: null }),
        };
    });
    // POST /api/v1/comments/:id/vote
    fastify.post('/:id/vote', {
        preHandler: [authenticate],
        schema: {
            tags: ['Comments'],
            summary: 'Toggle or cast like/dislike vote on comment',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
            body: {
                type: 'object',
                properties: {
                    type: { type: 'string', enum: ['LIKE', 'DISLIKE'], default: 'LIKE' },
                },
            },
        },
    }, async (request, reply) => {
        const user = request.authUser;
        const { id } = request.params;
        const body = request.body || {};
        const voteType = body.type === 'DISLIKE' ? 'DISLIKE' : 'LIKE';
        try {
            const stats = await toggleCommentVote(id, user.id, voteType);
            return {
                success: true,
                ...stats,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (message === 'COMMENT_NOT_FOUND') {
                return reply.status(404).send({
                    success: false,
                    error: 'NOT_FOUND',
                    message: 'دیدگاه مورد نظر یافت نشد.',
                });
            }
            return reply.status(500).send({
                success: false,
                error: 'VOTE_FAILED',
                message: 'خطا در ثبت رأی دیدگاه',
            });
        }
    });
    // GET /api/v1/comments/admin
    fastify.get('/admin', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER')],
        schema: {
            tags: ['Comments'],
            summary: 'Admin paginated list of comments with keyword search',
            querystring: {
                type: 'object',
                properties: {
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 20 },
                    search: { type: 'string' },
                    type: { type: 'string' },
                    status: { type: 'string' },
                },
            },
        },
    }, async (request) => {
        const query = request.query;
        const result = await listAdminComments(query);
        return {
            success: true,
            comments: result.comments,
            pagination: result.pagination,
        };
    });
    // PUT /api/v1/comments/:id
    fastify.put('/:id', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER')],
        schema: {
            tags: ['Comments'],
            summary: 'Admin moderate comment status or update content',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
            body: {
                type: 'object',
                properties: {
                    status: { type: 'string' },
                    content: { type: 'string' },
                    showOnLanding: { type: 'boolean' },
                },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const body = request.body;
        try {
            const updated = await updateComment(id, body);
            return {
                success: true,
                comment: updated,
            };
        }
        catch (err) {
            return reply.status(500).send({
                success: false,
                error: 'UPDATE_FAILED',
                message: 'خطا در بروزرسانی دیدگاه',
            });
        }
    });
    // DELETE /api/v1/comments/:id
    fastify.delete('/:id', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER')],
        schema: {
            tags: ['Comments'],
            summary: 'Admin delete comment',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        try {
            await deleteComment(id);
            return {
                success: true,
                message: 'دیدگاه با موفقیت حذف شد.',
            };
        }
        catch (err) {
            return reply.status(500).send({
                success: false,
                error: 'DELETE_FAILED',
                message: 'خطا در حذف دیدگاه',
            });
        }
    });
};
