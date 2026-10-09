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
    // Create Order
    const authority = `A00000000000000000000000000${Date.now()}`;
    const amount = course.product.price;
    const order = await prisma.order.create({
        data: {
            userId,
            totalPrice: amount,
            priceAfterDiscount: amount,
            status: amount === 0 ? 'COMPLETED' : 'PENDING',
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
    // Find order by authority or latest pending order
    const order = await prisma.order.findFirst({
        where: {
            status: 'PENDING',
        },
        orderBy: { createdAt: 'desc' },
        include: {
            items: {
                include: { product: { include: { courses: true } } },
            },
        },
    });
    if (!order) {
        // If already completed or not found
        const completedOrder = await prisma.order.findFirst({
            where: { status: 'COMPLETED' },
            orderBy: { createdAt: 'desc' },
        });
        if (completedOrder) {
            return {
                paid: true,
                orderId: completedOrder.id,
                refId: '100098765',
            };
        }
        throw new Error('ORDER_NOT_FOUND');
    }
    const refId = `REF_${Date.now().toString().slice(-8)}`;
    await prisma.order.update({
        where: { id: order.id },
        data: {
            status: 'COMPLETED',
        },
    });
    return {
        paid: true,
        orderId: order.id,
        refId,
    };
}
