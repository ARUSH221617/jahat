import { prisma } from '../../database/index.js';
export async function createCheckout(userId, courseId) {
    const course = await prisma.course.findUnique({
        where: { id: courseId },
        include: { product: true },
    });
    if (!course) {
        throw new Error('COURSE_NOT_FOUND');
    }
    const user = await prisma.user.findUnique({
        where: { id: userId },
    });
    if (!user) {
        throw new Error('USER_NOT_FOUND');
    }
    const amount = course.product.price;
    let authority = `A00000000000000000000000000${Date.now()}`;
    // If gateway is configured and amount > 0, request payment authority from ZarinPal
    if (amount > 0) {
        const merchantId = (await prisma.setting.findUnique({ where: { key: 'zarinpalMerchantId' } }))?.value ||
            process.env.ZARINPAL_MERCHANT_ID;
        if (merchantId) {
            const callbackUrl = process.env.PAYMENT_CALLBACK_URL ||
                `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment/verify`;
            try {
                const zpRes = await fetch('https://api.zarinpal.com/pg/v4/payment/request.json', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        merchant_id: merchantId,
                        amount: Math.round(amount),
                        description: `خرید دوره ${course.product.title || course.product.slug || 'جهت'}`,
                        callback_url: callbackUrl,
                    }),
                });
                const zpData = (await zpRes.json());
                if (zpData?.data?.authority && (zpData.data.code === 100 || zpData.data.code === 101)) {
                    authority = zpData.data.authority;
                }
            }
            catch (err) {
                console.error('Failed to initiate ZarinPal payment request:', err);
            }
        }
    }
    // Create Order with persisted authority
    const order = await prisma.order.create({
        data: {
            userId,
            totalPrice: amount,
            priceAfterDiscount: amount,
            status: amount === 0 ? 'COMPLETED' : 'PENDING',
            authority,
            paymentRefId: amount === 0 ? 'FREE_ACCESS' : null,
            firstName: user.name || 'User',
            lastName: '',
            phone: user.mobile,
            items: {
                create: {
                    productId: course.productId,
                    quantity: 1,
                    price: amount,
                },
            },
        },
    });
    const paymentUrl = amount === 0
        ? `/payment/verify?Authority=${authority}&Status=OK&orderId=${order.id}`
        : `https://www.zarinpal.com/pg/StartPay/${authority}`;
    return {
        orderId: order.id,
        amount,
        authority,
        paymentUrl,
    };
}
export async function verifyPayment(authority) {
    if (!authority || typeof authority !== 'string') {
        throw new Error('INVALID_AUTHORITY');
    }
    // Find order strictly by authority
    const order = await prisma.order.findFirst({
        where: {
            authority,
        },
        include: {
            items: {
                include: { product: { include: { courses: true } } },
            },
        },
    });
    if (!order) {
        throw new Error('ORDER_NOT_FOUND');
    }
    // Idempotent: return success if already completed
    if (order.status === 'COMPLETED' || order.status === 'SUCCESS') {
        return {
            paid: true,
            orderId: order.id,
            refId: order.paymentRefId || 'ALREADY_PAID',
        };
    }
    if (order.status !== 'PENDING') {
        throw new Error(`ORDER_INVALID_STATUS_${order.status}`);
    }
    // Handle free course enrollment
    if (order.priceAfterDiscount === 0) {
        await prisma.order.update({
            where: { id: order.id },
            data: {
                status: 'COMPLETED',
                paymentRefId: 'FREE_ENROLLMENT',
            },
        });
        return {
            paid: true,
            orderId: order.id,
            refId: 'FREE_ENROLLMENT',
        };
    }
    // For paid orders, verify with ZarinPal using DB price and server-configured merchantId
    const merchantId = (await prisma.setting.findUnique({ where: { key: 'zarinpalMerchantId' } }))?.value ||
        process.env.ZARINPAL_MERCHANT_ID;
    let refId = '';
    if (merchantId) {
        const res = await fetch('https://api.zarinpal.com/pg/v4/payment/verify.json', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                merchant_id: merchantId,
                amount: Math.round(order.priceAfterDiscount),
                authority,
            }),
        });
        const data = (await res.json());
        if (data?.data?.code === 100 || data?.data?.code === 101) {
            refId = String(data.data.ref_id);
        }
        else {
            const errorMsg = data?.errors?.message || 'ZARINPAL_VERIFICATION_FAILED';
            throw new Error(`PAYMENT_GATEWAY_ERROR: ${errorMsg}`);
        }
    }
    else if (process.env.NODE_ENV === 'production') {
        throw new Error('MERCHANT_ID_NOT_CONFIGURED');
    }
    else {
        // Development / test fallback reference
        refId = `DEV_REF_${Date.now().toString().slice(-8)}`;
    }
    await prisma.order.update({
        where: { id: order.id },
        data: {
            status: 'COMPLETED',
            paymentRefId: refId,
        },
    });
    return {
        paid: true,
        orderId: order.id,
        refId,
    };
}
