import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { stopBackupJob } from "@/lib/backups-schema";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canManage =
      (await hasPermission(role, "backups.create")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canManage) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { jobId } = body;

    if (!jobId) {
      return NextResponse.json(
        { error: "شناسه عملیات پشتیبان‌گیری ارسال نشده است." },
        { status: 400 }
      );
    }

    // Try Core API if available
    try {
      await coreApiFetch(`/api/v1/admin/backups/${jobId}/stop`, {
        method: "POST",
      });
    } catch {
      // Graceful local schema fallback
      stopBackupJob(jobId);
    }

    return NextResponse.json({
      success: true,
      message: `عملیات پشتیبان‌گیری ${jobId} با موفقیت متوقف شد.`,
    });
  } catch (error: any) {
    console.error("Error stopping backup job:", error);
    return NextResponse.json(
      { error: "Failed to stop backup", message: error.message },
      { status: 500 }
    );
  }
}
