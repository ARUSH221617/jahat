import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { AIDashboardClient } from "./AIDashboardClient";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function AIDashboardPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";

  const canAccess = await hasPermission(role, "ai.access");
  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  // Fetch telemetry and summary data in parallel
  const [
    totalRuns,
    succeededRuns,
    runningRuns,
    failedRuns,
    tokenAgg,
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
    typeof (db.generationRun as any)?.aggregate === "function"
      ? (db.generationRun as any).aggregate({
          _sum: {
            inputTokens: true,
            outputTokens: true,
            totalCost: true,
          },
        }).catch(() => null)
      : Promise.resolve(null),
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
    db.scheduledPost.count({ where: { status: "SCHEDULED" } }).catch(() => 0),
    db.promptPreset.count().catch(() => 0),
    db.mcpServer.count().catch(() => 0),
    db.mcpServer.count({ where: { isEnabled: true } }).catch(() => 0),
    db.brandMemory.count().catch(() => 0),
    db.modelRoutingConfig.count().catch(() => 0),
    db.aIProvider.count({ where: { isActive: true } }).catch(() => 0),
  ]);

  const totalTokens = (tokenAgg?._sum?.inputTokens ?? 0) + (tokenAgg?._sum?.outputTokens ?? 0);
  const totalEstimatedCost = Number(tokenAgg?._sum?.totalCost ?? 0);
  const successRate = totalRuns > 0 ? Math.round((succeededRuns / totalRuns) * 100) : 100;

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
    recentRuns: recentRuns.map((r: any) => ({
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
      inputTokens: r.inputTokens ?? 0,
      outputTokens: r.outputTokens ?? 0,
      totalCost: Number(r.totalCost) || 0,
      createdAt: r.createdAt.toISOString(),
    })),
    userRole: role,
  };

  return <AIDashboardClient initialData={initialData} />;
}
