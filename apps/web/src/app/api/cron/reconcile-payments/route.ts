import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import Zarinpal from "@/lib/zarinpal";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Unconditional security check failing closed
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const now = Date.now();
    const fifteenMinutesAgo = new Date(now - 15 * 60 * 1000);
    const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(now - 48 * 60 * 60 * 1000);

    let reconciledCount = 0;

    // 1. First reconcile pending orders that have an authority before expiring anything
    const pendingOrders = await db.order.findMany({
      where: {
        status: "PENDING",
        authority: { not: null },
        createdAt: { gte: twoDaysAgo, lt: fifteenMinutesAgo },
      },
      take: 50,
      orderBy: { createdAt: "desc" },
    });

    const zarinpalSetting = await db.setting.findUnique({
      where: { key: "zarinpalMerchantId" },
    });
    const merchantId = zarinpalSetting?.value || process.env.ZARINPAL_MERCHANT_ID;

    if (merchantId && merchantId.length === 36 && pendingOrders.length > 0) {
      const sandboxSetting = await db.setting.findUnique({
        where: { key: "zarinpalSandbox" },
      });
      const isSandbox = sandboxSetting?.value === "true";

      const zarinpal = new Zarinpal(merchantId, false);
      if (isSandbox) {
        zarinpal.sandbox = true;
      }

      for (const order of pendingOrders) {
        if (!order.authority) continue;

        try {
          const amountInToman =
            order.currency?.toUpperCase() === "IRT"
              ? order.priceAfterDiscount
              : Math.floor(order.priceAfterDiscount / 10);

          const verifyResponse = await zarinpal.verifyPayment({
            amount: amountInToman,
            authority: order.authority,
          });

          if (zarinpal.wasVerifySuccessfull(verifyResponse)) {
            const refId = zarinpal.getRefID(verifyResponse) || "RECONCILED";

            await db.order.update({
              where: { id: order.id },
              data: {
                status: "SUCCESS",
                paymentRefId: refId.toString(),
              },
            });

            // Atomically increment coupon usage on verified reconciliation
            if (order.couponCode && order.discountAmount > 0) {
              const coupon = await db.coupon.findUnique({
                where: { code: order.couponCode.trim().toUpperCase() },
              });
              if (coupon) {
                const usageFilter =
                  coupon.maxUses !== null
                    ? { uses: { lt: coupon.maxUses } }
                    : { maxUses: null };
                await db.coupon.updateMany({
                  where: {
                    id: coupon.id,
                    ...usageFilter,
                  },
                  data: { uses: { increment: 1 } },
                });
              }
            }

            reconciledCount++;
          }
        } catch (err) {
          console.warn(`Payment reconcile check failed for order ${order.id}:`, err);
        }
      }
    }

    // 2. Mark remaining unverified PENDING orders older than 2 hours as EXPIRED
    const expiredResult = await db.order.updateMany({
      where: {
        status: "PENDING",
        createdAt: { lt: twoHoursAgo },
      },
      data: {
        status: "EXPIRED",
      },
    });

    return NextResponse.json({
      reconciledCount,
      expiredCount: expiredResult.count,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Error in reconcile-payments cron:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}
