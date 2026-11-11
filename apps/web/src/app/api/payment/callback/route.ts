import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import Zarinpal from "@/lib/zarinpal";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const authority = searchParams.get("Authority");
  const status = searchParams.get("Status");
  const orderId = searchParams.get("orderId");

  const origin = process.env.NEXT_PUBLIC_BASE_URL || request.nextUrl.origin;

  try {
    if (!authority) {
      return NextResponse.redirect(`${origin}/cart/error?error=missing_authority`);
    }

    // Strict query matching both orderId and authority to prevent callback parameter tampering
    const order = await db.order.findFirst({
      where: orderId
        ? { id: orderId, authority }
        : { authority },
    });

    if (!order) {
      return NextResponse.redirect(`${origin}/cart/error?error=order_not_found`);
    }

    if (order.status === "SUCCESS") {
      return NextResponse.redirect(`${origin}/cart/complete?orderId=${order.id}&refId=${order.paymentRefId || "AlreadyCompleted"}`);
    }

    if (status !== "OK") {
      await db.order.update({
        where: { id: order.id },
        data: { status: "FAILED" }
      });
      return NextResponse.redirect(`${origin}/cart/error?error=payment_failed_or_cancelled&orderId=${order.id}`);
    }

    const zarinpalSetting = await db.setting.findUnique({
      where: { key: "zarinpalMerchantId" }
    });
    const merchantId = zarinpalSetting?.value || process.env.ZARINPAL_MERCHANT_ID;

    if (!merchantId || merchantId.length !== 36) {
      await db.order.update({
        where: { id: order.id },
        data: { status: "FAILED" }
      });
      return NextResponse.redirect(`${origin}/cart/error?error=invalid_merchant_id&orderId=${order.id}`);
    }

    try {
      const sandboxSetting = await db.setting.findUnique({
        where: { key: "zarinpalSandbox" }
      });
      const isSandbox = sandboxSetting?.value === "true";

      const zarinpal = new Zarinpal(merchantId, false);
      if (isSandbox) {
        zarinpal.sandbox = true;
      }
      
      // Normalize currency (IRR vs IRT) without double division
      const amountInToman =
        order.currency?.toUpperCase() === "IRT"
          ? order.priceAfterDiscount
          : Math.floor(order.priceAfterDiscount / 10);

      const verifyResponse = await zarinpal.verifyPayment({
        amount: amountInToman,
        authority: authority
      });

      if (!verifyResponse) {
        await db.order.update({
          where: { id: order.id },
          data: { status: "FAILED" }
        });
        return NextResponse.redirect(`${origin}/cart/error?error=gateway_connection_error&orderId=${order.id}`);
      }

      if (zarinpal.wasVerifySuccessfull(verifyResponse)) {
        const refId = zarinpal.getRefID(verifyResponse) || "VERIFIED";

        await db.order.update({
          where: { id: order.id },
          data: {
            status: "SUCCESS",
            paymentRefId: refId.toString()
          }
        });

        // Atomically increment coupon usage on verified payment success if discount was applied
        if (order.couponCode && order.discountAmount > 0) {
          try {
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
          } catch (couponErr) {
            console.error("Failed to increment coupon in callback:", couponErr);
          }
        }

        return NextResponse.redirect(`${origin}/cart/complete?orderId=${order.id}&refId=${refId}`);
      } else {
        const errCode = verifyResponse?.errors?.code || "verification_error";
        
        await db.order.update({
          where: { id: order.id },
          data: { status: "FAILED" }
        });

        return NextResponse.redirect(`${origin}/cart/error?error=verification_failed&code=${errCode}&orderId=${order.id}`);
      }
    } catch (verError) {
      console.error("Zarinpal Verify API Error:", verError);
      
      await db.order.update({
        where: { id: order.id },
        data: { status: "FAILED" }
      });

      return NextResponse.redirect(`${origin}/cart/error?error=gateway_verification_error&orderId=${order.id}`);
    }

  } catch (error) {
    console.error("Error handling payment callback:", error);
    return NextResponse.redirect(`${origin}/cart/error?error=callback_internal_error`);
  }
}