import { prisma } from '../../database/index.js';
import { authenticate } from '../../middleware/auth.js';
import { syncLessonToRoadmaps } from '../roadmaps/roadmap_builder.service.js';
export const analyticsRoutes = async (fastify) => {
    // Track Lesson Progress
    fastify.post('/progress/lesson', {
        preHandler: [authenticate],
        schema: {
            tags: ['Analytics'],
            summary: 'Record or update user lesson progress and watch time',
            body: {
                type: 'object',
                required: ['lessonId'],
                properties: {
                    lessonId: { type: 'string' },
                    progress: { type: 'number', minimum: 0, maximum: 100 },
                    progressPercent: { type: 'number', minimum: 0, maximum: 100 },
                    currentTime: { type: 'number', minimum: 0 },
                    lastPositionSec: { type: 'number', minimum: 0 },
                    timeSpentSeconds: { type: 'number', minimum: 0 },
                    completed: { type: 'boolean' },
                },
            },
        },
    }, async (request) => {
        const body = request.body;
        const { lessonId, completed } = body;
        const progress = body.progress ?? body.progressPercent ?? (completed ? 100 : 0);
        const currentTime = body.currentTime ?? body.lastPositionSec ?? body.timeSpentSeconds ?? 0;
        const userId = request.authUser.id;
        const isCompleted = Boolean(completed || progress >= 90);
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
        let record = null;
        if (targetLessonId) {
            record = await prisma.lessonProgress.upsert({
                where: { userId_lessonId: { userId, lessonId: targetLessonId } },
                update: {
                    progress,
                    currentTime,
                    completed: isCompleted,
                    lastWatchedAt: new Date(),
                },
                create: {
                    userId,
                    lessonId: targetLessonId,
                    progress,
                    currentTime,
                    completed: isCompleted,
                },
            });
        }
        if (isCompleted) {
            await syncLessonToRoadmaps(userId, lessonId, progress, isCompleted);
        }
        return {
            success: true,
            progress: record ?? {
                userId,
                lessonId,
                progress,
                currentTime,
                completed: isCompleted,
                lastWatchedAt: new Date(),
            },
        };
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
    // Dashboard Overview Metrics (Multi-role: Admin gets platform KPIs, Students get personal learning stats)
    fastify.get('/dashboard', {
        preHandler: [authenticate],
        schema: {
            tags: ['Analytics'],
            summary: 'Dashboard overview statistics for admin or student',
        },
    }, async (request) => {
        const userRole = request.authUser?.role?.toUpperCase();
        if (userRole === 'ADMIN') {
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
        }
        // Compute student-specific metrics
        const userId = request.authUser.id;
        const [lessonProgressList, submissions, orders] = await Promise.all([
            prisma.lessonProgress.findMany({
                where: { userId },
                select: { currentTime: true, progress: true, completed: true },
            }),
            prisma.examSubmission.findMany({
                where: { userId },
                select: { totalScore: true, isPassed: true },
            }),
            prisma.order.findMany({
                where: { userId, status: 'SUCCESS' },
                select: { id: true },
            }),
        ]);
        const totalSeconds = lessonProgressList.reduce((acc, lp) => acc + (lp.currentTime || 0), 0);
        const studyTimeMinutes = Math.max(0, Math.round(totalSeconds / 60));
        const completedTests = submissions.length;
        const accuracy = submissions.length > 0
            ? Math.round((submissions.reduce((acc, s) => acc + (s.totalScore || 0), 0) / submissions.length) * 10) / 10
            : 0.0;
        const activeCoursesCount = orders.length;
        return {
            study_time_minutes: studyTimeMinutes,
            studyTimeMinutes,
            completed_tests: completedTests,
            completedTests,
            accuracy,
            average_grade: accuracy,
            averageGrade: accuracy,
            active_courses_count: activeCoursesCount,
            activeCoursesCount,
            assignments_left: 0,
            assignmentsLeft: 0,
            days_until_exams: 0,
            daysUntilExams: 0,
        };
    });
    // Student Smart Resume Lesson Endpoint (last watched or next lesson in sequence)
    fastify.get('/resume-lesson', {
        preHandler: [authenticate],
        schema: {
            tags: ['Analytics'],
            summary: 'Get smart resume lesson for active student',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        // 1. Find user's latest watched lesson progress
        const lastProgress = await prisma.lessonProgress.findFirst({
            where: { userId },
            orderBy: { lastWatchedAt: 'desc' },
            include: {
                lesson: {
                    include: {
                        chapter: {
                            include: {
                                course: {
                                    include: {
                                        product: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        if (lastProgress && lastProgress.lesson) {
            const currentLesson = lastProgress.lesson;
            const currentChapter = currentLesson.chapter;
            const currentCourse = currentChapter?.course;
            const courseTitle = currentCourse?.title || currentCourse?.product?.title || 'مسیر یادگیری';
            const isLessonDone = lastProgress.completed || lastProgress.progress >= 90;
            // Case 1: In-progress lesson -> Resume it
            if (!isLessonDone) {
                return {
                    hasActiveLesson: true,
                    lessonId: currentLesson.id,
                    title: currentLesson.title,
                    courseId: currentCourse?.id || '',
                    courseTitle,
                    chapterTitle: currentChapter?.title || '',
                    chapterOrder: currentChapter?.order ?? 1,
                    lessonOrder: currentLesson.order ?? 1,
                    currentTime: lastProgress.currentTime,
                    duration: currentLesson.duration,
                    progressPercent: lastProgress.progress,
                    isCompleted: false,
                    isResume: true,
                    actionLabel: 'ادامه یادگیری',
                    badgeText: 'در حال یادگیری',
                };
            }
            // Case 2: Lesson was completed -> Look for next lesson in same chapter
            let nextLesson = await prisma.courseLesson.findFirst({
                where: {
                    chapterId: currentLesson.chapterId,
                    order: { gt: currentLesson.order },
                },
                orderBy: { order: 'asc' },
                include: {
                    chapter: {
                        include: {
                            course: {
                                include: {
                                    product: true,
                                },
                            },
                        },
                    },
                },
            });
            // If not in same chapter, look for first lesson of next chapter in course
            if (!nextLesson && currentChapter && currentCourse) {
                const nextChapter = await prisma.courseChapter.findFirst({
                    where: {
                        courseId: currentCourse.id,
                        order: { gt: currentChapter.order },
                    },
                    orderBy: { order: 'asc' },
                    include: {
                        course: { include: { product: true } },
                        lessons: {
                            orderBy: { order: 'asc' },
                            take: 1,
                        },
                    },
                });
                if (nextChapter && nextChapter.lessons.length > 0) {
                    nextLesson = {
                        ...nextChapter.lessons[0],
                        chapter: nextChapter,
                    };
                }
            }
            if (nextLesson) {
                const nextProg = await prisma.lessonProgress.findUnique({
                    where: { userId_lessonId: { userId, lessonId: nextLesson.id } },
                });
                return {
                    hasActiveLesson: true,
                    lessonId: nextLesson.id,
                    title: nextLesson.title,
                    courseId: nextLesson.chapter?.course?.id || currentCourse?.id || '',
                    courseTitle: nextLesson.chapter?.course?.title || nextLesson.chapter?.course?.product?.title || courseTitle,
                    chapterTitle: nextLesson.chapter?.title || '',
                    chapterOrder: nextLesson.chapter?.order ?? 1,
                    lessonOrder: nextLesson.order ?? 1,
                    currentTime: nextProg?.currentTime || 0,
                    duration: nextLesson.duration,
                    progressPercent: nextProg?.progress || 0,
                    isCompleted: nextProg?.completed || false,
                    isResume: false,
                    actionLabel: 'شروع درس بعدی',
                    badgeText: 'درس بعدی در مسیر',
                };
            }
            // Entire course finished
            return {
                hasActiveLesson: true,
                lessonId: currentLesson.id,
                title: 'تمام دروس این دوره تکمیل شده است! 🎉',
                courseId: currentCourse?.id || '',
                courseTitle,
                chapterTitle: currentChapter?.title || '',
                chapterOrder: currentChapter?.order ?? 1,
                lessonOrder: currentLesson.order ?? 1,
                currentTime: 0,
                duration: currentLesson.duration,
                progressPercent: 100,
                isCompleted: true,
                isResume: false,
                actionLabel: 'مشاهده نقشه‌های راه',
                badgeText: 'دوره تکمیل‌شده',
            };
        }
        // Case 3: No watch history yet -> Check enrolled courses
        const userOrder = await prisma.order.findFirst({
            where: { userId, status: 'SUCCESS' },
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                courses: {
                                    include: {
                                        chapters: {
                                            orderBy: { order: 'asc' },
                                            take: 1,
                                            include: {
                                                lessons: {
                                                    orderBy: { order: 'asc' },
                                                    take: 1,
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        for (const item of userOrder?.items || []) {
            for (const c of item.product.courses || []) {
                const firstCh = c.chapters?.[0];
                const firstLes = firstCh?.lessons?.[0];
                if (firstLes) {
                    return {
                        hasActiveLesson: true,
                        lessonId: firstLes.id,
                        title: firstLes.title,
                        courseId: c.id,
                        courseTitle: c.title || item.product.title,
                        chapterTitle: firstCh.title,
                        chapterOrder: firstCh.order ?? 1,
                        lessonOrder: firstLes.order ?? 1,
                        currentTime: 0,
                        duration: firstLes.duration,
                        progressPercent: 0,
                        isCompleted: false,
                        isResume: false,
                        actionLabel: 'شروع اولین درس',
                        badgeText: 'درس جدید',
                    };
                }
            }
        }
        // Fallback: no enrolled courses found
        return {
            hasActiveLesson: false,
            lessonId: '',
            title: 'شروع مسیر یادگیری',
            courseId: '',
            courseTitle: 'نقشه راه جامع',
            chapterTitle: '',
            chapterOrder: 1,
            lessonOrder: 1,
            currentTime: 0,
            duration: 0,
            progressPercent: 0,
            isCompleted: false,
            isResume: false,
            actionLabel: 'مشاهده نقشه‌های راه',
            badgeText: 'نقشه راه',
        };
    });
};
