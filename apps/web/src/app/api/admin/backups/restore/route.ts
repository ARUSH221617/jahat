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

    // 1. Strict validation of confirmation credentials (aligned with BackupsService.executeRestore)
    const isProd = body.targetEnvironment === "PRODUCTION_ROLLBACK";
    const policy = body.policy || "STRICT_MULTI_STEP";
    const rawPhrase = typeof body.confirmationPhrase === "string" ? body.confirmationPhrase : "";
    const dualCode =
      typeof body.dualAdminApprovalCode === "string" ? body.dualAdminApprovalCode.trim() : "";
    const otpToken = typeof body.otpToken === "string" ? body.otpToken.trim() : "";

    if (isProd) {
      if (rawPhrase !== "CONFIRM-RESTORE-POINT-IN-TIME") {
        return NextResponse.json(
          { error: "عبارت تاییدیه امنیتی نادرست است" },
          { status: 400 }
        );
      }
    } else if (policy === "MINIMAL") {
      const normalizedPhrase = rawPhrase.trim().toUpperCase();
      const valid =
        rawPhrase === "CONFIRM-RESTORE-TO-STAGING" ||
        normalizedPhrase === "CONFIRM" ||
        normalizedPhrase === "STAGING_SANDBOX" ||
        normalizedPhrase === "CONFIRM-RESTORE";

      if (!valid) {
        return NextResponse.json(
          { error: "لطفاً عبارت CONFIRM یا نام محیط را جهت تایید وارد کنید" },
          { status: 400 }
        );
      }
    } else if (rawPhrase !== "CONFIRM-RESTORE-TO-STAGING") {
      return NextResponse.json(
        { error: "عبارت تاییدیه امنیتی نادرست است" },
        { status: 400 }
      );
    }

    if (dualCode.length < 4) {
      return NextResponse.json(
        { error: "کد تایید ادمین دوم معتبر نیست" },
        { status: 400 }
      );
    }

    if (session.user.id && dualCode === String(session.user.id).trim()) {
      return NextResponse.json(
        { error: "کد تایید ادمین دوم نمی‌تواند برابر با شناسه کاربر جاری باشد (Two-Man Rule)" },
        { status: 400 }
      );
    }

    if (isProd) {
      const forbiddenDummyCodes = ["SUPER-ADMIN-DIRECT-KEY", "MINIMAL-DEV-APPROVAL", "TEST-KEY"];
      if (forbiddenDummyCodes.includes(dualCode.toUpperCase())) {
        return NextResponse.json(
          { error: "استفاده از کلیدهای موقت برای بازنشانی محیط عملیاتی مجاز نیست" },
          { status: 400 }
        );
      }
    }

    if (!/^\d{6}$/.test(otpToken)) {
      return NextResponse.json(
        { error: "کد احراز هویت دو مرحله‌ای (OTP) نامعتبر است" },
        { status: 400 }
      );
    }

    if (isProd && otpToken === "999888") {
      return NextResponse.json(
        { error: "کد OTP تست برای بازنشانی محیط عملیاتی غیرمجاز است" },
        { status: 400 }
      );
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
