import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { checkUserOwnedProducts } from "@/lib/enrollment";
import { isDigitalProductType } from "@/lib/cart-store";
import Zarinpal from "@/lib/zarinpal";
import { randomBytes } from "crypto";

// GET /api/orders - Get order history for current user
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userExists = await db.user.findUnique({
      where: { id: userId },
    });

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
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userExists = await db.user.findUnique({
      where: { id: userId },
    });

    if (!userExists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      items,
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

    // Server-side price calculation: fetch actual prices from DB
    const candidateIds = new Set<string>();
    for (const item of items) {
      if (item.id) candidateIds.add(String(item.id).trim());
      if (item.productId) candidateIds.add(String(item.productId).trim());
    }
    const allIds = Array.from(candidateIds);

    const directProducts = await db.product.findMany({
      where: { id: { in: allIds } },
      include: { courses: true },
    });

    const productLookup = new Map<string, any>();
    for (const p of directProducts) {
      productLookup.set(p.id, p);
    }

    // For any IDs not found directly in Product table, check Course, Book, and Podcast tables
    const unresolvedIds = allIds.filter((id) => !productLookup.has(id));

    if (unresolvedIds.length > 0) {
      const [courses, books, podcasts] = await Promise.all([
        db.course.findMany({
          where: { id: { in: unresolvedIds } },
          include: { product: true },
        }),
        db.book.findMany({
          where: { id: { in: unresolvedIds } },
          include: { product: true },
        }),
        db.podcast.findMany({
          where: { id: { in: unresolvedIds } },
          include: { product: true },
        }),
      ]);

      for (const c of courses) {
        if (c.product) {
          const prodWithCourse = { ...c.product, courses: [c] };
          productLookup.set(c.id, prodWithCourse);
          productLookup.set(c.productId, prodWithCourse);
        }
      }
      for (const b of books) {
        if (b.product) {
          productLookup.set(b.id, b.product);
          productLookup.set(b.productId, b.product);
        }
      }
      for (const pod of podcasts) {
        if (pod.product) {
          productLookup.set(pod.id, pod.product);
          productLookup.set(pod.productId, pod.product);
        }
      }
    }

    let totalPrice = 0;
    const resolvedItems: Array<{ productId: string; quantity: number; price: number }> = [];

    for (const item of items) {
      const product =
        (item.productId && productLookup.get(String(item.productId).trim())) ||
        productLookup.get(String(item.id).trim());

      if (!product) {
        return NextResponse.json(
          { error: `محصول با شناسه ${item.id} یافت نشد.` },
          { status: 400 },
        );
      }

      // Check for course-level promotional discount in course.features
      let basePrice = product.price;
      let unitPrice = basePrice;
      const linkedCourse = product.courses?.[0];
      if (linkedCourse && linkedCourse.features && typeof linkedCourse.features === "object") {
        const feat = linkedCourse.features as any;
        const dp = feat.discountPrice != null ? Number(feat.discountPrice) : null;
        const dPct = feat.discountPercent != null ? Number(feat.discountPercent) : null;
        const hasPromoDiscount =
          (dp !== null && dp > 0 && dp < basePrice) ||
          (dPct !== null && dPct > 0 && dPct < 100);
        if (hasPromoDiscount) {
          unitPrice = dp !== null && dp > 0 ? dp : Math.round(basePrice * (1 - (dPct || 0) / 100));
        }
      }

      // Digital products (COURSE, BOOK, PODCAST, BUNDLE, PRODUCT) must strictly clamp quantity to 1
      const isDigital = isDigitalProductType(product.type);
      const quantity = isDigital ? 1 : Math.max(1, item.quantity || 1);

      totalPrice += unitPrice * quantity;
      resolvedItems.push({
        productId: product.id,
        quantity,
        price: unitPrice,
      });
    }

    // Duplicate purchase prevention: check if user already owns any of the courses or bundles
    const productIdsToOrder = resolvedItems.map((i) => i.productId);
    const { hasOwned } = await checkUserOwnedProducts(userId, productIdsToOrder);
    if (hasOwned) {
      return NextResponse.json(
        { error: "شما قبلاً این دوره یا بسته آموزشی را خریداری کرده‌اید و به آن دسترسی دارید." },
        { status: 400 }
      );
    }

    // Server-side discount calculation
    let discountAmount = 0;
    if (couponCode) {
      const coupon = await db.coupon.findUnique({
        where: { code: couponCode.trim().toUpperCase() },
      });

      if (
        coupon &&
        coupon.active &&
        (!coupon.expiresAt || new Date(coupon.expiresAt) >= new Date()) &&
        (coupon.maxUses === null || coupon.uses < coupon.maxUses)
      ) {
        if (coupon.discountAmount && coupon.discountAmount > 0) {
          discountAmount = Math.min(totalPrice, coupon.discountAmount);
        } else if (coupon.discountPercent) {
          discountAmount = Math.floor(totalPrice * (coupon.discountPercent / 100));
        }
      }
    }

    const priceAfterDiscount = Math.max(0, totalPrice - discountAmount);

    // Currency normalization
    const currencySetting = await db.setting.findUnique({
      where: { key: "currency" },
    });
    const currentCurrency = currencySetting?.value?.toUpperCase() || "IRR";
    const amountInToman =
      currentCurrency === "IRT"
        ? priceAfterDiscount
        : Math.floor(priceAfterDiscount / 10);

    // Check if ZarinPal is active in settings
    const activeSetting = await db.setting.findUnique({
      where: { key: "zarinpalActive" },
    });
    if (activeSetting && activeSetting.value === "false" && priceAfterDiscount > 0) {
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
      process.env.NEXT_PUBLIC_BASE_URL ||
      request.nextUrl.origin ||
      `${request.headers.get("x-forwarded-proto") || "http"}://${request.headers.get("host")}`;

    const generateTrackingCode = (len = 8) => {
      const chars =
        "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
      let out = "";
      const rb = randomBytes(len);
      for (let i = 0; i < len; i++) out += chars[rb[i] % chars.length];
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
          currency: currentCurrency,
          couponCode: discountAmount > 0 && couponCode ? couponCode.trim().toUpperCase() : null,
          firstName,
          lastName,
          phone,
          email,
          address,
          status: priceAfterDiscount <= 0 ? "SUCCESS" : "PENDING",
        },
      });

      for (const item of resolvedItems) {
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
          },
        });
      }

      // Only increment coupon usage immediately for 100% free orders (paid orders increment in payment callback)
      if (couponCode && discountAmount > 0 && priceAfterDiscount <= 0) {
        const coupon = await tx.coupon.findUnique({
          where: { code: couponCode.trim().toUpperCase() },
        });
        if (coupon) {
          const usageFilter =
            coupon.maxUses !== null
              ? { uses: { lt: coupon.maxUses } }
              : { maxUses: null };
          await tx.coupon.updateMany({
            where: {
              id: coupon.id,
              ...usageFilter,
            },
            data: { uses: { increment: 1 } },
          });
        }
      }

      return order;
    });

    // If order is free, immediately complete it
    if (priceAfterDiscount <= 0) {
      return NextResponse.json(
        {
          id: newOrder.id,
          totalPrice,
          discountAmount,
          priceAfterDiscount,
          redirectUrl: `/cart/complete?orderId=${newOrder.id}&refId=FREE`,
        },
        { status: 201 },
      );
    }

    // Initiate ZarinPal payment gateway
    const zarinpalSetting = await db.setting.findUnique({
      where: { key: "zarinpalMerchantId" },
    });
    const merchantId =
      zarinpalSetting?.value || process.env.ZARINPAL_MERCHANT_ID;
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

      console.log("[ZARINPAL_DEBUG] Payment response payload:", JSON.stringify(paymentResponse));

      if (zarinpal.wasSuccessfull(paymentResponse)) {
        const authority = zarinpal.getAuthority(paymentResponse);
        let redirectUrl = zarinpal.getRedirectURL(paymentResponse);

        if (isSandbox) {
          redirectUrl = redirectUrl
            .replace("www.zarinpal.com", "sandbox.zarinpal.com")
            .replace("payment.zarinpal.com", "sandbox.zarinpal.com");
        }

        await db.order.update({
          where: { id: newOrder.id },
          data: { authority },
        });

        return NextResponse.json(
          {
            id: newOrder.id,
            totalPrice,
            discountAmount,
            priceAfterDiscount,
            redirectUrl,
          },
          { status: 201 },
        );
      } else {
        const errorMsg =
          zarinpal.translateError(paymentResponse) ||
          "خطا در برقراری ارتباط با درگاه پرداخت زرین‌پال";

        console.error("[ZARINPAL_DEBUG] Payment request failed with response:", {
          errorMsg,
          paymentResponse,
        });

        await db.order.update({
          where: { id: newOrder.id },
          data: { status: "FAILED" },
        });

        return NextResponse.json(
          {
            error: errorMsg,
            details: paymentResponse?.errors || paymentResponse,
          },
          { status: 400 },
        );
      }
    } catch (paymentError: any) {
      console.error("[ZARINPAL_DEBUG] Network/TLS/Request Exception:", paymentError);

      await db.order.update({
        where: { id: newOrder.id },
        data: { status: "FAILED" },
      });

      const errMessage = paymentError?.message || String(paymentError);
      const errCode = paymentError?.code || paymentError?.cause?.code || "";

      const isTLSOrNetwork =
        errCode === "ECONNREFUSED" ||
        errCode === "ENOTFOUND" ||
        errCode === "ETIMEDOUT" ||
        errMessage.includes("fetch failed") ||
        errMessage.includes("TLS") ||
        errMessage.includes("SSL") ||
        errMessage.includes("certificate") ||
        errCode.includes("TLS") ||
        errCode.includes("CERT");

      const userFriendlyMessage = isTLSOrNetwork
        ? `خطا در اتصال به سرور زرین‌پال (${errCode || errMessage}). لطفاً بررسی کنید که فیلترشکن خاموش باشد و پورت‌های سرور باز باشند.`
        : `خطا در ارتباط با درگاه پرداخت زرین‌پال: ${errMessage}`;

      return NextResponse.json(
        {
          error: userFriendlyMessage,
          debug: {
            message: errMessage,
            code: errCode,
            cause: paymentError?.cause?.message || paymentError?.cause || null,
          },
        },
        { status: 502 },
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