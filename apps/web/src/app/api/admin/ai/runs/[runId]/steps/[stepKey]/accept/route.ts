import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { acceptStep } from "@/lib/ai/blog/orchestrator/run-manager";
import { publishScheduledPost } from "@/lib/planner";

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
    const modifiedOutput = body?.modifiedOutput;
    const autoApproveRemaining = Boolean(body?.autoApproveRemaining);

    const run = await db.generationRun.findUnique({
      where: { id: runId },
    });

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    // Accept step and mark as SUCCEEDED
    const step = await acceptStep(runId, stepKey, modifiedOutput, autoApproveRemaining);

    // Trigger next step execution
    const targetPostId = run.scheduledPostId || run.id;
    publishScheduledPost(targetPostId, { runId }).catch((err) => {
      console.error(`[Accept Step] Execution of next steps failed for run ${runId}:`, err);
    });

    return NextResponse.json({
      success: true,
      message: `گام ${stepKey} با موفقیت تایید شد و ادامه جریان آغاز گردید.`,
      step,
    });
  } catch (error: any) {
    console.error("[API: acceptStep] Error:", error);
    return NextResponse.json({ error: error.message || "Failed to accept step" }, { status: 500 });
  }
}
