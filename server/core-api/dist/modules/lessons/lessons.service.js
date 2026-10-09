import { prisma } from '../../database/index.js';
export async function getLessonStream(lessonId, userId) {
    const lesson = await prisma.courseLesson.findUnique({
        where: { id: lessonId },
        include: {
            mediaAsset: true,
            chapter: {
                include: {
                    course: {
                        include: { product: true },
                    },
                },
            },
        },
    });
    if (!lesson) {
        throw new Error('LESSON_NOT_FOUND');
    }
    // Access check: Free preview or active enrollment
    if (!lesson.isFreePreview && userId) {
        const hasAccess = await prisma.order.findFirst({
            where: {
                userId,
                status: 'COMPLETED',
                items: {
                    some: {
                        productId: lesson.chapter.course.productId,
                    },
                },
            },
        });
        const isStaff = await prisma.user.findFirst({
            where: {
                id: userId,
                role: { in: ['ADMIN', 'SUPER_WRITER'] },
            },
        });
        if (!hasAccess && !isStaff) {
            throw new Error('ENROLLMENT_REQUIRED');
        }
    }
    else if (!lesson.isFreePreview && !userId) {
        throw new Error('AUTHENTICATION_REQUIRED');
    }
    // Stream URL preference: Transcoded HLS master playlist, then raw videoUrl
    const streamUrl = lesson.mediaAsset?.hlsMasterUrl ||
        lesson.videoUrl ||
        'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';
    let savedPositionSeconds = 0;
    let isCompleted = false;
    if (userId) {
        const userProgress = await prisma.lessonProgress.findUnique({
            where: {
                userId_lessonId: {
                    userId,
                    lessonId,
                },
            },
        });
        if (userProgress) {
            savedPositionSeconds = userProgress.currentTime;
            isCompleted = userProgress.completed;
        }
    }
    return {
        lessonId: lesson.id,
        title: lesson.title,
        streamUrl,
        savedPositionSeconds,
        isCompleted,
        transcriptUrl: lesson.attachmentUrl,
        durationSeconds: (lesson.duration || 0) * 60,
    };
}
export async function saveProgressPing(userId, lessonId, timestampSeconds, completed = false) {
    await prisma.lessonProgress.upsert({
        where: {
            userId_lessonId: {
                userId,
                lessonId,
            },
        },
        update: {
            currentTime: timestampSeconds,
            completed: completed || undefined,
        },
        create: {
            userId,
            lessonId,
            currentTime: timestampSeconds,
            completed,
        },
    });
    return { saved: true };
}
