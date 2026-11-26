import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { DRDrillResult } from "@/types/backups";
import { addDrillResult } from "@/lib/backups-schema";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canDrill =
      (await hasPermission(role, "backups.drill")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canDrill) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const drillType = body.drillType || "SYNTHETIC_RESTORE";

    try {
      const result = await coreApiFetch<DRDrillResult>("/api/v1/admin/backups/dr-drill", {
        method: "POST",
        body: JSON.stringify(body),
      });

      return NextResponse.json(result);
    } catch (coreApiError: any) {
      console.error("Core API dr-drill failed:", coreApiError.message);
      return NextResponse.json(
        {
          error: "اجرای مانور بازیابی اضطراری ناموفق بود",
          message: coreApiError.message || "سرویس مانور DR در سرور اصلی در دسترس نیست.",
        },
        { status: coreApiError.status || 502 }
      );
    }
  } catch (error: any) {
    console.error("Error executing DR drill:", error);
    return NextResponse.json(
      { error: "Failed to run DR drill", message: error.message },
      { status: 500 }
    );
  }
}
