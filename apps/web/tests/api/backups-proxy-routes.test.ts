/**
 * @jest-environment node
 */

import { NextRequest } from "next/server";
import { GET as getBackups, POST as postBackup } from "@/app/api/admin/backups/route";
import { GET as getTelemetry } from "@/app/api/admin/backups/telemetry/route";
import { POST as postCustomCheck } from "@/app/api/admin/backups/custom-check/route";
import { POST as postDrDrill } from "@/app/api/admin/backups/dr-drill/route";
import { POST as postRestore } from "@/app/api/admin/backups/restore/route";
import { GET as getTables } from "@/app/api/admin/backups/tables/route";
import { GET as getMilestones } from "@/app/api/admin/backups/milestones/route";
import { GET as getStream } from "@/app/api/admin/backups/stream/[jobId]/route";
import { GET as getDownload } from "@/app/api/admin/backups/download/route";
import { POST as postStop } from "@/app/api/admin/backups/stop/route";
import { coreApiFetch } from "@/lib/api";
import { auth } from "@/lib/auth";

jest.mock("next/headers", () => ({
  cookies: jest.fn().mockResolvedValue({
    get: jest.fn().mockReturnValue({ value: "test-token" }),
  }),
}));

jest.mock("@/lib/auth", () => ({
  auth: jest.fn().mockResolvedValue({
    user: { id: "admin-1", role: "ADMIN" },
  }),
}));

jest.mock("@/lib/permissions", () => ({
  hasPermission: jest.fn().mockResolvedValue(true),
}));

jest.mock("@/lib/api", () => ({
  coreApiFetch: jest.fn(),
}));

describe("Backups Core API Proxy Routes (/api/admin/backups/*)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (coreApiFetch as jest.Mock).mockReset();
  });

  describe("GET /api/admin/backups", () => {
    it("proxies telemetry and backup jobs from Core API", async () => {
      (coreApiFetch as jest.Mock).mockImplementation((endpoint: string) => {
        if (endpoint.includes("/telemetry")) {
          return Promise.resolve({
            currentRpoSeconds: 15,
            rpoStatus: "HEALTHY",
            lastWalArchivedAt: new Date().toISOString(),
            projectedRtoSeconds: 140,
            lastSuccessfulDrillAt: new Date().toISOString(),
            compliance32110: { localNvme: true, standbyReplica: true, offsiteS3: true, immutableWorm: true },
            storageBreakdown: { relationalDbBytes: 500000000, totalBackupBytes: 300000000000 },
          });
        }
        if (endpoint === "/api/v1/admin/backups") {
          return Promise.resolve({
            success: true,
            backups: [
              {
                id: "bk-live-1",
                type: "FULL",
                status: "COMPLETED",
                startedAt: new Date().toISOString(),
                sizeBytes: 1000000000,
                compressedBytes: 300000000,
                compressionRatio: 3.33,
                tablesIncluded: ["*"],
                walStartLsn: "0/18A3BC40",
                walStopLsn: "0/19001D20",
                s3Key: "backups/prod/full/bk-live-1.tar.zst",
                checksum: "sha256:test1234",
              },
            ],
            drills: [],
          });
        }
        return Promise.reject(new Error("Unknown endpoint"));
      });

      const res = await getBackups();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.telemetry.currentRpoSeconds).toBe(15);
      expect(data.backups.length).toBeGreaterThan(0);
      expect(data.backups[0].id).toBe("bk-live-1");
    });

    it("falls back gracefully when Core API is unreachable", async () => {
      (coreApiFetch as jest.Mock).mockRejectedValue(new Error("Connection refused"));

      const res = await getBackups();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.isFallback).toBe(true);
      expect(data.telemetry).toBeDefined();
      expect(data.backups).toBeDefined();
    });
  });

  describe("POST /api/admin/backups", () => {
    it("delegates standard backup creation to Core API", async () => {
      const mockJob = {
        id: "bk-full-created",
        type: "FULL",
        status: "COMPLETED",
        startedAt: new Date().toISOString(),
        sizeBytes: 1200000000,
        compressedBytes: 350000000,
        compressionRatio: 3.43,
        tablesIncluded: ["*"],
        walStartLsn: "0/19001D20",
        walStopLsn: "0/19225F80",
        s3Key: "backups/prod/full/test.tar.zst",
        checksum: "sha256:hash987",
      };

      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        success: true,
        job: mockJob,
      });

      const req = new NextRequest("http://localhost:3000/api/admin/backups", {
        method: "POST",
        body: JSON.stringify({ type: "FULL", note: "Test run" }),
      });

      const res = await postBackup(req);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.job.id).toBe("bk-full-created");
    });
  });

  describe("GET /api/admin/backups/telemetry", () => {
    it("proxies telemetry from Core API", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        currentRpoSeconds: 8,
        rpoStatus: "HEALTHY",
        lastWalArchivedAt: new Date().toISOString(),
        projectedRtoSeconds: 125,
      });

      const res = await getTelemetry();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.currentRpoSeconds).toBe(8);
      expect(data.rpoStatus).toBe("HEALTHY");
    });
  });

  describe("POST /api/admin/backups/custom-check", () => {
    it("proxies custom selective check to Core API", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        jobId: "job-custom-123",
        status: "RUNNING",
        preflightReport: {
          diskFreeBytes: 100000000000,
          diskRequiredBytes: 500000000,
          diskSpaceCheck: "PASS",
          walBacklogSegments: 0,
          walQueueCheck: "PASS",
          s3Connectivity: true,
          s3WriteCheck: "PASS",
          overallStatus: "READY",
        },
        streamUrl: "/api/v1/admin/backups/stream/job-custom-123",
      });

      const req = new NextRequest("http://localhost:3000/api/admin/backups/custom-check", {
        method: "POST",
        body: JSON.stringify({
          scope: "SELECTIVE",
          includedTables: ["User", "Course"],
          compressionLevel: 6,
        }),
      });

      const res = await postCustomCheck(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.jobId).toBe("job-custom-123");
      expect(data.preflight.overallStatus).toBe("READY");
    });
  });

  describe("POST /api/admin/backups/dr-drill", () => {
    it("proxies DR drill simulation to Core API", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        drillId: "drill-live-99",
        executedAt: new Date().toISOString(),
        drillType: "SYNTHETIC_RESTORE",
        status: "PASSED",
        rtoDurationSeconds: 38,
        assertionsPassed: 4,
        totalAssertions: 4,
        verifiedCounts: { users: 42800, courses: 185, exams: 320, pgvectorSimilarityTest: true },
        logs: ["[00:00:01] Container launched", "[00:00:38] Drill PASSED"],
      });

      const req = new NextRequest("http://localhost:3000/api/admin/backups/dr-drill", {
        method: "POST",
        body: JSON.stringify({ drillType: "SYNTHETIC_RESTORE" }),
      });

      const res = await postDrDrill(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.drillId).toBe("drill-live-99");
      expect(data.status).toBe("PASSED");
    });
  });

  describe("POST /api/admin/backups/restore", () => {
    it("validates Two-Man rule and OTP before executing restore", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        success: true,
        message: "بازیابی پایگاه داده به محیط ایزوله استیجینگ آغاز شد",
        jobId: "restore-7788",
        targetTimestamp: "2026-11-20T12:00:00Z",
        environment: "STAGING_SANDBOX",
      });

      const validReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "STAGING_SANDBOX",
          confirmationPhrase: "CONFIRM-RESTORE-TO-STAGING",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "123456",
        }),
      });

      const res = await postRestore(validReq);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.jobId).toBe("restore-7788");
    });

    it("rejects unauthorized access with 401 when user is not authenticated", async () => {
      (auth as jest.Mock).mockResolvedValueOnce(null);

      const req = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "STAGING_SANDBOX",
        }),
      });

      const res = await postRestore(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toContain("Unauthorized");
    });

    it("rejects invalid confirmation phrase with 400 in fallback verification", async () => {
      const invalidReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "STAGING_SANDBOX",
          confirmationPhrase: "WRONG-PHRASE",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "123456",
        }),
      });

      const res = await postRestore(invalidReq);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("عبارت تاییدیه امنیتی نادرست است");
    });

    it("fails loudly with 502 when Core API fails during restore", async () => {
      (coreApiFetch as jest.Mock).mockRejectedValueOnce(new Error("Core API connection refused"));

      const validReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "STAGING_SANDBOX",
          confirmationPhrase: "CONFIRM-RESTORE-TO-STAGING",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "123456",
        }),
      });

      const res = await postRestore(validReq);
      expect(res.status).toBe(502);
      const data = await res.json();
      expect(data.error).toContain("عملیات بازیابی پایگاه‌داده انجام نشد");
    });
  });

  describe("POST /api/admin/backups/stop", () => {
    it("proxies stop command to Core API", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        success: true,
        message: "Job stopped",
      });

      const req = new NextRequest("http://localhost:3000/api/admin/backups/stop", {
        method: "POST",
        body: JSON.stringify({ jobId: "job-123" }),
      });

      const res = await postStop(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
    });
  });

  describe("GET /api/admin/backups/download", () => {
    it("rejects download without backup id with 400", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/backups/download");
      const res = await getDownload(req);
      expect(res.status).toBe(400);
    });

    it("serves backup archive with attachment headers", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/backups/download?id=bk-test-1");
      const res = await getDownload(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("application/gzip");
      expect(res.headers.get("Content-Disposition")).toContain("attachment");
    });
  });

  describe("GET /api/admin/backups/tables", () => {
    it("returns categorized database tables from Core API", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        categories: [
          {
            category: "IDENTITY",
            labelFa: "هویت و دسترسی کاربران",
            tables: [
              { name: "User", estimatedRows: 15000, sizeBytes: 25000000, isPiiSensitive: true },
            ],
          },
        ],
      });

      const res = await getTables();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.categories).toBeDefined();
      expect(data.categories.length).toBeGreaterThan(0);
      expect(data.categories[0].category).toBe("IDENTITY");
    });

    it("falls back to schema metadata and never returns empty categories when Core API fails", async () => {
      (coreApiFetch as jest.Mock).mockRejectedValueOnce(new Error("Core API 401 Unauthorized"));

      const res = await getTables();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.categories).toBeDefined();
      expect(data.categories.length).toBe(7); // All 7 domain categories
      expect(data.categories.some((c: any) => c.category === "CURRICULUM")).toBe(true);
      expect(data.categories.some((c: any) => c.category === "EXAMS")).toBe(true);
    });
  });

  describe("GET /api/admin/backups/milestones", () => {
    it("returns academic milestones from Core API", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        markers: [
          { id: "mk-1", titleFa: "آزمون آزمایشی", type: "EXAM", offsetHours: 2, lsn: "0/19001D20" },
        ],
        currentLsn: "0/195F9E00",
      });

      const res = await getMilestones();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.markers.length).toBe(1);
      expect(data.currentLsn).toBe("0/195F9E00");
    });

    it("falls back to local milestones when Core API fails", async () => {
      (coreApiFetch as jest.Mock).mockRejectedValueOnce(new Error("Core API connection refused"));

      const res = await getMilestones();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.markers.length).toBeGreaterThan(0);
      expect(data.currentLsn).toBeDefined();
    });
  });

  describe("GET /api/admin/backups/stream/[jobId]", () => {
    it("rejects unauthorized access with 401 when unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValueOnce(null);

      const req = new NextRequest("http://localhost:3000/api/admin/backups/stream/job-123");
      const res = await getStream(req, { params: Promise.resolve({ jobId: "job-123" }) });
      expect(res.status).toBe(401);
    });

    it("proxies SSE stream when upstream returns 200", async () => {
      const mockStream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("data: {\"progress\":100}\n\n"));
          controller.close();
        },
      });

      const originalFetch = global.fetch;
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        body: mockStream,
      } as any);

      try {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/stream/job-123");
        const res = await getStream(req, { params: Promise.resolve({ jobId: "job-123" }) });
        expect(res.status).toBe(200);
        expect(res.headers.get("Content-Type")).toBe("text/event-stream");
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});
