import { prisma } from '../../database/index.js';
import { requirePermission, requireRoles } from '../../middleware/auth.js';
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
                required: ['authority', 'amount'],
                properties: {
                    authority: { type: 'string' },
                    amount: { type: 'number' },
                    merchantId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { authority, amount, merchantId } = request.body;
        const merchant = merchantId ||
            (await prisma.setting.findUnique({ where: { key: 'zarinpalMerchantId' } }))?.value ||
            process.env.ZARINPAL_MERCHANT_ID ||
            '';
        try {
            const res = await fetch('https://api.zarinpal.com/pg/v4/payment/verify.json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    merchant_id: merchant,
                    amount,
                    authority,
                }),
            });
            const data = (await res.json());
            if (data.data?.code === 100 || data.data?.code === 101) {
                // Update order if found
                await prisma.order.updateMany({
                    where: { authority },
                    data: {
                        status: 'COMPLETED',
                        paymentRefId: String(data.data.ref_id),
                    },
                });
                return { success: true, refId: data.data.ref_id, code: data.data.code };
            }
            return reply.status(400).send({
                success: false,
                error: data.errors?.message || 'Payment verification failed',
                code: data.errors?.code,
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, error: err.message });
        }
    });
};
