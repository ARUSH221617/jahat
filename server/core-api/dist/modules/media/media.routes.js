import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { prisma } from '../../database/index.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
export const mediaRoutes = async (fastify) => {
    // Generate upload signature / metadata
    fastify.post('/upload-url', {
        preHandler: [authenticate],
        schema: {
            tags: ['Media'],
            summary: 'Get signed upload URL or initialize media upload session',
            body: {
                type: 'object',
                required: ['filename'],
                properties: {
                    filename: { type: 'string' },
                    fileSize: { type: 'number' },
                    contentType: { type: 'string' },
                    folder: { type: 'string' },
                    title: { type: 'string' },
                    lessonId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { filename, fileSize = 0, title, lessonId } = request.body;
        const { resolveUserScopedMediaKey } = await import('./media.service.js');
        const s3Bucket = process.env.S3_BUCKET || 'jahat-media';
        const rawKey = resolveUserScopedMediaKey(request.authUser.id, request.authUser.role, filename);
        const mediaAsset = await prisma.mediaAsset.create({
            data: {
                originalFilename: filename,
                title: title || filename,
                rawS3Key: rawKey,
                fileSize: BigInt(fileSize || 0),
                status: 'UPLOADING',
                lessonId: lessonId || null,
            },
        });
        const cleanName = path.basename(filename);
        const ext = path.extname(cleanName).toLowerCase();
        const isAudio = ['.m4a', '.mp3', '.wav', '.aac', '.ogg'].includes(ext);
        const isImage = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(ext);
        const routePrefix = isAudio ? '/api/v1/audio' : isImage ? '/api/v1/images' : '/api/v1/media';
        const fileUrl = `${routePrefix}/${mediaAsset.id}_${cleanName}`;
        return {
            assetId: mediaAsset.id,
            rawS3Key: rawKey,
            uploadUrl: `/api/v1/media/upload/${mediaAsset.id}`,
            publicUrl: fileUrl,
            mediaUrl: fileUrl,
            url: fileUrl,
            bucket: s3Bucket,
        };
    });
    // Direct binary stream PUT upload (conforms to S3 presigned PUT)
    const handleBinaryUpload = async (request, reply) => {
        const assetIdOrPath = request.params.id || request.params['*'] || '';
        const cleanId = path.basename(assetIdOrPath);
        const mediaAsset = await prisma.mediaAsset.findUnique({ where: { id: cleanId } });
        if (!mediaAsset) {
            return reply.status(404).send({ error: 'Media asset not found' });
        }
        const userId = request.authUser.id;
        const userRole = request.authUser.role;
        if (userRole !== 'ADMIN' &&
            mediaAsset.rawS3Key &&
            !mediaAsset.rawS3Key.startsWith(`${userId}/`)) {
            return reply.status(403).send({ error: 'Access denied to this media asset' });
        }
        const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50MB
        let buffer = null;
        if (Buffer.isBuffer(request.body)) {
            buffer = request.body;
        }
        else if (typeof request.body === 'string') {
            buffer = Buffer.from(request.body);
        }
        else {
            const chunks = [];
            let totalBytes = 0;
            for await (const chunk of request.raw) {
                totalBytes += chunk.length;
                if (totalBytes > MAX_UPLOAD_BYTES) {
                    return reply.status(413).send({ error: 'Payload too large (max 50MB)' });
                }
                chunks.push(chunk);
            }
            buffer = Buffer.concat(chunks);
        }
        if (!buffer || buffer.length === 0) {
            return reply.status(400).send({ error: 'Empty file payload' });
        }
        if (buffer.length > MAX_UPLOAD_BYTES) {
            return reply.status(413).send({ error: 'Payload too large (max 50MB)' });
        }
        const safeBaseName = path.basename(mediaAsset.originalFilename) || `${cleanId}.bin`;
        const ext = path.extname(safeBaseName).toLowerCase();
        const isAudio = ['.m4a', '.mp3', '.wav', '.aac', '.ogg'].includes(ext);
        const isImage = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(ext);
        const subfolder = isAudio ? 'audio' : isImage ? 'avatars' : 'uploads';
        const routePrefix = isAudio ? '/api/v1/audio' : isImage ? '/api/v1/images' : '/api/v1/media';
        const uploadDir = path.resolve(process.cwd(), `uploads/${subfolder}`);
        await fs.promises.mkdir(uploadDir, { recursive: true });
        const filename = `${mediaAsset.id}_${safeBaseName}`;
        const targetFile = path.join(uploadDir, filename);
        await fs.promises.writeFile(targetFile, buffer);
        await prisma.mediaAsset.update({
            where: { id: mediaAsset.id },
            data: {
                status: 'READY',
                fileSize: BigInt(buffer.length),
            },
        });
        const fileUrl = `${routePrefix}/${filename}`;
        return reply.status(200).send({
            success: true,
            url: fileUrl,
            mediaUrl: fileUrl,
        });
    };
    fastify.put('/upload/:id', { preHandler: [authenticate] }, handleBinaryUpload);
    fastify.put('/upload/*', { preHandler: [authenticate] }, handleBinaryUpload);
    // Update transcoding metadata & status callback
    fastify.patch('/assets/:id/transcode', {
        schema: {
            tags: ['Media'],
            summary: 'Update video transcoding progress and HLS metadata',
            params: {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' } },
            },
            body: {
                type: 'object',
                properties: {
                    status: {
                        type: 'string',
                        enum: ['DRAFT', 'UPLOADING', 'QUEUED', 'PROCESSING', 'READY', 'FAILED'],
                    },
                    encodingProgress: { type: 'number' },
                    hlsMasterUrl: { type: 'string' },
                    thumbnailUrl: { type: 'string' },
                    storyboardVttUrl: { type: 'string' },
                    durationSec: { type: 'number' },
                    resolutions: { type: 'array', items: { type: 'string' } },
                    errorMessage: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { id } = request.params;
        const body = request.body;
        const updated = await prisma.mediaAsset.update({
            where: { id },
            data: {
                ...(body.status && { status: body.status }),
                ...(body.encodingProgress !== undefined && { encodingProgress: body.encodingProgress }),
                ...(body.hlsMasterUrl !== undefined && { hlsMasterUrl: body.hlsMasterUrl }),
                ...(body.thumbnailUrl !== undefined && { thumbnailUrl: body.thumbnailUrl }),
                ...(body.storyboardVttUrl !== undefined && { storyboardVttUrl: body.storyboardVttUrl }),
                ...(body.durationSec !== undefined && { durationSec: body.durationSec }),
                ...(body.resolutions !== undefined && { resolutions: body.resolutions }),
                ...(body.errorMessage !== undefined && { errorMessage: body.errorMessage }),
            },
        });
        return { asset: { ...updated, fileSize: updated.fileSize.toString() } };
    });
    // List Media Assets
    fastify.get('/assets', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER')],
        schema: {
            tags: ['Media'],
            summary: 'List all media assets',
            querystring: {
                type: 'object',
                properties: {
                    page: { type: 'number', default: 1 },
                    limit: { type: 'number', default: 20 },
                    status: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { page = 1, limit = 20, status } = request.query;
        const skip = (Number(page) - 1) * Number(limit);
        const where = {};
        if (status)
            where.status = status;
        const [assets, total] = await Promise.all([
            prisma.mediaAsset.findMany({
                where,
                skip,
                take: Number(limit),
                orderBy: { createdAt: 'desc' },
                include: { lesson: { select: { id: true, title: true } } },
            }),
            prisma.mediaAsset.count({ where }),
        ]);
        return {
            assets: assets.map((a) => ({ ...a, fileSize: a.fileSize.toString() })),
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit)),
            },
        };
    });
    // GET /api/v1/media/key and /api/v1/media/key/:id (AES-128 binary key endpoint for offline playback)
    const handleMediaKeyRequest = async (request, reply) => {
        const query = (request.query || {});
        const params = (request.params || {});
        const targetId = params.id || query.assetId || query.lessonId;
        if (!targetId) {
            return reply.status(400).send({
                error: 'INVALID_REQUEST',
                message: 'شناسه رسانه یا درس الزامی است',
            });
        }
        const userId = request.authUser?.id;
        const userRole = request.authUser?.role;
        const isStaff = userRole === 'ADMIN' || userRole === 'SUPER_WRITER';
        try {
            let lesson = null;
            // 1. Direct MediaKey lookup by assetId or id
            let mediaKey = await prisma.mediaKey.findFirst({
                where: {
                    OR: [
                        { assetId: targetId },
                        { id: targetId },
                    ],
                },
                include: {
                    asset: {
                        include: {
                            lesson: {
                                include: {
                                    chapter: {
                                        include: {
                                            course: {
                                                include: { product: true },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });
            if (mediaKey?.asset?.lesson) {
                lesson = mediaKey.asset.lesson;
            }
            // 2. Lookup through MediaAsset by id or lessonId
            if (!lesson) {
                const mediaAsset = await prisma.mediaAsset.findFirst({
                    where: {
                        OR: [
                            { id: targetId },
                            { lessonId: targetId },
                        ],
                    },
                    include: {
                        encryptionKey: true,
                        lesson: {
                            include: {
                                chapter: {
                                    include: {
                                        course: {
                                            include: { product: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                });
                if (mediaAsset?.lesson) {
                    lesson = mediaAsset.lesson;
                }
                if (mediaAsset?.encryptionKey && !mediaKey) {
                    mediaKey = mediaAsset.encryptionKey;
                }
            }
            // 3. Lookup through CourseLesson if targetId is directly lessonId
            if (!lesson) {
                lesson = await prisma.courseLesson.findUnique({
                    where: { id: targetId },
                    include: {
                        mediaAsset: {
                            include: { encryptionKey: true },
                        },
                        chapter: {
                            include: {
                                course: {
                                    include: { product: true },
                                },
                            },
                        },
                    },
                });
                if (lesson?.mediaAsset?.encryptionKey && !mediaKey) {
                    mediaKey = lesson.mediaAsset.encryptionKey;
                }
            }
            // 4. Access authorization check before generating or releasing key
            if (!isStaff && lesson && !lesson.isFreePreview && lesson.chapter?.course?.product?.price !== 0) {
                const hasAccess = await prisma.order.findFirst({
                    where: {
                        userId,
                        status: { in: ['COMPLETED', 'SUCCESS'] },
                        items: {
                            some: {
                                OR: [
                                    { productId: lesson.chapter?.course?.productId || '' },
                                    { product: { courses: { some: { id: lesson.chapter?.course?.id } } } },
                                    {
                                        product: {
                                            bundleItems: {
                                                some: {
                                                    OR: [
                                                        { id: lesson.chapter?.course?.productId || '' },
                                                        { courses: { some: { id: lesson.chapter?.course?.id } } },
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
                if (!hasAccess) {
                    return reply.status(403).send({
                        error: 'ENROLLMENT_REQUIRED',
                        message: 'برای دسترسی به کلید پخش این ویدیو، ثبت‌نام در دوره الزامی است',
                    });
                }
            }
            // 5. Generate and persist new key if authorized lesson exists without encryptionKey
            if (!mediaKey && lesson) {
                let assetId = lesson.mediaAsset?.id;
                if (!assetId) {
                    const newAsset = await prisma.mediaAsset.create({
                        data: {
                            originalFilename: `${lesson.id}.mp4`,
                            title: lesson.title,
                            lessonId: lesson.id,
                            status: 'READY',
                            hlsMasterUrl: lesson.videoUrl || '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8',
                            fileSize: 0n,
                        },
                    });
                    assetId = newAsset.id;
                }
                const rawKeyBytes = crypto.randomBytes(16);
                mediaKey = await prisma.mediaKey.create({
                    data: {
                        assetId,
                        rawKeyHex: rawKeyBytes.toString('hex'),
                    },
                });
            }
            if (!mediaKey) {
                return reply.status(404).send({
                    error: 'KEY_NOT_FOUND',
                    message: 'کلید رمزگشایی رسانه یافت نشد',
                });
            }
            let keyBuffer = Buffer.from(mediaKey.rawKeyHex, 'hex');
            if (keyBuffer.length !== 16) {
                keyBuffer = Buffer.concat([keyBuffer, crypto.randomBytes(16)]).subarray(0, 16);
            }
            return reply
                .header('Content-Type', 'application/octet-stream')
                .header('Content-Length', keyBuffer.length.toString())
                .send(keyBuffer);
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return reply.status(500).send({
                error: 'MEDIA_KEY_ERROR',
                message,
            });
        }
    };
    fastify.get('/key', {
        preHandler: [authenticate],
        schema: {
            tags: ['Media'],
            summary: 'Get 16-byte AES-128 decryption key for media asset or lesson',
            querystring: {
                type: 'object',
                properties: {
                    assetId: { type: 'string' },
                    lessonId: { type: 'string' },
                },
            },
        },
    }, handleMediaKeyRequest);
    fastify.get('/key/:id', {
        preHandler: [authenticate],
        schema: {
            tags: ['Media'],
            summary: 'Get 16-byte AES-128 decryption key by asset or lesson ID',
            params: {
                type: 'object',
                required: ['id'],
                properties: {
                    id: { type: 'string' },
                },
            },
        },
    }, handleMediaKeyRequest);
};
