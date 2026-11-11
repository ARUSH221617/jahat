import { NextRequest, NextResponse } from "next/server";
import { cancelStep } from "@/lib/ai/blog/orchestrator/run-manager";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string; stepKey: string }> }
) {
  try {
    const userRole = request.headers.get("x-user-role") || "";
    if (!userRole || !["ADMIN", "SUPER_WRITER"].includes(userRole)) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { runId, stepKey } = await params;
    const body = await request.json().catch(() => ({}));
    const reason = body.reason || "توسط مدیر متوقف شد";

    const step = await cancelStep(runId, stepKey, reason);

    return NextResponse.json({ success: true, step });
  } catch (error: any) {
    console.error("[API: cancelStep] Error:", error);
    return NextResponse.json({ error: error.message || "Failed to cancel step" }, { status: 500 });
  }
}
