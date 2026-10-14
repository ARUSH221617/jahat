import { prisma } from '../../database/index.js';
export async function getLessonStream(lessonId, userId) {
    let lesson = await prisma.courseLesson.findUnique({
        where: { id: lessonId },
        include: {
            mediaAsset: true,
            videoChapters: { orderBy: { startTime: 'asc' } },
            inVideoQuizzes: { orderBy: { timestampSec: 'asc' } },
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
        // Check if lessonId is actually a RoadmapNode id
        const node = await prisma.roadmapNode.findUnique({
            where: { id: lessonId },
            include: {
                lesson: {
                    include: {
                        mediaAsset: true,
                        videoChapters: { orderBy: { startTime: 'asc' } },
                        inVideoQuizzes: { orderBy: { timestampSec: 'asc' } },
                        chapter: {
                            include: {
                                course: {
                                    include: { product: true },
                                },
                            },
                        },
                    },
                },
                roadmap: {
                    include: {
                        course: {
                            include: {
                                product: true,
                                chapters: {
                                    include: {
                                        lessons: {
                                            include: {
                                                mediaAsset: true,
                                                videoChapters: { orderBy: { startTime: 'asc' } },
                                                inVideoQuizzes: { orderBy: { timestampSec: 'asc' } },
                                                chapter: {
                                                    include: {
                                                        course: {
                                                            include: { product: true },
                                                        },
                                                    },
                                                },
                                            },
                                            orderBy: { order: 'asc' },
                                            take: 1,
                                        },
                                    },
                                    orderBy: { order: 'asc' },
                                },
                            },
                        },
                    },
                },
            },
        });
        if (node?.lesson) {
            lesson = node.lesson;
        }
        else if (node?.roadmap?.course?.chapters?.[0]?.lessons?.[0]) {
            lesson = node.roadmap.course.chapters[0].lessons[0];
        }
    }
    if (!lesson) {
        throw new Error('LESSON_NOT_FOUND');
    }
    // Access check: Free preview, free course, or active enrollment
    const isFreeCourse = lesson.chapter?.course?.product?.price === 0;
    if (!lesson.isFreePreview && !isFreeCourse && userId) {
        const hasAccess = await prisma.order.findFirst({
            where: {
                userId,
                status: { in: ['COMPLETED', 'SUCCESS'] },
                items: {
                    some: {
                        OR: [
                            { productId: lesson.chapter.course.productId || '' },
                            {
                                product: {
                                    courses: { some: { id: lesson.chapter.course.id } },
                                },
                            },
                            {
                                product: {
                                    bundleItems: {
                                        some: {
                                            OR: [
                                                { id: lesson.chapter.course.productId || '' },
                                                { courses: { some: { id: lesson.chapter.course.id } } },
                                            ],
                                        },
                                    },
                                },
                            },
                        ],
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
    else if (!lesson.isFreePreview && !isFreeCourse && !userId) {
        throw new Error('AUTHENTICATION_REQUIRED');
    }
    // Stream URL preference: Transcoded HLS master playlist, then raw videoUrl
    const localDefaultStreamUrl = '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8';
    let streamUrl = lesson.mediaAsset?.hlsMasterUrl ||
        lesson.videoUrl ||
        localDefaultStreamUrl;
    if (streamUrl.includes('test-streams.mux.dev')) {
        streamUrl = localDefaultStreamUrl;
    }
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXTAUTH_URL || process.env.CORE_API_URL || '';
    if (streamUrl.startsWith('/') && baseUrl) {
        const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
        streamUrl = `${cleanBase}${streamUrl}`;
    }
    let transcriptUrl = lesson.attachmentUrl;
    if (transcriptUrl && transcriptUrl.startsWith('/') && baseUrl) {
        const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
        transcriptUrl = `${cleanBase}${transcriptUrl}`;
    }
    let savedPositionSeconds = 0;
    let isCompleted = false;
    if (userId) {
        const userProgress = await prisma.lessonProgress.findUnique({
            where: {
                userId_lessonId: {
                    userId,
                    lessonId: lesson.id,
                },
            },
        });
        if (userProgress) {
            savedPositionSeconds = userProgress.currentTime;
            isCompleted = userProgress.completed;
        }
    }
    const chapters = (lesson.videoChapters || []).map((ch) => ({
        id: ch.id,
        lessonId: ch.lessonId,
        title: ch.title,
        startSeconds: ch.startTime,
        endSeconds: ch.endTime,
        startTime: ch.startTime,
        endTime: ch.endTime,
        order: ch.order,
        allowSkip: ch.isSkippable,
        isSkippable: ch.isSkippable,
    }));
    const quizzes = (lesson.inVideoQuizzes || []).map((q) => {
        const rawOptions = Array.isArray(q.options) ? q.options : [];
        const correctIdx = rawOptions.findIndex((opt) => opt && opt.isCorrect === true);
        return {
            id: q.id,
            lessonId: q.lessonId,
            timestampSeconds: q.timestampSec,
            timestampSec: q.timestampSec,
            questionText: q.question,
            question: q.question,
            type: q.type,
            options: rawOptions.map((opt) => typeof opt === 'object' && opt?.text != null ? opt.text : String(opt)),
            correctOptionIndex: correctIdx >= 0 ? correctIdx : 0,
            explanation: q.explanation,
            xpReward: q.xpReward,
            isMandatory: true,
        };
    });
    return {
        lessonId: lesson.id,
        title: lesson.title,
        streamUrl,
        savedPositionSeconds,
        isCompleted,
        transcriptUrl,
        durationSeconds: (lesson.duration || 0) > 0 ? (lesson.duration || 0) * 60 : 600,
        chapters,
        quizzes,
        resolutions: lesson.mediaAsset?.resolutions || [],
    };
}
export async function saveProgressPing(userId, lessonId, timestampSeconds, completed = false) {
    let targetLessonId = lessonId;
    const existingLesson = await prisma.courseLesson.findUnique({
        where: { id: lessonId },
        select: { id: true },
    });
    if (!existingLesson) {
        const node = await prisma.roadmapNode.findUnique({
            where: { id: lessonId },
            select: { lessonId: true },
        });
        targetLessonId = node?.lessonId ?? null;
    }
    if (targetLessonId) {
        await prisma.lessonProgress.upsert({
            where: {
                userId_lessonId: {
                    userId,
                    lessonId: targetLessonId,
                },
            },
            update: {
                currentTime: timestampSeconds,
                lastWatchedAt: new Date(),
                ...(completed ? { completed: true, progress: 100 } : {}),
            },
            create: {
                userId,
                lessonId: targetLessonId,
                currentTime: timestampSeconds,
                progress: completed ? 100 : 0,
                completed,
                lastWatchedAt: new Date(),
            },
        });
    }
    if (completed) {
        const { syncLessonToRoadmaps } = await import('../roadmaps/roadmap_builder.service.js');
        await syncLessonToRoadmaps(userId, lessonId, 100, true);
    }
    return { saved: true };
}
