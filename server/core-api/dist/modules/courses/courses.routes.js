import { prisma } from '../../database/index.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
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
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER')],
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
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER')],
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
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER')],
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
};
