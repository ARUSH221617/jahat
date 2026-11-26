import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { db } from "@/lib/db";
import { getMilestonesDirect } from "@/lib/backups-schema";
import { MilestonesResponse } from "@/types/backups";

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
      const data = await coreApiFetch<MilestonesResponse>("/api/v1/admin/backups/milestones");
      if (data && Array.isArray(data.markers) && data.markers.length > 0) {
        return NextResponse.json(data);
      }
    } catch (coreApiError: any) {
      console.warn("Core API milestones fetch failed, falling back to direct database stats:", coreApiError.message);
    }

    const directMilestones = await getMilestonesDirect(db);
    return NextResponse.json(directMilestones);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to fetch milestones", message: error.message },
      { status: 500 }
    );
  }
}
