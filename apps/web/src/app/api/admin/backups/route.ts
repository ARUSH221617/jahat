import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  INITIAL_TELEMETRY,
  INITIAL_BACKUP_JOBS,
  INITIAL_DRILL_RESULTS,
  addBackupJob,
} from "@/app/(admin)/admin/settings/backups/mockData";
import { BackupJob } from "@/types/backups";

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

    return NextResponse.json({
      success: true,
      telemetry: INITIAL_TELEMETRY,
      backups: INITIAL_BACKUP_JOBS,
      drills: INITIAL_DRILL_RESULTS,
    });
  } catch (error: any) {
    console.error("Error fetching backups data:", error);
    return NextResponse.json(
      { error: "Failed to fetch backups data", message: error.message },
      { status: 500 }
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
    const type = body.type || "FULL";

    const newJob: BackupJob = {
      id: `bk-${type.toLowerCase()}-${Date.now().toString().slice(-8)}`,
      type,
      status: "COMPLETED",
      startedAt: new Date().toISOString(),
      completedAt: new Date(Date.now() + 8000).toISOString(),
      sizeBytes: 1250 * 1024 * 1024,
      compressedBytes: 350 * 1024 * 1024,
      compressionRatio: 3.57,
      tablesIncluded: body.tablesIncluded || ["*"],
      walStartLsn: "0/195F9E00",
      walStopLsn: "0/19602A40",
      s3Key: `backups/prod/${type.toLowerCase()}/${Date.now()}.tar.zst`,
      checksum: `sha256:${Math.random().toString(36).substring(2, 15)}`,
    };

    addBackupJob(newJob);

    return NextResponse.json({ success: true, job: newJob }, { status: 201 });
  } catch (error: any) {
    console.error("Error triggering backup:", error);
    return NextResponse.json(
      { error: "Failed to create backup", message: error.message },
      { status: 500 }
    );
  }
}
