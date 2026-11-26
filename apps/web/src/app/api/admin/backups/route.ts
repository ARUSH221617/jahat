import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import {
  BackupJob,
  BackupTelemetry,
  DRDrillResult,
  EMPTY_TELEMETRY,
} from "@/types/backups";
import {
  getActiveBackupJobs,
  addBackupJob,
  getActiveDrillResults,
} from "@/lib/backups-schema";

export async function GET() {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canAccess =
      (await hasPermission(role, "backups.view")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canAccess) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const [telemetry, backupsData] = await Promise.all([
        coreApiFetch<BackupTelemetry>("/api/v1/admin/backups/telemetry"),
        coreApiFetch<{
          success: boolean;
          backups: BackupJob[];
          drills: DRDrillResult[];
        }>("/api/v1/admin/backups"),
      ]);

      return NextResponse.json({
        success: true,
        telemetry: telemetry || EMPTY_TELEMETRY,
        backups:
          backupsData?.backups && backupsData.backups.length > 0
            ? backupsData.backups
            : getActiveBackupJobs(),
        drills:
          backupsData?.drills && backupsData.drills.length > 0
            ? backupsData.drills
            : getActiveDrillResults(),
      });
    } catch (coreApiError: any) {
      console.warn(
        "Core API unreachable, falling back to local resilient backup data:",
        coreApiError.message,
      );
      return NextResponse.json({
        success: true,
        telemetry: EMPTY_TELEMETRY,
        backups: getActiveBackupJobs(),
        drills: getActiveDrillResults(),
        isFallback: true,
      });
    }
  } catch (error: any) {
    console.error("Error fetching backups data:", error);
    return NextResponse.json(
      { error: "Failed to fetch backups data", message: error.message },
      { status: 500 },
    );
  }
}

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

    const body = await request.json().catch(() => ({}));

    try {
      const res = await coreApiFetch<{
        success: boolean;
        job: BackupJob;
        message?: string;
      }>("/api/v1/admin/backups", {
        method: "POST",
        body: JSON.stringify(body),
      });
      return NextResponse.json(res, { status: 201 });
    } catch (coreApiError: any) {
      console.error(
        "Core API backup creation failed:",
        coreApiError.message,
      );
      return NextResponse.json(
        {
          error: "سرویس پشتیبان‌گیری در دسترس نیست",
          message: coreApiError.message || "امکان ثبت پشتیبان واقعی در پایگاه‌داده وجود ندارد.",
        },
        { status: coreApiError.status || 502 }
      );
    }
  } catch (error: any) {
    console.error("Error triggering backup:", error);
    return NextResponse.json(
      { error: "Failed to create backup", message: error.message },
      { status: 500 },
    );
  }
}
