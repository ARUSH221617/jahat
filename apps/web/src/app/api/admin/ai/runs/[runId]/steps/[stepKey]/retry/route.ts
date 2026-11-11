import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resetStepForRerun } from "@/lib/ai/blog/orchestrator/run-manager";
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

    const run = await db.generationRun.findUnique({
      where: { id: runId },
    });

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const feedback = typeof body?.feedback === "string" ? body.feedback.trim() : "";

    // Reset step and all downstream steps
    await resetStepForRerun(runId, stepKey);

    if (feedback) {
      const currentRun = await db.generationRun.findUnique({ where: { id: runId } });
      const currentMeta = ((currentRun?.metadata as any) || {}) as Record<string, any>;
      currentMeta[`feedback_${stepKey}`] = feedback;
      await db.generationRun.update({
        where: { id: runId },
        data: { metadata: currentMeta },
      });
    }

    // Trigger the workflow rerun
    const targetPostId = run.scheduledPostId || run.id;
    publishScheduledPost(targetPostId, { runId, forceRerun: true }).catch((err) => {
      console.error(`[Rerun Step] Execution failed for run ${runId} step ${stepKey}:`, err);
    });

    return NextResponse.json({
      success: true,
      message: `اجرای مجدد گام ${stepKey} آغاز شد`,
      runId,
      stepKey,
    });
  } catch (error: any) {
    console.error("[API: retryStep] Error:", error);
    return NextResponse.json({ error: error.message || "Failed to retry step" }, { status: 500 });
  }
}
