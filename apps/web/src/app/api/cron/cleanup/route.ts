import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Fail-closed authorization check
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const now = new Date();

    // 1. Delete expired OTP records
    const deletedOtps = await db.otp.deleteMany({
      where: {
        expiresAt: { lt: now },
      },
    }).catch(() => ({ count: 0 }));

    // 2. Cleanup expired device sessions older than 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const deletedSessions = await db.deviceSession.deleteMany({
      where: {
        expiresAt: { lt: sevenDaysAgo },
      },
    }).catch(() => ({ count: 0 }));

    return NextResponse.json({
      success: true,
      cleaned: {
        expiredOtps: deletedOtps.count,
        staleDeviceSessions: deletedSessions.count,
      },
      timestamp: now.toISOString(),
    });
  } catch (error: any) {
    console.error("Error in cleanup cron:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}
