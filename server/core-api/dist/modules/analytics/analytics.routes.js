import { prisma } from '../../database/index.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
export const analyticsRoutes = async (fastify) => {
    // Track Lesson Progress
    fastify.post('/progress/lesson', {
        preHandler: [authenticate],
        schema: {
            tags: ['Analytics'],
            summary: 'Record or update user lesson progress and watch time',
            body: {
                type: 'object',
                required: ['lessonId', 'progress', 'currentTime'],
                properties: {
                    lessonId: { type: 'string' },
                    progress: { type: 'number', minimum: 0, maximum: 100 },
                    currentTime: { type: 'number', minimum: 0 },
                    completed: { type: 'boolean' },
                },
            },
        },
    }, async (request) => {
        const { lessonId, progress, currentTime, completed } = request.body;
        const userId = request.authUser.id;
        const isCompleted = completed || progress >= 90;
        const record = await prisma.lessonProgress.upsert({
            where: { userId_lessonId: { userId, lessonId } },
            update: {
                progress,
                currentTime,
                completed: isCompleted,
                lastWatchedAt: new Date(),
            },
            create: {
                userId,
                lessonId,
                progress,
                currentTime,
                completed: isCompleted,
            },
        });
        return { success: true, progress: record };
    });
    // Get User Progress for a Course
    fastify.get('/progress/course/:courseId', {
        preHandler: [authenticate],
        schema: {
            tags: ['Analytics'],
            summary: 'Get current user progress for a course',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { courseId } = request.params;
        const userId = request.authUser.id;
        const course = await prisma.course.findUnique({
            where: { id: courseId },
            include: {
                chapters: {
                    include: {
                        lessons: {
                            include: {
                                progress: { where: { userId } },
                            },
                        },
                    },
                },
            },
        });
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        let totalLessons = 0;
        let completedLessons = 0;
        const chapterDetails = course.chapters.map((ch) => {
            const lessonItems = ch.lessons.map((les) => {
                totalLessons++;
                const p = les.progress[0];
                if (p?.completed)
                    completedLessons++;
                return {
                    lessonId: les.id,
                    title: les.title,
                    duration: les.duration,
                    progress: p?.progress || 0,
                    currentTime: p?.currentTime || 0,
                    completed: p?.completed || false,
                };
            });
            return {
                chapterId: ch.id,
                title: ch.title,
                lessons: lessonItems,
            };
        });
        const overallPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
        return {
            courseId,
            totalLessons,
            completedLessons,
            overallPercent,
            chapters: chapterDetails,
        };
    });
    // Admin Dashboard Overview Metrics
    fastify.get('/dashboard', {
        preHandler: [requireRoles('ADMIN')],
        schema: {
            tags: ['Analytics'],
            summary: 'Admin dashboard overview statistics',
        },
    }, async () => {
        const [totalUsers, totalCourses, totalOrders, totalPosts, recentOrders] = await Promise.all([
            prisma.user.count(),
            prisma.course.count(),
            prisma.order.count(),
            prisma.post.count(),
            prisma.order.findMany({
                take: 5,
                orderBy: { createdAt: 'desc' },
                include: { user: { select: { id: true, name: true, mobile: true } } },
            }),
        ]);
        return {
            metrics: {
                totalUsers,
                totalCourses,
                totalOrders,
                totalPosts,
            },
            recentOrders,
        };
    });
};
