import { authenticate } from '../../middleware/auth.js';
import { createCheckout, verifyPayment } from './orders.service.js';
export const orderRoutes = async (fastify) => {
    // POST /api/v1/orders/checkout
    fastify.post('/checkout', {
        preHandler: [authenticate],
        schema: {
            tags: ['Orders & Payments'],
            summary: 'Initiate order checkout and get payment gateway redirect URL',
            body: {
                type: 'object',
                required: ['courseId'],
                properties: {
                    courseId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const userId = request.authUser.id;
        const { courseId } = request.body;
        try {
            const checkout = await createCheckout(userId, courseId);
            return {
                success: true,
                data: checkout,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (message === 'COURSE_NOT_FOUND') {
                return reply.status(404).send({ success: false, error: 'COURSE_NOT_FOUND', message: 'دوره مورد نظر یافت نشد' });
            }
            return reply.status(500).send({ success: false, error: 'CHECKOUT_FAILED', message });
        }
    });
    // POST /api/v1/orders/verify
    fastify.post('/verify', {
        schema: {
            tags: ['Orders & Payments'],
            summary: 'Verify payment gateway callback authority',
            body: {
                type: 'object',
                required: ['authority'],
                properties: {
                    authority: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { authority } = request.body;
        try {
            const result = await verifyPayment(authority);
            return {
                success: true,
                data: result,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return reply.status(400).send({ success: false, error: 'VERIFY_FAILED', message });
        }
    });
};
