import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import Zarinpal from "zarinpal-nodejs";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { merchantId } = await request.json();

    if (!merchantId || merchantId.trim().length !== 36) {
      return NextResponse.json({
        success: false,
        message: "کد مرچنت نامعتبر است (باید دقیقا ۳۶ کاراکتر باشد)."
      }, { status: 200 });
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

      const res = await zarinpal.getAllUnverifiedRequests();

      // If res is undefined, the library caught a network/socket connection error internally
      if (!res) {
        return NextResponse.json({
          success: false,
          message: "خطا در اتصال امن (TLS) به سرور زرین‌پال. ارتباط شبکه برقرار نشد. این خطا معمولاً به دلیل فیلترینگ، تحریم یا مسدود بودن پورت‌های خارجی روی سرور است."
        }, { status: 200 });
      }

      // If errors array exists or the code is negative, the merchant ID is invalid
      if (res.errors && Object.keys(res.errors).length > 0) {
        const errorMsg = zarinpal.translateError(res) || "کد مرچنت نامعتبر است یا آی‌پی سرور در زرین‌پال ثبت نشده است.";
        return NextResponse.json({
          success: false,
          message: errorMsg
        }, { status: 200 });
      }

      // Typically, a successful response has code 100 in data (even if list is empty)
      if (res?.data?.code === 100 || res?.data?.code === 101 || res?.data || res?.data?.authorities) {
        return NextResponse.json({
          success: true,
          message: "ارتباط با درگاه زرین‌پال با موفقیت برقرار شد. کد مرچنت معتبر است."
        }, { status: 200 });
      }

      return NextResponse.json({
        success: false,
        message: "پاسخ نامشخص از زرین‌پال. کد مرچنت را بررسی کنید."
      }, { status: 200 });

    } catch (apiError: any) {
      console.error("Zarinpal API Check Error:", apiError);
      
      let userFriendlyMessage = "خطا در برقراری ارتباط با سرور زرین‌پال.";
      if (
        apiError.code === "ECONNRESET" || 
        apiError.message?.includes("socket disconnected") || 
        apiError.message?.includes("TLS") ||
        apiError.message?.includes("secure connection")
      ) {
        userFriendlyMessage = "خطا در اتصال امن (TLS) به سرور زرین‌پال. ارتباط شبکه قطع شد. این خطا معمولاً به دلیل فیلترینگ، قطعی موقت درگاه یا تنظیمات فایروال سرور رخ می‌دهد.";
      } else if (apiError.message) {
        userFriendlyMessage = `خطا در ارتباط با زرین‌پال: ${apiError.message}`;
      }

      return NextResponse.json({
        success: false,
        message: userFriendlyMessage
      }, { status: 200 });
    }

  } catch (error) {
    console.error("[CHECK_ZARINPAL_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
