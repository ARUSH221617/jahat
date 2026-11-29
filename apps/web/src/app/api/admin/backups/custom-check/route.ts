import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { db } from "@/lib/db";
import { runPreflightCheckDirect } from "@/lib/backups-schema";
import { CustomAdvancedCheckOptions, PreflightCheckResult } from "@/types/backups";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canCreate =
      (await hasPermission(role, "backups.create")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canCreate) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const options: CustomAdvancedCheckOptions = await request.json();

    try {
      const res = await coreApiFetch<{
        jobId: string;
        status: string;
        preflightReport: PreflightCheckResult;
        streamUrl: string;
      }>("/api/v1/admin/backups/custom-check", {
        method: "POST",
        body: JSON.stringify(options),
      });

      return NextResponse.json({
        success: true,
        preflight: res.preflightReport,
        jobId: res.jobId,
        streamUrl: res.streamUrl,
      });
    } catch (coreApiError: any) {
      if (typeof coreApiError?.status === "number") {
        return NextResponse.json(
          {
            success: false,
            error: coreApiError.message || "خطا در اجرای بررسی پیشرفته پشتیبان",
            message: coreApiError.message,
          },
          { status: coreApiError.status }
        );
      }

      const coreApiConfigured = Boolean(process.env.CORE_API_URL?.trim());
      const preflight = await runPreflightCheckDirect(db, options);

      if (!coreApiConfigured) {
        console.warn(
          "CORE_API_URL is not configured; cannot execute physical custom backup via Core API."
        );
        return NextResponse.json(
          {
            success: false,
            code: "CORE_API_NOT_CONFIGURED",
            error:
              "سرویس Core API برای اجرای پشتیبان‌گیری فیزیکی پیکربندی نشده است (CORE_API_URL تنظیم نشده است)",
            message:
              "اجرای پشتیبان‌گیری فیزیکی (pg_dump و آپلود S3) نیازمند اتصال به Core API است.",
            ...(preflight ? { preflight } : {}),
          },
          { status: 503 }
        );
      }

      console.error("Core API custom-check unreachable:", coreApiError.message);
      return NextResponse.json(
        {
          success: false,
          code: "CORE_API_UNREACHABLE",
          error: "ارتباط با سرور اصلی جهت ایجاد پشتیبان سفارشی برقرار نشد",
          message: coreApiError.message,
          ...(preflight ? { preflight } : {}),
        },
        { status: 502 }
      );
    }
  } catch (error: any) {
    console.error("Error running custom check and backup:", error);
    return NextResponse.json(
      { error: "Failed to run custom check", message: error.message },
      { status: 500 }
    );
  }
}
