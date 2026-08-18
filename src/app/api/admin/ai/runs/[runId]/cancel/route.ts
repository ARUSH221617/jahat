import { NextRequest, NextResponse } from "next/server";
import { cancelRun } from "@/lib/ai/blog/orchestrator/run-manager";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  try {
    const userRole = request.headers.get("x-user-role") || "";
    if (!userRole || !["ADMIN", "SUPER_WRITER"].includes(userRole)) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { runId } = await params;
    const body = await request.json().catch(() => ({}));
    const reason = body.reason || "توسط مدیر لغو شد";

    const run = await cancelRun(runId, reason);

    return NextResponse.json({ success: true, run });
  } catch (error: any) {
    console.error("[API: cancelRun] Error:", error);
    return NextResponse.json({ error: error.message || "Failed to cancel run" }, { status: 500 });
  }
}
