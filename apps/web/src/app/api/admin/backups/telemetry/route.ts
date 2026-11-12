import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { INITIAL_TELEMETRY } from "@/app/(admin)/admin/settings/backups/mockData";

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

    // Dynamic variation to simulate live RPO meter jitter
    const liveRpo = Math.max(12, Math.floor(25 + Math.sin(Date.now() / 10000) * 10));

    return NextResponse.json({
      ...INITIAL_TELEMETRY,
      currentRpoSeconds: liveRpo,
      lastWalArchivedAt: new Date(Date.now() - liveRpo * 1000).toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to fetch telemetry", message: error.message },
      { status: 500 }
    );
  }
}
