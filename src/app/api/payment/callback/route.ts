import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import Zarinpal from "zarinpal-nodejs";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const authority = searchParams.get("Authority");
  const status = searchParams.get("Status");
  const orderId = searchParams.get("orderId");

  // Get origin dynamically for redirects
  const origin = request.nextUrl.origin || `${request.headers.get("x-forwarded-proto") || "http"}://${request.headers.get("host")}`;

  try {
    if (!authority) {
      return NextResponse.redirect(`${origin}/cart?error=missing_authority`);
    }

    // Retrieve order by ID or authority code
    const order = await db.order.findFirst({
      where: {
        OR: [
          { id: orderId || undefined },
          { authority: authority }
        ]
      }
    });

    if (!order) {
      return NextResponse.redirect(`${origin}/cart?error=order_not_found`);
    }

    // If order was already successfully completed, just redirect to complete page
    if (order.status === "SUCCESS") {
      return NextResponse.redirect(`${origin}/cart/complete?orderId=${order.id}&refId=${order.paymentRefId || "AlreadyCompleted"}`);
    }

    // Check payment gateway status parameter
    if (status !== "OK") {
      await db.order.update({
        where: { id: order.id },
        data: { status: "FAILED" }
      });
      return NextResponse.redirect(`${origin}/cart?error=payment_failed_or_cancelled`);
    }

    const zarinpalSetting = await db.setting.findUnique({
      where: { key: "zarinpalMerchantId" }
    });
    const merchantId = zarinpalSetting?.value || process.env.ZARINPAL_MERCHANT_ID;

    // 1. Mock Payment verification bypass (if no real merchant ID configured)
    if (!merchantId || merchantId.length !== 36) {
      const mockRefId = `${Math.floor(10000000 + Math.random() * 90000000)}`;
      
      await db.order.update({
        where: { id: order.id },
        data: {
          status: "SUCCESS",
          paymentRefId: mockRefId
        }
      });

      // Redirect to success page with session variables populated
      return NextResponse.redirect(`${origin}/cart/complete?orderId=${order.id}&refId=${mockRefId}`);
    }

    // 2. Real ZarinPal verification flow
    try {
      const sandboxSetting = await db.setting.findUnique({
        where: { key: "zarinpalSandbox" }
      });
      const isSandbox = sandboxSetting?.value === "true";

      const zarinpal = new Zarinpal(merchantId, false);
      if (isSandbox) {
        zarinpal.sandbox = true;
      }
      
      const amountInToman = Math.floor(order.priceAfterDiscount / 10);

      const verifyResponse = await zarinpal.verifyPayment({
        amount: amountInToman,
        authority: authority
      });

      // If verifyResponse is undefined, it means a network/TLS connection failure occurred internally
      if (!verifyResponse) {
        await db.order.update({
          where: { id: order.id },
          data: { status: "FAILED" }
        });
        return NextResponse.redirect(`${origin}/cart?error=gateway_connection_error`);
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

        return NextResponse.redirect(`${origin}/cart/complete?orderId=${order.id}&refId=${refId}`);
      } else {
        const errCode = verifyResponse?.errors?.code || "verification_error";
        
        await db.order.update({
          where: { id: order.id },
          data: { status: "FAILED" }
        });

        return NextResponse.redirect(`${origin}/cart?error=verification_failed&code=${errCode}`);
      }
    } catch (verError) {
      console.error("Zarinpal Verify API Error:", verError);
      
      await db.order.update({
        where: { id: order.id },
        data: { status: "FAILED" }
      });

      return NextResponse.redirect(`${origin}/cart?error=gateway_verification_error`);
    }

  } catch (error) {
    console.error("Error handling payment callback:", error);
    return NextResponse.redirect(`${origin}/cart?error=callback_internal_error`);
  }
}
