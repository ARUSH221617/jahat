import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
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
      console.error("Core API custom-check unreachable:", coreApiError.message);
      return NextResponse.json(
        {
          error: "ارتباط با سرور اصلی جهت ایجاد پشتیبان سفارشی برقرار نشد",
          message: coreApiError.message,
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
