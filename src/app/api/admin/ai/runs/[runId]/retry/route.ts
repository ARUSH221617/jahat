import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { publishScheduledPost } from "@/lib/planner";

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

    const run = await db.generationRun.findUnique({
      where: { id: runId },
    });

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    if (!run.scheduledPostId) {
      return NextResponse.json(
        { error: "Only runs associated with a scheduled post can be retried directly" },
        { status: 400 }
      );
    }

    // Reset status to running
    await db.generationRun.update({
      where: { id: runId },
      data: {
        status: "RUNNING",
        errorCode: null,
        errorMessage: null,
      },
    });

    // Reset failed steps to pending
    await db.generationStep.updateMany({
      where: { runId, status: "FAILED" },
      data: {
        status: "PENDING",
        errorCode: null,
        errorMessage: null,
      },
    });

    // Trigger pipeline asynchronously in background with existing runId
    const targetPostId = run.scheduledPostId || run.id;
    publishScheduledPost(targetPostId, { runId }).catch((err) => {
      console.error(`[Retry Run] Execution failed for run ${runId}:`, err);
    });

    return NextResponse.json({ success: true, message: "Workflow retry initiated", runId });
  } catch (error: any) {
    console.error("[API: retryRun] Error:", error);
    return NextResponse.json({ error: error.message || "Failed to retry run" }, { status: 500 });
  }
}
