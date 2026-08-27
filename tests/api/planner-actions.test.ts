/**
 * @jest-environment node
 */

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    scheduledPost: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    generationRun: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    generationStep: {
      updateMany: jest.fn(),
    },
  },
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/ai/blog/orchestrator/run-manager", () => ({
  cancelRun: jest.fn(),
}));

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { cancelRun } from "@/lib/ai/blog/orchestrator/run-manager";

import {
  stopScheduledPostAction,
  stopAllGeneratingScheduledPostsAction,
  deleteScheduledPostAction,
  batchDeleteScheduledPostsAction,
} from "@/app/(admin)/admin/planner/actions";

describe("Planner Stop and Delete Actions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (auth as unknown as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });
  });

  describe("stopScheduledPostAction", () => {
    it("rejects unauthorized users", async () => {
      (auth as unknown as jest.Mock).mockResolvedValue(null);
      const result = await stopScheduledPostAction("post-1");
      expect(result.success).toBe(false);
      expect(result.message).toContain("Unauthorized");
    });

    it("stops a generating post and cancels active generation runs", async () => {
      (db.scheduledPost.findUnique as jest.Mock).mockResolvedValue({
        id: "post-1",
        status: "GENERATING",
      });
      (db.generationRun.findMany as jest.Mock).mockResolvedValue([
        { id: "run-101", status: "RUNNING" },
      ]);
      (cancelRun as unknown as jest.Mock).mockResolvedValue({
        id: "run-101",
        status: "CANCELLED",
      });
      (db.scheduledPost.update as jest.Mock).mockResolvedValue({
        id: "post-1",
        status: "PENDING",
      });

      const result = await stopScheduledPostAction("post-1");
      expect(result.success).toBe(true);
      expect(cancelRun).toHaveBeenCalledWith(
        "run-101",
        "فرایند تولید توسط مدیر متوقف شد."
      );
      expect(db.scheduledPost.update).toHaveBeenCalledWith({
        where: { id: "post-1" },
        data: { status: "PENDING" },
      });
    });

    it("returns error if post not found", async () => {
      (db.scheduledPost.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await stopScheduledPostAction("invalid-id");
      expect(result.success).toBe(false);
      expect(result.message).toContain("پیدا نشد");
    });
  });

  describe("stopAllGeneratingScheduledPostsAction", () => {
    it("stops all generating posts in bulk", async () => {
      (db.scheduledPost.findMany as jest.Mock).mockResolvedValue([
        { id: "post-1", status: "GENERATING" },
        { id: "post-2", status: "GENERATING" },
      ]);
      (db.generationRun.findMany as jest.Mock).mockResolvedValue([
        { id: "run-1", status: "RUNNING" },
        { id: "run-2", status: "QUEUED" },
      ]);
      (cancelRun as unknown as jest.Mock).mockResolvedValue({ status: "CANCELLED" });
      (db.scheduledPost.updateMany as jest.Mock).mockResolvedValue({ count: 2 });

      const result = await stopAllGeneratingScheduledPostsAction();
      expect(result.success).toBe(true);
      expect(cancelRun).toHaveBeenCalledTimes(2);
      expect(db.scheduledPost.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ["post-1", "post-2"] } },
        data: { status: "PENDING" },
      });
    });

    it("cancels multiple active runs in parallel", async () => {
      const runCount = 10;
      const mockRuns = Array.from({ length: runCount }, (_, i) => ({
        id: `run-${i}`,
        status: "RUNNING",
      }));

      (db.scheduledPost.findMany as jest.Mock).mockResolvedValue([
        { id: "post-1", status: "GENERATING" },
      ]);
      (db.generationRun.findMany as jest.Mock).mockResolvedValue(mockRuns);
      (db.scheduledPost.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

      (cancelRun as unknown as jest.Mock).mockImplementation(() =>
        new Promise((resolve) => setTimeout(() => resolve({ status: "CANCELLED" }), 50))
      );

      const start = Date.now();
      const result = await stopAllGeneratingScheduledPostsAction();
      const duration = Date.now() - start;

      expect(result.success).toBe(true);
      expect(cancelRun).toHaveBeenCalledTimes(runCount);
      console.log(`Duration for ${runCount} run cancellations: ${duration}ms`);
    });
    it("returns message if no generating posts exist", async () => {
      (db.scheduledPost.findMany as jest.Mock).mockResolvedValue([]);
      const result = await stopAllGeneratingScheduledPostsAction();
      expect(result.success).toBe(false);
      expect(result.message).toContain("هیچ فرایند در حال پردازشی");
    });
  });

  describe("deleteScheduledPostAction and batchDeleteScheduledPostsAction (Archive Support)", () => {
    it("successfully deletes an archived/published post", async () => {
      (db.scheduledPost.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
      const result = await deleteScheduledPostAction("archived-post-1");
      expect(result.success).toBe(true);
      expect(db.scheduledPost.deleteMany).toHaveBeenCalledWith({
        where: {
          id: "archived-post-1",
          status: { not: "GENERATING" },
        },
      });
    });

    it("successfully batch deletes multiple archived posts", async () => {
      (db.scheduledPost.deleteMany as jest.Mock).mockResolvedValue({ count: 3 });
      const result = await batchDeleteScheduledPostsAction([
        "archived-1",
        "archived-2",
        "archived-3",
      ]);
      expect(result.success).toBe(true);
      expect(db.scheduledPost.deleteMany).toHaveBeenCalledWith({
        where: {
          id: { in: ["archived-1", "archived-2", "archived-3"] },
          status: { not: "GENERATING" },
        },
      });
    });
  });
});
