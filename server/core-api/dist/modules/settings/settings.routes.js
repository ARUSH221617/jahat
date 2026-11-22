import { prisma } from '../../database/index.js';
import { requirePermission, requireRoles } from '../../middleware/auth.js';
import { verifyPayment } from '../orders/orders.service.js';
export const settingsRoutes = async (fastify) => {
    // Public Get General Settings (Site title, currency, etc.)
    fastify.get('/public', {
        schema: {
            tags: ['Settings'],
            summary: 'Get public site settings',
        },
    }, async () => {
        const settings = await prisma.setting.findMany({
            where: {
                key: {
                    in: [
                        'siteTitle',
                        'siteDescription',
                        'currency',
                        'contactPhone',
                        'contactEmail',
                        'footerText',
                    ],
                },
            },
        });
        const configMap = settings.reduce((acc, row) => {
            acc[row.key] = row.value;
            return acc;
        }, {});
        return { settings: configMap };
    });
    // Admin Get All Settings
    fastify.get('/', {
        preHandler: [requireRoles('ADMIN'), requirePermission('settings.access')],
        schema: {
            tags: ['Settings'],
            summary: 'Get all system settings (Admin only)',
        },
    }, async () => {
        const settings = await prisma.setting.findMany();
        const configMap = settings.reduce((acc, row) => {
            acc[row.key] = row.value;
            return acc;
        }, {});
        return { settings: configMap };
    });
    // Admin Update Settings
    fastify.put('/', {
        preHandler: [requireRoles('ADMIN'), requirePermission('settings.access')],
        schema: {
            tags: ['Settings'],
            summary: 'Update key-value system settings',
            body: {
                type: 'object',
                additionalProperties: { type: 'string' },
            },
        },
    }, async (request) => {
        const updates = request.body;
        for (const [key, value] of Object.entries(updates)) {
            await prisma.setting.upsert({
                where: { key },
                update: { value: String(value) },
                create: { key, value: String(value) },
            });
        }
        return { success: true, message: 'Settings updated' };
    });
    // Model Routing Configs (Matrix)
    fastify.get('/model-matrix', {
        preHandler: [requireRoles('ADMIN'), requirePermission('settings.access')],
        schema: {
            tags: ['Settings'],
            summary: 'Get AI Model Routing Matrix configurations',
        },
    }, async () => {
        const matrix = await prisma.modelRoutingConfig.findMany();
        return { matrix };
    });
    // Update Model Routing Matrix
    fastify.put('/model-matrix/:taskName', {
        preHandler: [requireRoles('ADMIN'), requirePermission('settings.access')],
        schema: {
            tags: ['Settings'],
            summary: 'Update routing config for a specific AI task',
            params: {
                type: 'object',
                required: ['taskName'],
                properties: { taskName: { type: 'string' } },
            },
            body: {
                type: 'object',
                required: ['primaryModelName'],
                properties: {
                    primaryModelName: { type: 'string' },
                    fallbackModels: { type: 'array', items: { type: 'string' } },
                    config: { type: 'object' },
                },
            },
        },
    }, async (request) => {
        const { taskName } = request.params;
        const body = request.body;
        const entry = await prisma.modelRoutingConfig.upsert({
            where: { taskName },
            update: {
                primaryModelName: body.primaryModelName,
                fallbackModels: body.fallbackModels || [],
                config: body.config || null,
            },
            create: {
                taskName,
                primaryModelName: body.primaryModelName,
                fallbackModels: body.fallbackModels || [],
                config: body.config || null,
            },
        });
        return { matrixEntry: entry };
    });
    // ZarinPal Payment Gateway Verification / Check
    fastify.post('/payment/zarinpal/verify', {
        schema: {
            tags: ['Settings', 'Payment'],
            summary: 'Verify ZarinPal transaction callback',
            body: {
                type: 'object',
                required: ['authority'],
                properties: {
                    authority: { type: 'string', minLength: 1 },
                },
            },
        },
    }, async (request, reply) => {
        const { authority } = request.body;
        if (!authority || typeof authority !== 'string' || authority.trim().length === 0) {
            return reply.status(400).send({ success: false, error: 'INVALID_AUTHORITY', message: 'کد پیگیری معتبر نیست' });
        }
        try {
            const result = await verifyPayment(authority.trim());
            return {
                success: true,
                refId: result.refId,
                orderId: result.orderId,
                paid: result.paid,
                code: 100,
            };
        }
        catch (err) {
            return reply.status(400).send({
                success: false,
                error: err.message || 'Payment verification failed',
            });
        }
    });
};
