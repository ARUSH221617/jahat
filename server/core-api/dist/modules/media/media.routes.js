import { prisma } from '../../database/index.js';
import { requireRoles } from '../../middleware/auth.js';
export const mediaRoutes = async (fastify) => {
    // Generate upload signature / metadata
    fastify.post('/upload-url', {
        preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER')],
        schema: {
            tags: ['Media'],
            summary: 'Get signed upload URL or initialize media upload session',
            body: {
                type: 'object',
                required: ['filename', 'fileSize'],
                properties: {
                    filename: { type: 'string' },
                    fileSize: { type: 'number' },
                    title: { type: 'string' },
                    lessonId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { filename, fileSize, title, lessonId } = request.body;
        const { resolveUserScopedMediaKey } = await import('./media.service.js');
        const s3Bucket = process.env.S3_BUCKET || 'jahat-media';
        const rawKey = resolveUserScopedMediaKey(request.authUser.id, request.authUser.role, filename);
        const mediaAsset = await prisma.mediaAsset.create({
            data: {
                originalFilename: filename,
                title: title || filename,
                rawS3Key: rawKey,
                fileSize: BigInt(fileSize),
                status: 'UPLOADING',
                lessonId: lessonId || null,
            },
        });
        return {
            assetId: mediaAsset.id,
            rawS3Key: rawKey,
            uploadUrl: `/api/v1/media/upload/${mediaAsset.id}`,
            bucket: s3Bucket,
        };
    });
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
};
