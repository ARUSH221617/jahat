import { prisma } from '../../database/index.js';
import { authenticate, requirePermission, requireRoles } from '../../middleware/auth.js';
export const courseRoutes = async (fastify) => {
    // Public List Courses
    fastify.get('/', {
        schema: {
            tags: ['Courses'],
            summary: 'List published courses',
            querystring: {
                type: 'object',
                properties: {
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 10 },
                    search: { type: 'string' },
                    categoryId: { type: 'string' },
                    gradeId: { type: 'string' },
                },
            },
        },
    }, async (request) => {
        const { page = 1, limit = 10, search, categoryId, gradeId } = request.query;
        const skip = (Number(page) - 1) * Number(limit);
        const where = {};
        if (search) {
            where.product = {
                OR: [
                    { title: { contains: search, mode: 'insensitive' } },
                    { description: { contains: search, mode: 'insensitive' } },
                ],
            };
        }
        if (categoryId)
            where.categoryId = categoryId;
        if (gradeId)
            where.gradeId = gradeId;
        const [courses, total] = await Promise.all([
            prisma.course.findMany({
                where,
                skip,
                take: Number(limit),
                orderBy: { product: { createdAt: 'desc' } },
                include: {
                    product: true,
                    instructor: { select: { id: true, name: true, avatar: true } },
                    grade: true,
                    category: true,
                    _count: { select: { chapters: true } },
                },
            }),
            prisma.course.count({ where }),
        ]);
        return {
            courses,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    });
    // Get Current User Enrolled / Purchased Courses
    fastify.get('/enrolled', {
        preHandler: [authenticate],
        schema: {
            tags: ['Courses'],
            summary: 'List courses enrolled or purchased by current user',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        // Find all completed orders for this user
        const completedOrders = await prisma.order.findMany({
            where: {
                userId,
                status: 'COMPLETED',
            },
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                courses: {
                                    include: {
                                        product: true,
                                        chapters: {
                                            orderBy: { order: 'asc' },
                                            include: {
                                                lessons: {
                                                    orderBy: { order: 'asc' },
                                                },
                                            },
                                        },
                                        instructor: { select: { id: true, name: true, avatar: true } },
                                        grade: true,
                                        category: true,
                                        _count: { select: { chapters: true } },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        const courseMap = new Map();
        for (const order of completedOrders) {
            for (const item of order.items) {
                if (item.product?.courses) {
                    for (const course of item.product.courses) {
                        if (!courseMap.has(course.id)) {
                            courseMap.set(course.id, course);
                        }
                    }
                }
            }
        }
        // If user is ADMIN and has no orders, provide all courses for administrative testing
        const isAdmin = request.authUser?.role === 'ADMIN';
        if (isAdmin && courseMap.size === 0) {
            const allCourses = await prisma.course.findMany({
                include: {
                    product: true,
                    chapters: {
                        orderBy: { order: 'asc' },
                        include: { lessons: { orderBy: { order: 'asc' } } },
                    },
                    instructor: { select: { id: true, name: true, avatar: true } },
                    grade: true,
                    category: true,
                    _count: { select: { chapters: true } },
                },
            });
            for (const c of allCourses) {
                courseMap.set(c.id, c);
            }
        }
        const courses = Array.from(courseMap.values());
        return { courses };
    });
    // Get Course Details by ID or Slug
    fastify.get('/:idOrSlug', {
        schema: {
            tags: ['Courses'],
            summary: 'Get course details with chapters and lessons',
            params: {
                type: 'object',
                required: ['idOrSlug'],
                properties: { idOrSlug: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { idOrSlug } = request.params;
        const course = await prisma.course.findFirst({
            where: {
                OR: [
                    { id: idOrSlug },
                    { product: { slug: idOrSlug } },
                ],
            },
            include: {
                product: true,
                instructor: { select: { id: true, name: true, avatar: true } },
                grade: true,
                category: true,
                chapters: {
                    orderBy: { order: 'asc' },
                    include: {
                        lessons: {
                            orderBy: { order: 'asc' },
                            include: {
                                mediaAsset: {
                                    select: {
                                        id: true,
                                        status: true,
                                        hlsMasterUrl: true,
                                        thumbnailUrl: true,
                                        durationSec: true,
                                    },
                                },
                                videoChapters: { orderBy: { startTime: 'asc' } },
                                inVideoQuizzes: true,
                            },
                        },
                    },
                },
            },
        });
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        return { course };
    });
    // Admin Create Course
    fastify.post('/', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Courses'],
            summary: 'Create course (Admin/SuperWriter)',
            body: {
                type: 'object',
                required: ['title', 'description', 'price', 'duration'],
                properties: {
                    title: { type: 'string' },
                    slug: { type: 'string' },
                    description: { type: 'string' },
                    price: { type: 'number' },
                    thumbnail: { type: 'string' },
                    duration: { type: 'string' },
                    categoryId: { type: 'string' },
                    gradeId: { type: 'string' },
                    targetAudience: { type: 'string' },
                    videoUrl: { type: 'string' },
                    features: { type: 'object' },
                    gallery: { type: 'array', items: { type: 'string' } },
                },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const instructorId = request.authUser.id;
        const slug = body.slug || body.title.toLowerCase().replace(/\s+/g, '-');
        const product = await prisma.product.create({
            data: {
                title: body.title,
                slug,
                description: body.description,
                price: body.price || 0,
                thumbnail: body.thumbnail || '',
                type: 'COURSE',
            },
        });
        const course = await prisma.course.create({
            data: {
                productId: product.id,
                instructorId,
                duration: body.duration,
                categoryId: body.categoryId || null,
                gradeId: body.gradeId || null,
                targetAudience: body.targetAudience || null,
                videoUrl: body.videoUrl || null,
                features: body.features || null,
                gallery: body.gallery || null,
            },
            include: {
                product: true,
                instructor: { select: { id: true, name: true } },
            },
        });
        return reply.status(201).send({ course });
    });
    // Admin Update Course
    fastify.put('/:id', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Courses'],
            summary: 'Update course info',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const body = request.body;
        const existingCourse = await prisma.course.findUnique({
            where: { id },
            include: { product: true },
        });
        if (!existingCourse) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        await prisma.product.update({
            where: { id: existingCourse.productId },
            data: {
                title: body.title || undefined,
                slug: body.slug || undefined,
                description: body.description || undefined,
                price: body.price !== undefined ? body.price : undefined,
                thumbnail: body.thumbnail || undefined,
            },
        });
        const updatedCourse = await prisma.course.update({
            where: { id },
            data: {
                duration: body.duration || undefined,
                categoryId: body.categoryId !== undefined ? body.categoryId : undefined,
                gradeId: body.gradeId !== undefined ? body.gradeId : undefined,
                targetAudience: body.targetAudience !== undefined ? body.targetAudience : undefined,
                videoUrl: body.videoUrl !== undefined ? body.videoUrl : undefined,
                features: body.features !== undefined ? body.features : undefined,
                gallery: body.gallery !== undefined ? body.gallery : undefined,
            },
            include: { product: true },
        });
        return { course: updatedCourse };
    });
    // Curriculum Builder (Add / Update Chapters & Lessons)
    fastify.post('/:id/curriculum', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Courses'],
            summary: 'Batch replace/update chapters and lessons for a course',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { id } = request.params;
        const { chapters } = request.body;
        await prisma.courseChapter.deleteMany({ where: { courseId: id } });
        for (const ch of chapters || []) {
            await prisma.courseChapter.create({
                data: {
                    title: ch.title,
                    description: ch.description || null,
                    order: ch.order || 0,
                    courseId: id,
                    lessons: {
                        create: (ch.lessons || []).map((l) => ({
                            title: l.title,
                            description: l.description || null,
                            thumbnailImage: l.thumbnailImage || null,
                            videoUrl: l.videoUrl || null,
                            duration: l.duration || 0,
                            order: l.order || 0,
                            isFreePreview: l.isFreePreview || false,
                        })),
                    },
                },
            });
        }
        const updated = await prisma.course.findUnique({
            where: { id },
            include: {
                chapters: {
                    orderBy: { order: 'asc' },
                    include: { lessons: { orderBy: { order: 'asc' } } },
                },
            },
        });
        return { course: updated };
    });
    // Enroll In Course (User)
    fastify.post('/:id/enroll', {
        preHandler: [authenticate],
        schema: {
            tags: ['Courses'],
            summary: 'Enroll current user in course',
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const userId = request.authUser.id;
        const course = await prisma.course.findUnique({
            where: { id },
            include: { product: true },
        });
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        // Check if order exists or course is free
        const order = await prisma.order.create({
            data: {
                userId,
                totalPrice: course.product.price,
                priceAfterDiscount: course.product.price,
                status: course.product.price === 0 ? 'COMPLETED' : 'PENDING',
                firstName: request.authUser.name || 'User',
                lastName: '',
                phone: request.authUser.mobile,
                items: {
                    create: {
                        productId: course.productId,
                        quantity: 1,
                        price: course.product.price,
                    },
                },
            },
        });
        return { success: true, orderId: order.id, status: order.status };
    });
    // Helper to resolve course by ID, slug, or fallback
    async function resolveCourse(courseIdOrSlug) {
        if (courseIdOrSlug === 'course_default' || courseIdOrSlug === 'default') {
            const firstCourse = await prisma.course.findFirst({
                orderBy: { product: { createdAt: 'desc' } },
                include: {
                    product: true,
                    instructor: { select: { id: true, name: true, avatar: true } },
                    _count: { select: { chapters: true } },
                },
            });
            if (firstCourse)
                return firstCourse;
            return {
                id: 'course_default',
                duration: '۲۰ ساعت',
                productId: 'prod_default',
                instructorId: 'inst_default',
                gradeId: null,
                categoryId: null,
                product: {
                    id: 'prod_default',
                    title: 'دوره جامع فرانت‌اند و فلاتر',
                    slug: 'frontend-flutter-mastery',
                    price: 0,
                    thumbnail: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=500',
                    type: 'COURSE',
                },
                instructor: {
                    id: 'inst_default',
                    name: 'استاد نمونه',
                    avatar: null,
                },
                _count: { chapters: 4 },
            };
        }
        return prisma.course.findFirst({
            where: {
                OR: [
                    { id: courseIdOrSlug },
                    { product: { slug: courseIdOrSlug } },
                ],
            },
            include: {
                product: true,
                instructor: { select: { id: true, name: true, avatar: true } },
                _count: { select: { chapters: true } },
            },
        });
    }
    // GET /:courseId/roadmap
    fastify.get('/:courseId/roadmap', {
        schema: {
            tags: ['Roadmap'],
            summary: 'Get course visual roadmap with all nodes',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { courseId } = request.params;
        const course = await resolveCourse(courseId);
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        let roadmap = course.id !== 'course_default'
            ? await prisma.roadmap.findFirst({
                where: { courseId: course.id },
                include: {
                    nodes: {
                        orderBy: { order: 'asc' },
                    },
                },
            })
            : null;
        if (!roadmap) {
            if (course.id !== 'course_default') {
                roadmap = await prisma.roadmap.create({
                    data: {
                        courseId: course.id,
                        title: `نقشه راه ${course.product?.title || 'دوره'}`,
                        description: 'مسیر گام‌به‌گام و تعاملی برای تسلط بر مباحث این دوره آموزشی',
                        isPublished: true,
                        canvasConfig: { zoom: 1.0, centerX: 250, centerY: 400 },
                        nodes: {
                            create: [
                                {
                                    title: 'آشنایی و راه‌اندازی اولیه',
                                    description: 'مفاهیم مقدماتی و پیش‌نیازهای شروع یادگیری',
                                    type: 'VIDEO_LESSON',
                                    order: 1,
                                    positionX: 200,
                                    positionY: 100,
                                    xpReward: 50,
                                    gemsReward: 5,
                                    isRequired: true,
                                    unlockType: 'PREVIOUS_COMPLETED',
                                },
                                {
                                    title: 'کوییز ارزیابی درک مفاهیم پایه',
                                    description: 'تست سریع تسلط بر متغیرها و تعاریف',
                                    type: 'MINI_EXAM',
                                    order: 2,
                                    positionX: 250,
                                    positionY: 260,
                                    xpReward: 70,
                                    gemsReward: 10,
                                    isRequired: true,
                                    unlockType: 'PREVIOUS_COMPLETED',
                                },
                                {
                                    title: 'پیاده‌سازی نخستین پروژه عملی',
                                    description: 'ویدیو آموزشی ساخت پروژه همراه با تمرین',
                                    type: 'VIDEO_LESSON',
                                    order: 3,
                                    positionX: 180,
                                    positionY: 420,
                                    xpReward: 100,
                                    gemsReward: 15,
                                    isRequired: true,
                                    unlockType: 'PREVIOUS_COMPLETED',
                                },
                                {
                                    title: 'نبرد نهایی با باس فصل اول',
                                    description: 'چالش مهارتی نهایی برای بازگشایی نشان قهرمانی',
                                    type: 'BOSS_BATTLE',
                                    order: 4,
                                    positionX: 240,
                                    positionY: 580,
                                    xpReward: 250,
                                    gemsReward: 40,
                                    isRequired: true,
                                    unlockType: 'PREVIOUS_COMPLETED',
                                },
                            ],
                        },
                    },
                    include: {
                        nodes: { orderBy: { order: 'asc' } },
                    },
                });
            }
            else {
                roadmap = {
                    id: 'roadmap_default',
                    courseId: 'course_default',
                    title: 'نقشه راه یادگیری فلاتر و مفاهیم نوین',
                    description: 'مسیر گام‌به‌گام تعاملی دولینگو استایل برای تسلط کامل',
                    isPublished: true,
                    canvasConfig: { zoom: 1.0, centerX: 250, centerY: 400 },
                    nodes: [
                        {
                            id: 'node_default_1',
                            roadmapId: 'roadmap_default',
                            chapterId: null,
                            lessonId: null,
                            examId: null,
                            title: 'آشنایی و راه‌اندازی اولیه',
                            description: 'مفاهیم مقدماتی و پیش‌نیازهای شروع یادگیری',
                            type: 'VIDEO_LESSON',
                            order: 1,
                            positionX: 200.0,
                            positionY: 100.0,
                            xpReward: 50,
                            gemsReward: 5,
                            isRequired: true,
                            unlockType: 'PREVIOUS_COMPLETED',
                            unlockScore: null,
                            requiredNodeId: null,
                            config: null,
                        },
                        {
                            id: 'node_default_2',
                            roadmapId: 'roadmap_default',
                            chapterId: null,
                            lessonId: null,
                            examId: null,
                            title: 'کوییز ارزیابی درک مفاهیم پایه',
                            description: 'تست سریع تسلط بر متغیرها و تعاریف',
                            type: 'MINI_EXAM',
                            order: 2,
                            positionX: 250.0,
                            positionY: 260.0,
                            xpReward: 70,
                            gemsReward: 10,
                            isRequired: true,
                            unlockType: 'PREVIOUS_COMPLETED',
                            unlockScore: null,
                            requiredNodeId: 'node_default_1',
                            config: null,
                        },
                        {
                            id: 'node_default_3',
                            roadmapId: 'roadmap_default',
                            chapterId: null,
                            lessonId: null,
                            examId: null,
                            title: 'پیاده‌سازی نخستین پروژه عملی',
                            description: 'ویدیو آموزشی ساخت پروژه همراه با تمرین',
                            type: 'VIDEO_LESSON',
                            order: 3,
                            positionX: 180.0,
                            positionY: 420.0,
                            xpReward: 100,
                            gemsReward: 15,
                            isRequired: true,
                            unlockType: 'PREVIOUS_COMPLETED',
                            unlockScore: null,
                            requiredNodeId: 'node_default_2',
                            config: null,
                        },
                        {
                            id: 'node_default_4',
                            roadmapId: 'roadmap_default',
                            chapterId: null,
                            lessonId: null,
                            examId: null,
                            title: 'نبرد نهایی با باس فصل اول',
                            description: 'چالش مهارتی نهایی برای بازگشایی نشان قهرمانی',
                            type: 'BOSS_BATTLE',
                            order: 4,
                            positionX: 240.0,
                            positionY: 580.0,
                            xpReward: 250,
                            gemsReward: 40,
                            isRequired: true,
                            unlockType: 'PREVIOUS_COMPLETED',
                            unlockScore: null,
                            requiredNodeId: 'node_default_3',
                            config: null,
                        },
                    ],
                };
            }
        }
        return {
            course: {
                id: course.id,
                duration: course.duration,
                productId: course.productId,
                instructorId: course.instructorId,
                gradeId: course.gradeId,
                categoryId: course.categoryId,
                product: course.product,
                instructor: course.instructor,
                _count: course._count,
            },
            roadmap,
        };
    });
    // GET /:courseId/roadmap/progress
    fastify.get('/:courseId/roadmap/progress', {
        schema: {
            tags: ['Roadmap'],
            summary: 'Get user roadmap progression',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { courseId } = request.params;
        let userId = null;
        try {
            const authHeader = request.headers.authorization;
            let token;
            if (authHeader && authHeader.startsWith('Bearer ')) {
                token = authHeader.substring(7);
            }
            else if (request.cookies && request.cookies.token) {
                token = request.cookies.token;
            }
            if (token) {
                const decoded = request.server.jwt.verify(token);
                if (decoded && decoded.id) {
                    userId = decoded.id;
                }
            }
        }
        catch (_) {
            // Guest user or token missing/invalid
        }
        const course = await resolveCourse(courseId);
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        const roadmap = course.id !== 'course_default'
            ? await prisma.roadmap.findFirst({
                where: { courseId: course.id },
                include: { nodes: { orderBy: { order: 'asc' } } },
            })
            : null;
        const roadmapId = roadmap?.id || 'roadmap_default';
        if (userId && roadmap) {
            const { syncUserRoadmapProgress } = await import('../roadmaps/roadmap_builder.service.js');
            const synced = await syncUserRoadmapProgress(userId, roadmap.id);
            if (synced) {
                return { userRoadmap: synced, progress: synced };
            }
        }
        const nodes = roadmap?.nodes || [];
        const nodesProgress = nodes.map((n, idx) => ({
            nodeId: n.id,
            userId: userId || 'guest',
            status: idx === 0 ? 'AVAILABLE' : 'LOCKED',
            score: null,
            stars: 0,
            attempts: 0,
            completedAt: null,
        }));
        const result = {
            roadmapId,
            status: 'IN_PROGRESS',
            currentOrder: 1,
            nodesProgress,
        };
        return { userRoadmap: result, progress: result };
    });
    // POST /:courseId/roadmap/nodes/:nodeId/complete
    fastify.post('/:courseId/roadmap/nodes/:nodeId/complete', {
        preHandler: [authenticate],
        schema: {
            tags: ['Roadmap'],
            summary: 'Mark a roadmap node completed for the current user and unlock next node',
            params: {
                type: 'object',
                required: ['courseId', 'nodeId'],
                properties: {
                    courseId: { type: 'string' },
                    nodeId: { type: 'string' },
                },
            },
            body: {
                type: 'object',
                properties: {
                    score: { type: 'number', minimum: 0, maximum: 100 },
                    stars: { type: 'number', minimum: 0, maximum: 3 },
                },
            },
        },
    }, async (request, reply) => {
        const { nodeId } = request.params;
        const body = request.body || {};
        const userId = request.authUser.id;
        const { completeRoadmapNodeForUser } = await import('../roadmaps/roadmap_builder.service.js');
        const synced = await completeRoadmapNodeForUser(userId, nodeId, {
            score: body.score,
            stars: body.stars,
        });
        if (!synced) {
            return reply.status(404).send({ error: 'Roadmap node not found' });
        }
        return { success: true, userRoadmap: synced, progress: synced };
    });
    // POST /:courseId/roadmap (Batch save/update roadmap)
    const handleSaveRoadmap = async (request, reply) => {
        const { courseId } = request.params;
        const body = request.body;
        const course = await prisma.course.findUnique({
            where: { id: courseId },
        });
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        if (Array.isArray(body.nodes)) {
            const { detectGraphCycles } = await import('../roadmaps/roadmap_builder.service.js');
            const cycleCheck = detectGraphCycles(body.nodes);
            if (cycleCheck.hasCycle) {
                return reply.status(400).send({
                    success: false,
                    error: 'CYCLIC_DEPENDENCY_DETECTED',
                    message: 'وابستگی چرخشی در نقشه راه شناسایی شد',
                    cycle: cycleCheck.cycleNodes,
                });
            }
        }
        const roadmap = await prisma.roadmap.upsert({
            where: { courseId },
            create: {
                courseId,
                title: body.title || 'مسیر آموزشی دوره',
                description: body.description,
                isPublished: body.isPublished ?? true,
                canvasConfig: body.canvasConfig,
            },
            update: {
                title: body.title,
                description: body.description,
                isPublished: body.isPublished,
                canvasConfig: body.canvasConfig,
            },
        });
        if (Array.isArray(body.nodes)) {
            await prisma.roadmapNode.deleteMany({
                where: { roadmapId: roadmap.id },
            });
            for (let i = 0; i < body.nodes.length; i++) {
                const n = body.nodes[i];
                await prisma.roadmapNode.create({
                    data: {
                        roadmapId: roadmap.id,
                        title: n.title,
                        description: n.description,
                        type: n.type || 'VIDEO_LESSON',
                        order: n.order ?? i + 1,
                        positionX: n.positionX ?? 200,
                        positionY: n.positionY ?? (i + 1) * 150,
                        xpReward: n.xpReward ?? 50,
                        gemsReward: n.gemsReward ?? 5,
                        isRequired: n.isRequired ?? true,
                        unlockType: n.unlockType ?? 'PREVIOUS_COMPLETED',
                        unlockScore: n.unlockScore,
                        requiredNodeId: n.requiredNodeId || null,
                        chapterId: n.chapterId,
                        lessonId: n.lessonId,
                        examId: n.examId,
                        config: n.config,
                    },
                });
            }
        }
        const updated = await prisma.roadmap.findUnique({
            where: { id: roadmap.id },
            include: { nodes: { orderBy: { order: 'asc' } } },
        });
        return { course, roadmap: updated };
    };
    fastify.post('/:courseId/roadmap', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Roadmap'],
            summary: 'Batch save or update course roadmap & nodes',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, handleSaveRoadmap);
    fastify.put('/:courseId/roadmap', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Roadmap'],
            summary: 'Update course roadmap with cycle validation',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, handleSaveRoadmap);
    // POST /:courseId/roadmap/auto-generate
    fastify.post('/:courseId/roadmap/auto-generate', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Roadmap'],
            summary: 'Auto-generate Duolingo-style roadmap graph from curriculum',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { courseId } = request.params;
        const course = await prisma.course.findUnique({
            where: { id: courseId },
            include: {
                product: true,
                chapters: {
                    orderBy: { order: 'asc' },
                    include: {
                        lessons: { orderBy: { order: 'asc' } },
                    },
                },
                exams: true,
            },
        });
        if (!course) {
            return reply.status(404).send({ error: 'Course not found' });
        }
        const roadmap = await prisma.roadmap.upsert({
            where: { courseId },
            create: {
                courseId,
                title: `نقشه راه خودکار ${course.product.title}`,
                isPublished: true,
                canvasConfig: { zoom: 1.0, centerX: 250, centerY: 300 },
            },
            update: {
                title: `نقشه راه خودکار ${course.product.title}`,
            },
        });
        await prisma.roadmapNode.deleteMany({
            where: { roadmapId: roadmap.id },
        });
        const nodesToCreate = [];
        let currentOrder = 1;
        let posY = 100;
        for (const chapter of course.chapters) {
            for (const lesson of chapter.lessons) {
                const posX = 160 + (currentOrder % 2 === 0 ? 80 : -40);
                nodesToCreate.push({
                    roadmapId: roadmap.id,
                    chapterId: chapter.id,
                    lessonId: lesson.id,
                    title: lesson.title,
                    type: 'VIDEO_LESSON',
                    order: currentOrder++,
                    positionX: posX,
                    positionY: posY,
                    xpReward: 50,
                    gemsReward: 5,
                    isRequired: true,
                    unlockType: 'PREVIOUS_COMPLETED',
                });
                posY += 140;
            }
            const posX = 200;
            nodesToCreate.push({
                roadmapId: roadmap.id,
                chapterId: chapter.id,
                title: `ارزیابی و چالش فصل ${chapter.title}`,
                type: 'BOSS_BATTLE',
                order: currentOrder++,
                positionX: posX,
                positionY: posY,
                xpReward: 200,
                gemsReward: 25,
                isRequired: true,
                unlockType: 'PREVIOUS_COMPLETED',
            });
            posY += 160;
        }
        for (const nodeData of nodesToCreate) {
            await prisma.roadmapNode.create({ data: nodeData });
        }
        const updated = await prisma.roadmap.findUnique({
            where: { id: roadmap.id },
            include: { nodes: { orderBy: { order: 'asc' } } },
        });
        return { course, roadmap: updated };
    });
    // POST /:courseId/roadmap/publish
    fastify.post('/:courseId/roadmap/publish', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Roadmap'],
            summary: 'Publish or unpublish roadmap for students',
            params: {
                type: 'object',
                required: ['courseId'],
                properties: { courseId: { type: 'string' } },
            },
            body: {
                type: 'object',
                required: ['isPublished'],
                properties: { isPublished: { type: 'boolean' } },
            },
        },
    }, async (request, reply) => {
        const { courseId } = request.params;
        const { isPublished } = request.body;
        const roadmap = await prisma.roadmap.update({
            where: { courseId },
            data: { isPublished },
        });
        return { success: true, isPublished: roadmap.isPublished };
    });
    // PUT /:courseId/roadmap/nodes/:nodeId
    fastify.put('/:courseId/roadmap/nodes/:nodeId', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Roadmap'],
            summary: 'Update single roadmap node metadata and coordinates',
            params: {
                type: 'object',
                required: ['courseId', 'nodeId'],
                properties: {
                    courseId: { type: 'string' },
                    nodeId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { nodeId } = request.params;
        const body = request.body;
        const node = await prisma.roadmapNode.update({
            where: { id: nodeId },
            data: {
                ...(body.title !== undefined && { title: body.title }),
                ...(body.description !== undefined && { description: body.description }),
                ...(body.type !== undefined && { type: body.type }),
                ...(body.order !== undefined && { order: body.order }),
                ...(body.positionX !== undefined && { positionX: body.positionX }),
                ...(body.positionY !== undefined && { positionY: body.positionY }),
                ...(body.xpReward !== undefined && { xpReward: body.xpReward }),
                ...(body.gemsReward !== undefined && { gemsReward: body.gemsReward }),
                ...(body.isRequired !== undefined && { isRequired: body.isRequired }),
                ...(body.unlockType !== undefined && { unlockType: body.unlockType }),
                ...(body.unlockScore !== undefined && { unlockScore: body.unlockScore }),
                ...(body.requiredNodeId !== undefined && { requiredNodeId: body.requiredNodeId }),
                ...(body.config !== undefined && { config: body.config }),
            },
        });
        return { node };
    });
    // DELETE /:courseId/roadmap/nodes/:nodeId
    fastify.delete('/:courseId/roadmap/nodes/:nodeId', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
        schema: {
            tags: ['Roadmap'],
            summary: 'Delete single roadmap node',
            params: {
                type: 'object',
                required: ['courseId', 'nodeId'],
                properties: {
                    courseId: { type: 'string' },
                    nodeId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { nodeId } = request.params;
        await prisma.roadmapNode.delete({
            where: { id: nodeId },
        });
        return { success: true };
    });
};
