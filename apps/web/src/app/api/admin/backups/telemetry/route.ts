import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { INITIAL_TELEMETRY } from "@/app/(admin)/admin/settings/backups/mockData";
import { BackupTelemetry } from "@/types/backups";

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
      console.warn("Core API telemetry unreachable, falling back to simulated:", coreApiError.message);
      const liveRpo = Math.max(12, Math.floor(25 + Math.sin(Date.now() / 10000) * 10));
      return NextResponse.json({
        ...INITIAL_TELEMETRY,
        currentRpoSeconds: liveRpo,
        lastWalArchivedAt: new Date(Date.now() - liveRpo * 1000).toISOString(),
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
