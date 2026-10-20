import { prisma } from '../../database/index.js';
import { authenticate, requirePermission, requireRoles } from '../../middleware/auth.js';
export const examRoutes = async (fastify) => {
    // Get In-video Quizzes for a lesson
    fastify.get('/lessons/:lessonId/quizzes', {
        schema: {
            tags: ['Exams'],
            summary: 'Get all in-video quizzes for a lesson',
            params: {
                type: 'object',
                required: ['lessonId'],
                properties: { lessonId: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { lessonId } = request.params;
        const quizzes = await prisma.inVideoQuiz.findMany({
            where: { lessonId },
            orderBy: { timestampSec: 'asc' },
        });
        return { quizzes };
    });
    // Admin/Instructor Create In-video Quiz
    fastify.post('/lessons/:lessonId/quizzes', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER'), requirePermission('exams.access')],
        schema: {
            tags: ['Exams'],
            summary: 'Create an in-video quiz checkpoint',
            params: {
                type: 'object',
                required: ['lessonId'],
                properties: { lessonId: { type: 'string' } },
            },
            body: {
                type: 'object',
                required: ['timestampSec', 'question', 'options'],
                properties: {
                    timestampSec: { type: 'number' },
                    question: { type: 'string' },
                    type: { type: 'string', default: 'MULTIPLE_CHOICE' },
                    options: {
                        type: 'array',
                        items: {
                            type: 'object',
                            required: ['id', 'text', 'isCorrect'],
                            properties: {
                                id: { type: 'string' },
                                text: { type: 'string' },
                                isCorrect: { type: 'boolean' },
                            },
                        },
                    },
                    explanation: { type: 'string' },
                    xpReward: { type: 'number', default: 10 },
                },
            },
        },
    }, async (request, reply) => {
        const { lessonId } = request.params;
        const body = request.body;
        const quiz = await prisma.inVideoQuiz.create({
            data: {
                lessonId,
                timestampSec: body.timestampSec,
                question: body.question,
                type: body.type || 'MULTIPLE_CHOICE',
                options: body.options,
                explanation: body.explanation || null,
                xpReward: body.xpReward || 10,
            },
        });
        return reply.status(201).send({ quiz });
    });
    // Submit Answer & Scoring
    fastify.post('/quizzes/:quizId/submit', {
        preHandler: [authenticate],
        schema: {
            tags: ['Exams'],
            summary: 'Submit quiz answer and calculate score / XP',
            params: {
                type: 'object',
                required: ['quizId'],
                properties: { quizId: { type: 'string' } },
            },
            body: {
                type: 'object',
                required: ['selectedOptionId'],
                properties: {
                    selectedOptionId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { quizId } = request.params;
        const { selectedOptionId } = request.body;
        const userId = request.authUser.id;
        const quiz = await prisma.inVideoQuiz.findUnique({
            where: { id: quizId },
        });
        if (!quiz) {
            return reply.status(404).send({ error: 'Quiz not found' });
        }
        const options = quiz.options || [];
        const chosen = options.find((o) => o.id === selectedOptionId);
        const isCorrect = chosen?.isCorrect ?? false;
        const xpEarned = isCorrect ? quiz.xpReward : 0;
        const submission = await prisma.userInVideoAnswer.upsert({
            where: { userId_quizId: { userId, quizId } },
            update: {
                selectedOpt: selectedOptionId,
                isCorrect,
                xpEarned,
            },
            create: {
                userId,
                quizId,
                selectedOpt: selectedOptionId,
                isCorrect,
                xpEarned,
            },
        });
        return {
            isCorrect,
            xpEarned,
            explanation: quiz.explanation,
            submission,
        };
    });
    // POST /api/v1/exams/submissions/:id/grade (Teacher & Admin Grading Studio)
    fastify.post('/submissions/:id/grade', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('exams.access')],
        schema: {
            tags: ['Exams'],
            summary: 'Grade a student exam submission (Paper upload or descriptive test)',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
            body: {
                type: 'object',
                required: ['score'],
                properties: {
                    score: { type: 'number' },
                    feedback: { type: 'string' },
                    isPassed: { type: 'boolean' },
                },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const { score, feedback, isPassed = score >= 75 } = request.body;
        const existingSubmission = await prisma.examSubmission.findUnique({
            where: { id },
        });
        if (!existingSubmission) {
            return reply.status(404).send({ success: false, error: 'SUBMISSION_NOT_FOUND', message: 'پاسخنامه مورد نظر یافت نشد' });
        }
        const updatedSubmission = await prisma.examSubmission.update({
            where: { id },
            data: {
                totalScore: score,
                isPassed,
                feedback: feedback || null,
                status: 'GRADED',
                submittedAt: new Date(),
            },
        });
        return {
            success: true,
            data: updatedSubmission,
        };
    });
};
