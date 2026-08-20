import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { AIDashboardClient } from "./AIDashboardClient";

export const dynamic = "force-dynamic";

export default async function AIDashboardPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();

  if (!session?.user || (role !== "ADMIN" && role !== "SUPER_WRITER" && role !== "WRITER")) {
    redirect("/login");
  }

  // Fetch telemetry and summary data in parallel
  const [
    totalRuns,
    succeededRuns,
    runningRuns,
    failedRuns,
    recentRuns,
    scheduledPostsCount,
    scheduledGeneratingCount,
    scheduledPendingCount,
    promptPresetsCount,
    mcpServersCount,
    activeMcpServersCount,
    brandMemoriesCount,
    modelConfigsCount,
    activeProvidersCount,
  ] = await Promise.all([
    db.generationRun.count().catch(() => 0),
    db.generationRun.count({ where: { status: "SUCCEEDED" } }).catch(() => 0),
    db.generationRun.count({ where: { status: "RUNNING" } }).catch(() => 0),
    db.generationRun.count({ where: { status: "FAILED" } }).catch(() => 0),
    db.generationRun.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        type: true,
        triggerSource: true,
        status: true,
        currentStepKey: true,
        progressPercent: true,
        topic: true,
        title: true,
        startedAt: true,
        completedAt: true,
        inputTokens: true,
        outputTokens: true,
        totalCost: true,
        createdAt: true,
      },
    }).catch(() => []),
    db.scheduledPost.count().catch(() => 0),
    db.scheduledPost.count({ where: { status: "GENERATING" } }).catch(() => 0),
    db.scheduledPost.count({ where: { status: "PENDING" } }).catch(() => 0),
    db.promptPreset.count().catch(() => 0),
    db.mcpServer.count().catch(() => 0),
    db.mcpServer.count({ where: { isEnabled: true } }).catch(() => 0),
    db.brandMemory.count().catch(() => 0),
    db.modelRoutingConfig.count().catch(() => 0),
    db.aIProvider.count({ where: { isActive: true } }).catch(() => 0),
  ]);

  const successRate = totalRuns > 0 ? Math.round((succeededRuns / totalRuns) * 100) : 100;

  // Calculate total tokens & cost from recent runs or defaults
  const totalTokens = recentRuns.reduce(
    (acc, run) => acc + (run.inputTokens || 0) + (run.outputTokens || 0),
    0
  );
  const totalEstimatedCost = recentRuns.reduce(
    (acc, run) => acc + (Number(run.totalCost) || 0),
    0
  );

  const initialData = {
    stats: {
      totalRuns,
      succeededRuns,
      runningRuns,
      failedRuns,
      successRate,
      totalTokens,
      totalEstimatedCost,
      scheduledPostsCount,
      scheduledGeneratingCount,
      scheduledPendingCount,
      promptPresetsCount,
      mcpServersCount,
      activeMcpServersCount,
      brandMemoriesCount,
      modelConfigsCount,
      activeProvidersCount,
    },
    recentRuns: recentRuns.map((r) => ({
      id: r.id,
      type: r.type,
      triggerSource: r.triggerSource,
      status: r.status,
      currentStepKey: r.currentStepKey,
      progressPercent: r.progressPercent,
      topic: r.topic || r.title || "تولید مقاله خودکار",
      title: r.title,
      startedAt: r.startedAt?.toISOString() || null,
      completedAt: r.completedAt?.toISOString() || null,
      inputTokens: r.inputTokens,
      outputTokens: r.outputTokens,
      totalCost: Number(r.totalCost) || 0,
      createdAt: r.createdAt.toISOString(),
    })),
    userRole: role,
  };

  return <AIDashboardClient initialData={initialData} />;
}
