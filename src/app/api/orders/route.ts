import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import bcrypt from "bcryptjs";
import Zarinpal from "zarinpal-nodejs";

// GET /api/orders - Get order history for current user
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    console.log("[DEBUG API ORDERS] GET session:", JSON.stringify(session));
    const userId = session?.user?.id;
    console.log("[DEBUG API ORDERS] GET userId:", userId);

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify user actually exists in the database
    const userExists = await db.user.findUnique({
      where: { id: userId },
    });
    console.log("[DEBUG API ORDERS] GET userExists:", !!userExists);

    if (!userExists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orders = await db.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error("Error fetching orders:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/orders - Create a new order & initiate Zarinpal payment
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    console.log("[DEBUG API ORDERS] POST session:", JSON.stringify(session));
    const userId = session?.user?.id;
    console.log("[DEBUG API ORDERS] POST userId:", userId);

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify user actually exists in the database
    const userExists = await db.user.findUnique({
      where: { id: userId },
    });
    console.log("[DEBUG API ORDERS] POST userExists:", !!userExists);

    if (!userExists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      items,
      totalPrice,
      discountAmount = 0,
      priceAfterDiscount,
      couponCode = null,
      firstName,
      lastName,
      phone,
      email = null,
      address = null,
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Items array is required" },
        { status: 400 },
      );
    }

    // Check if ZarinPal is active in settings
    const activeSetting = await db.setting.findUnique({
      where: { key: "zarinpalActive" },
    });
    if (activeSetting && activeSetting.value === "false") {
      return NextResponse.json(
        {
          error:
            "درگاه پرداخت زرین‌پال غیرفعال است. لطفا با پشتیبانی تماس بگیرید.",
        },
        { status: 400 },
      );
    }

    // Get origin/host dynamically for callback URL
    const origin =
      request.nextUrl.origin ||
      `${request.headers.get("x-forwarded-proto") || "http"}://${request.headers.get("host")}`;

    // Create the Order in PENDING status first; generate trackingCode server-side
    const generateTrackingCode = (len = 8) => {
      const chars =
        "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
      let out = "";
      try {
        const { randomBytes } = require("crypto");
        const rb = randomBytes(len);
        for (let i = 0; i < len; i++) out += chars[rb[i] % chars.length];
      } catch (e) {
        for (let i = 0; i < len; i++)
          out += chars[Math.floor(Math.random() * chars.length)];
      }
      return `JHT-${out}`;
    };

    const newOrder = await db.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          userId,
          totalPrice,
          trackingCode: generateTrackingCode(),
          discountAmount,
          priceAfterDiscount,
          couponCode,
          firstName,
          lastName,
          phone,
          email,
          address,
          status: priceAfterDiscount <= 0 ? "SUCCESS" : "PENDING", // If free, mark as SUCCESS
        },
      });

      // Create order items
      for (const item of items) {
        let productId = item.id;

        const productExists = await tx.product.findUnique({
          where: { id: productId },
        });

        if (!productExists) {
          const firstProduct = await tx.product.findFirst();
          if (firstProduct) {
            productId = firstProduct.id;
          } else {
            throw new Error(
              `Product with ID ${item.id} not found in database.`,
            );
          }
        }

        await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: productId,
            quantity: item.quantity || 1,
            price: item.price || 0,
          },
        });
      }

      return order;
    });

    // If order is free, immediately complete it without redirecting to Zarinpal gateway
    if (priceAfterDiscount <= 0) {
      return NextResponse.json(
        { redirectUrl: `/cart/complete?orderId=${newOrder.id}&refId=FREE` },
        { status: 201 }
      );
    }

    // Initiate ZarinPal payment gateway
    const zarinpalSetting = await db.setting.findUnique({
      where: { key: "zarinpalMerchantId" },
    });
    const merchantId =
      zarinpalSetting?.value || process.env.ZARINPAL_MERCHANT_ID;
    const amountInToman = Math.floor(priceAfterDiscount / 10);
    const callbackUrl = `${origin}/api/payment/callback`;

    if (!merchantId || merchantId.length !== 36) {
      await db.order.update({
        where: { id: newOrder.id },
        data: { status: "FAILED" },
      });
      return NextResponse.json(
        { error: "تنظیمات درگاه پرداخت زرین‌پال نامعتبر است." },
        { status: 400 },
      );
    }

    // 2. Real ZarinPal gateway flow
    try {
      const sandboxSetting = await db.setting.findUnique({
        where: { key: "zarinpalSandbox" },
      });
      const isSandbox = sandboxSetting?.value === "true";

      const zarinpal = new Zarinpal(merchantId, false);
      if (isSandbox) {
        zarinpal.sandbox = true;
      }

      const paymentResponse = await zarinpal.paymentRequest({
        amount: amountInToman,
        description: `سفارش شماره ${newOrder.id} جهت`,
        callback_url: `${callbackUrl}?orderId=${newOrder.id}`,
        mobile: phone,
        email: email || undefined,
        currency: "IRT",
      });

      // If paymentResponse is undefined, it means a network/TLS connection failure occurred internally
      if (!paymentResponse) {
        await db.order.update({
          where: { id: newOrder.id },
          data: { status: "FAILED" },
        });
        return NextResponse.json(
          {
            error:
              "خطا در اتصال امن (TLS) به سرور زرین‌پال. ارتباط شبکه قطع شد. لطفاً بررسی کنید که فیلترشکن خاموش باشد و پورت‌های سرور باز باشند.",
          },
          { status: 400 },
        );
      }

      if (zarinpal.wasSuccessfull(paymentResponse)) {
        const authority = zarinpal.getAuthority(paymentResponse);
        let redirectUrl = zarinpal.getRedirectURL(paymentResponse);

        if (isSandbox) {
          redirectUrl = redirectUrl
            .replace("www.zarinpal.com", "sandbox.zarinpal.com")
            .replace("payment.zarinpal.com", "sandbox.zarinpal.com");
        }

        // Save real authority code in DB
        await db.order.update({
          where: { id: newOrder.id },
          data: { authority },
        });

        return NextResponse.json({ redirectUrl }, { status: 201 });
      } else {
        const errorMsg =
          zarinpal.translateError(paymentResponse) ||
          "خطا در برقراری ارتباط با درگاه پرداخت";

        // Update status to FAILED in DB
        await db.order.update({
          where: { id: newOrder.id },
          data: { status: "FAILED" },
        });

        return NextResponse.json({ error: errorMsg }, { status: 400 });
      }
    } catch (paymentError: any) {
      console.error("Zarinpal API Error:", paymentError);

      // Fallback update to FAILED
      await db.order.update({
        where: { id: newOrder.id },
        data: { status: "FAILED" },
      });

      return NextResponse.json(
        { error: "خطا در اتصال به درگاه پرداخت ZarinPal" },
        { status: 500 },
      );
    }
  } catch (error: any) {
    console.error("Error creating order:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 },
    );
  }
}
