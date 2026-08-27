/**
 * @jest-environment node
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    generationRun: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    scheduledPost: {
      count: jest.fn(),
    },
    promptPreset: {
      count: jest.fn(),
    },
    mcpServer: {
      count: jest.fn(),
    },
    brandMemory: {
      count: jest.fn(),
    },
    modelRoutingConfig: {
      count: jest.fn(),
    },
    aIProvider: {
      count: jest.fn(),
    },
  },
}));

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import AIDashboardPage from "@/app/(admin)/admin/ai/page";

describe("AI Dashboard Hub (/admin/ai)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("calculates telemetry and aggregates all AI sub-systems correctly", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });

    (db.generationRun.count as jest.Mock).mockImplementation((args?: any) => {
      if (!args) return Promise.resolve(10);
      if (args?.where?.status === "SUCCEEDED") return Promise.resolve(8);
      if (args?.where?.status === "RUNNING") return Promise.resolve(1);
      if (args?.where?.status === "FAILED") return Promise.resolve(1);
      return Promise.resolve(0);
    });

    (db.generationRun.findMany as jest.Mock).mockResolvedValue([
      {
        id: "run-1",
        type: "SCHEDULED",
        triggerSource: "cron",
        status: "SUCCEEDED",
        currentStepKey: "post_action",
        progressPercent: 100,
        topic: "آموزش هوش مصنوعی در نکست جی‌اس",
        title: "راهنمای جامع هوش مصنوعی",
        startedAt: new Date("2026-08-20T10:00:00Z"),
        completedAt: new Date("2026-08-20T10:05:00Z"),
        inputTokens: 2500,
        outputTokens: 1200,
        totalCost: 0.045,
        createdAt: new Date("2026-08-20T10:00:00Z"),
      },
    ]);

    (db.scheduledPost.count as jest.Mock).mockImplementation((args?: any) => {
      if (!args) return Promise.resolve(12);
      if (args?.where?.status === "GENERATING") return Promise.resolve(1);
      if (args?.where?.status === "PENDING") return Promise.resolve(8);
      return Promise.resolve(0);
    });

    (db.promptPreset.count as jest.Mock).mockResolvedValue(15);
    (db.mcpServer.count as jest.Mock).mockImplementation((args?: any) => {
      if (!args) return Promise.resolve(3);
      if (args?.where?.isEnabled === true) return Promise.resolve(2);
      return Promise.resolve(0);
    });
    (db.brandMemory.count as jest.Mock).mockResolvedValue(24);
    (db.modelRoutingConfig.count as jest.Mock).mockResolvedValue(18);
    (db.aIProvider.count as jest.Mock).mockResolvedValue(4);

    const result = await AIDashboardPage();
    expect(result).toBeDefined();
    expect(result.props.initialData.stats.totalRuns).toBe(10);
    expect(result.props.initialData.stats.succeededRuns).toBe(8);
    expect(result.props.initialData.stats.successRate).toBe(80);
    expect(result.props.initialData.stats.scheduledPostsCount).toBe(12);
    expect(result.props.initialData.stats.promptPresetsCount).toBe(15);
    expect(result.props.initialData.stats.activeMcpServersCount).toBe(2);
    expect(result.props.initialData.stats.brandMemoriesCount).toBe(24);
    expect(result.props.initialData.stats.modelConfigsCount).toBe(18);
    expect(result.props.initialData.recentRuns.length).toBe(1);
    expect(result.props.initialData.recentRuns[0].topic).toBe("آموزش هوش مصنوعی در نکست جی‌اس");
  });
});
