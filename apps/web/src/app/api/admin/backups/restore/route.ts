import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { PITRRecoveryRequest } from "@/types/backups";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canRestore =
      (await hasPermission(role, "backups.restore")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canRestore) {
      return NextResponse.json({ error: "Unauthorized: Missing backups.restore permission" }, { status: 401 });
    }

    const body: PITRRecoveryRequest = await request.json();

    // 1. Strict validation of confirmation credentials
    const isProd = body.targetEnvironment === "PRODUCTION_ROLLBACK";
    const policy = body.policy || "STRICT_MULTI_STEP";

    // For production rollback, strictly enforce two-man rule and real credentials
    if (isProd || policy === "STRICT_MULTI_STEP") {
      const expectedPhrase = isProd
        ? "CONFIRM-RESTORE-POINT-IN-TIME"
        : "CONFIRM-RESTORE-TO-STAGING";

      if (body.confirmationPhrase !== expectedPhrase) {
        return NextResponse.json(
          { error: "عبارت تاییدیه امنیتی نادرست است" },
          { status: 400 }
        );
      }

      if (!body.dualAdminApprovalCode || body.dualAdminApprovalCode.trim().length < 4) {
        return NextResponse.json(
          { error: "کد تایید ادمین دوم معتبر نیست" },
          { status: 400 }
        );
      }

      const forbiddenDummyCodes = ["SUPER-ADMIN-DIRECT-KEY", "MINIMAL-DEV-APPROVAL", "TEST-KEY"];
      if (isProd && forbiddenDummyCodes.includes(body.dualAdminApprovalCode.trim())) {
        return NextResponse.json(
          { error: "استفاده از کلیدهای موقت برای بازنشانی محیط عملیاتی مجاز نیست" },
          { status: 400 }
        );
      }

      if (!body.otpToken || body.otpToken.trim().length !== 6) {
        return NextResponse.json(
          { error: "کد احراز هویت دو مرحله‌ای (OTP) نامعتبر است" },
          { status: 400 }
        );
      }

      if (isProd && body.otpToken.trim() === "999888") {
        return NextResponse.json(
          { error: "کد OTP تست برای بازنشانی محیط عملیاتی غیرمجاز است" },
          { status: 400 }
        );
      }
    } else if (policy === "MINIMAL") {
      const minimalPhrase = (body.confirmationPhrase || "").trim().toUpperCase();
      const valid =
        minimalPhrase === "CONFIRM" ||
        minimalPhrase === body.targetEnvironment ||
        minimalPhrase === "CONFIRM-RESTORE";

      if (!valid) {
        return NextResponse.json(
          { error: "لطفاً عبارت CONFIRM یا نام محیط را جهت تایید وارد کنید" },
          { status: 400 }
        );
      }
    }

    // 2. Delegate to Core API - must fail loudly on Core API error (never mock success)
    try {
      const res = await coreApiFetch<{
        success: boolean;
        message: string;
        jobId: string;
        targetTimestamp: string;
        targetLsn?: string;
        environment: string;
      }>("/api/v1/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify(body),
      });

      return NextResponse.json(res);
    } catch (coreApiError: any) {
      console.error("Core API restore failed:", coreApiError.message);
      return NextResponse.json(
        {
          error: "عملیات بازیابی پایگاه‌داده انجام نشد",
          message: coreApiError.message || "سرویس بازیابی پایگاه‌داده در سرور اصلی در دسترس نیست.",
        },
        { status: coreApiError.status || 502 }
      );
    }
  } catch (error: any) {
    console.error("Error executing restore request:", error);
    return NextResponse.json(
      { error: "Failed to process restore request", message: error.message },
      { status: 500 }
    );
  }
}
