/**
 * @jest-environment node
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => {
  const mockRunsList = Array.from({ length: 20 }, (_, i) => ({
    id: `run-${i}`,
    status: "RUNNING",
  }));

  return {
    db: {
      scheduledPost: {
        findMany: jest.fn().mockResolvedValue([
          { id: "post-1", status: "GENERATING" },
          { id: "post-2", status: "GENERATING" },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      generationRun: {
        findMany: jest.fn().mockResolvedValue(mockRunsList),
      },
    },
  };
});

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/ai/blog/orchestrator/run-manager", () => ({
  cancelRun: jest.fn().mockImplementation(async (runId: string) => {
    // Simulate async network/DB work per run cancellation (15ms delay per call)
    await new Promise((resolve) => setTimeout(resolve, 15));
    return { id: runId, status: "CANCELLED" };
  }),
}));

import { auth } from "@/lib/auth";
import { cancelRun } from "@/lib/ai/blog/orchestrator/run-manager";
import { stopAllGeneratingScheduledPostsAction } from "@/app/(admin)/admin/planner/actions";

describe("Planner Bulk Cancellation Performance", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (auth as unknown as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });
  });

  it("measures execution time for cancelling 20 active runs", async () => {
    const start = performance.now();
    const result = await stopAllGeneratingScheduledPostsAction();
    const duration = performance.now() - start;

    expect(result.success).toBe(true);
    expect(cancelRun).toHaveBeenCalledTimes(20);
    console.log(`[Bulk Cancellation Benchmark] Execution time: ${duration.toFixed(2)}ms`);
  });
});
