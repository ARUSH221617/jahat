import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { BackupTelemetry, EMPTY_TELEMETRY } from "@/types/backups";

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
      const telemetry = await coreApiFetch<BackupTelemetry>("/api/v1/admin/backups/telemetry");
      return NextResponse.json(telemetry);
    } catch (coreApiError: any) {
      console.warn("Core API telemetry unreachable, falling back to empty baseline:", coreApiError.message);
      return NextResponse.json({
        ...EMPTY_TELEMETRY,
        isFallback: true,
      });
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to fetch telemetry", message: error.message },
      { status: 500 }
    );
  }
}
