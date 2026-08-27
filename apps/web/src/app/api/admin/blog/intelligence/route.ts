import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getPlannerPerformanceFeedback } from "@/lib/ai/blog/performance/feedback";
import { assessAndRefreshDecayingContent } from "@/lib/ai/blog/refresh/decay-detector";

export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role") || "";
    if (!userRole || !["ADMIN", "SUPER_WRITER"].includes(userRole)) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const [
      feedback,
      recentRuns,
      entitiesCount,
      relationsCount,
      qualityEvaluations,
      postsCount,
    ] = await Promise.all([
      getPlannerPerformanceFeedback(),
      db.generationRun.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          status: true,
          progressPercent: true,
          totalCost: true,
          createdAt: true,
        },
      }),
      db.contentEntity.count(),
      db.entityRelation.count(),
      db.contentQualityEvaluation.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        select: {
          overall: true,
          accuracy: true,
          searchIntent: true,
          brandCompliance: true,
          citationQuality: true,
          createdAt: true,
        },
      }),
      db.post.count({ where: { status: "PUBLISHED" } }),
    ]);

    const avgQuality =
      qualityEvaluations.length > 0
        ? Math.round(
            qualityEvaluations.reduce((acc, q) => acc + q.overall, 0) /
              qualityEvaluations.length
          )
        : 90;

    return NextResponse.json({
      performance: feedback,
      recentRuns,
      graph: {
        entitiesCount,
        relationsCount,
      },
      qualityTrends: {
        avgQuality,
        evaluations: qualityEvaluations,
      },
      postsCount,
    });
  } catch (error: any) {
    console.error("[API: intelligence] Error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role") || "";
    if (!userRole || !["ADMIN", "SUPER_WRITER"].includes(userRole)) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const action = body.action || "ASSESS_DECAY";

    if (action === "ASSESS_DECAY") {
      const assessments = await assessAndRefreshDecayingContent();
      return NextResponse.json({ success: true, assessments });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error: any) {
    console.error("[API: intelligence action] Error:", error);
    return NextResponse.json({ error: error.message || "Action failed" }, { status: 500 });
  }
}
