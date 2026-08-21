import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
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
      include: {
        steps: {
          orderBy: { order: "asc" },
        },
        events: {
          orderBy: { createdAt: "asc" },
        },
        sources: {
          orderBy: { authorityScore: "desc" },
        },
        claimVerifications: {
          orderBy: { createdAt: "asc" },
        },
        qualityEvaluations: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    // Attach input payload from STEP_STARTED event to each step
    const enrichedSteps = run.steps.map((step) => {
      const startEvent = run.events.find(
        (e) => e.stepKey === step.key && e.type === "STEP_STARTED"
      );
      const stepEvents = run.events.filter((e) => e.stepKey === step.key);
      const input = (startEvent?.metadata as any)?.input ?? null;
      return {
        ...step,
        input,
        events: stepEvents,
      };
    });

    return NextResponse.json({
      run,
      steps: enrichedSteps,
      events: run.events,
      sources: run.sources,
      claimVerifications: run.claimVerifications,
      qualityEvaluation: run.qualityEvaluations[0] || null,
    });
  } catch (error: any) {
    console.error("[API: runDetail] Error fetching run:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
