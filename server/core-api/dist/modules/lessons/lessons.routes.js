import { authenticate } from '../../middleware/auth.js';
import { getLessonStream, saveProgressPing } from './lessons.service.js';
export const lessonRoutes = async (fastify) => {
    // GET /api/v1/lessons/:id/stream
    fastify.get('/:id/stream', {
        schema: {
            tags: ['Courses'],
            summary: 'Resolve authenticated HLS video stream for lesson',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        // Optional authentication: read token if present
        let userId;
        const authHeader = request.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const token = authHeader.substring(7);
                const decoded = request.server.jwt.verify(token);
                userId = decoded.id;
            }
            catch {
                // Unauthenticated guest request
            }
        }
        try {
            const streamData = await getLessonStream(id, userId);
            return {
                success: true,
                data: streamData,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (message === 'LESSON_NOT_FOUND') {
                return reply.status(404).send({ success: false, error: 'LESSON_NOT_FOUND', message: 'درس مورد نظر یافت نشد' });
            }
            if (message === 'AUTHENTICATION_REQUIRED') {
                return reply.status(401).send({ success: false, error: 'AUTH_REQUIRED', message: 'برای مشاهده این درس باید وارد حساب کاربری خود شوید' });
            }
            if (message === 'ENROLLMENT_REQUIRED') {
                return reply.status(403).send({ success: false, error: 'ENROLLMENT_REQUIRED', message: 'برای مشاهده این درس باید ابتدا دوره را خریداری کنید' });
            }
            return reply.status(500).send({ success: false, error: 'STREAM_RESOLVE_FAILED', message });
        }
    });
    // POST /api/v1/lessons/progress/ping or /api/v1/progress/ping
    fastify.post('/progress/ping', {
        preHandler: [authenticate],
        schema: {
            tags: ['Analytics'],
            summary: 'Ping lesson playback timestamp and completion status',
            body: {
                type: 'object',
                required: ['lessonId', 'timestampSeconds'],
                properties: {
                    lessonId: { type: 'string' },
                    timestampSeconds: { type: 'number' },
                    completed: { type: 'boolean', default: false },
                },
            },
        },
    }, async (request, reply) => {
        const userId = request.authUser.id;
        const { lessonId, timestampSeconds, completed } = request.body;
        try {
            const result = await saveProgressPing(userId, lessonId, Math.floor(timestampSeconds), completed);
            return {
                success: true,
                data: result,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return reply.status(500).send({ success: false, error: 'PING_FAILED', message });
        }
    });
};
