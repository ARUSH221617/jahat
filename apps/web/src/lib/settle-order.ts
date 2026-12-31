import type { Order } from "@prisma/client";
import { db } from "@/lib/db";

// Both the payment callback and the reconciler can observe the same verification.
export async function settleVerifiedOrder(order: Order, ref: string) {
  if (!order.authority) throw Error("Missing payment authority");
  return db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: {
        id: order.id,
        authority: order.authority,
        priceAfterDiscount: order.priceAfterDiscount,
        currency: order.currency,
        status: { in: ["PENDING", "FAILED", "EXPIRED"] },
      },
      data: { status: "SUCCESS", paymentRefId: ref },
    });
    if (!count) {
      const current = await tx.order.findUnique({
        where: { id: order.id },
        select: { status: true, authority: true },
      });
      if (
        current?.authority !== order.authority ||
        !["SUCCESS", "PAID"].includes(current.status)
      )
        throw Error("Order changed during verification");
      return false;
    }
    if (order.couponCode && order.discountAmount > 0) {
      const coupon = await tx.coupon.findUnique({
        where: { code: order.couponCode.trim().toUpperCase() },
      });
      if (coupon)
        await tx.coupon.updateMany({
          where: {
            id: coupon.id,
            ...(coupon.maxUses === null
              ? { maxUses: null }
              : { uses: { lt: coupon.maxUses } }),
          },
          data: { uses: { increment: 1 } },
        });
    }
    return true;
  });
}
