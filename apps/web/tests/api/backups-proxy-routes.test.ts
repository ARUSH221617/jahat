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
import { getCoreApiUrl } from "@/lib/api/config";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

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
  ...jest.requireActual("@/lib/api/config"),
  coreApiFetch: jest.fn(),
}));

jest.mock("@/lib/backups-schema", () => ({
  ...jest.requireActual("@/lib/backups-schema"),
  getBackupsAndTelemetryDirect: jest
    .fn()
    .mockRejectedValue(new Error("Direct DB unavailable")),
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

    it("fails loudly with 502 when Core API is unreachable", async () => {
      (coreApiFetch as jest.Mock).mockRejectedValue(new Error("Connection refused"));

      const res = await getBackups();
      expect(res.status).toBe(502);
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error).toBeDefined();
      expect(data.telemetry).toBeDefined();
      expect(data.backups).toEqual([]);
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

    it("returns 503 with diagnostic code when CORE_API_URL is unset and Core API fails", async () => {
      const originalCoreApiUrl = process.env.CORE_API_URL;
      delete process.env.CORE_API_URL;
      (coreApiFetch as jest.Mock).mockRejectedValueOnce(new TypeError("fetch failed"));

      try {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/custom-check", {
          method: "POST",
          body: JSON.stringify({
            scope: "SELECTIVE",
            includedTables: ["User"],
            compressionLevel: 6,
          }),
        });

        const res = await postCustomCheck(req);
        expect(res.status).toBe(503);
        const data = await res.json();
        expect(data.success).toBe(false);
        expect(data.code).toBe("CORE_API_NOT_CONFIGURED");
      } finally {
        if (originalCoreApiUrl === undefined) {
          delete process.env.CORE_API_URL;
        } else {
          process.env.CORE_API_URL = originalCoreApiUrl;
        }
      }
    });

    it("returns 502 with CORE_API_UNREACHABLE when CORE_API_URL is set but unreachable", async () => {
      const originalCoreApiUrl = process.env.CORE_API_URL;
      process.env.CORE_API_URL = "https://api.example.com";
      (coreApiFetch as jest.Mock).mockRejectedValueOnce(new TypeError("fetch failed"));

      try {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/custom-check", {
          method: "POST",
          body: JSON.stringify({
            scope: "SELECTIVE",
            includedTables: ["User"],
            compressionLevel: 6,
          }),
        });

        const res = await postCustomCheck(req);
        expect(res.status).toBe(502);
        const data = await res.json();
        expect(data.success).toBe(false);
        expect(data.code).toBe("CORE_API_UNREACHABLE");
      } finally {
        if (originalCoreApiUrl === undefined) {
          delete process.env.CORE_API_URL;
        } else {
          process.env.CORE_API_URL = originalCoreApiUrl;
        }
      }
    });

    it("propagates upstream HTTP status when Core API returns an error status", async () => {
      const err = Object.assign(new Error("Invalid backup options"), { status: 400 });
      (coreApiFetch as jest.Mock).mockRejectedValueOnce(err);

      const req = new NextRequest("http://localhost:3000/api/admin/backups/custom-check", {
        method: "POST",
        body: JSON.stringify({
          scope: "SELECTIVE",
          includedTables: [],
          compressionLevel: 6,
        }),
      });

      const res = await postCustomCheck(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.success).toBe(false);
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

    it("enforces Two-Man Rule by rejecting dualAdminApprovalCode matching session.user.id with 400", async () => {
      const selfApproveReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "PRODUCTION_ROLLBACK",
          confirmationPhrase: "CONFIRM-RESTORE-POINT-IN-TIME",
          dualAdminApprovalCode: "admin-1",
          otpToken: "654321",
        }),
      });

      const res = await postRestore(selfApproveReq);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("Two-Man Rule");
      expect(coreApiFetch).not.toHaveBeenCalled();
    });

    it("rejects production blocklist dummy approval code with 400", async () => {
      const dummyCodeReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "PRODUCTION_ROLLBACK",
          confirmationPhrase: "CONFIRM-RESTORE-POINT-IN-TIME",
          dualAdminApprovalCode: "SUPER-ADMIN-DIRECT-KEY",
          otpToken: "654321",
        }),
      });

      const res = await postRestore(dummyCodeReq);
      expect(res.status).toBe(400);
      expect(coreApiFetch).not.toHaveBeenCalled();
    });

    it("rejects production blocklist dummy OTP 999888 with 400", async () => {
      const dummyOtpReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "PRODUCTION_ROLLBACK",
          confirmationPhrase: "CONFIRM-RESTORE-POINT-IN-TIME",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "999888",
        }),
      });

      const res = await postRestore(dummyOtpReq);
      expect(res.status).toBe(400);
      expect(coreApiFetch).not.toHaveBeenCalled();
    });

    it("accepts valid PRODUCTION_ROLLBACK with CONFIRM-RESTORE-POINT-IN-TIME", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        success: true,
        message: "بازیابی عملیاتی آغاز شد",
        jobId: "restore-prod-1",
        targetTimestamp: "2026-11-20T12:00:00Z",
        environment: "PRODUCTION_ROLLBACK",
      });

      const prodReq = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "PRODUCTION_ROLLBACK",
          confirmationPhrase: "CONFIRM-RESTORE-POINT-IN-TIME",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "654321",
        }),
      });

      const res = await postRestore(prodReq);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.jobId).toBe("restore-prod-1");
    });

    it.each(["super-admin-direct-key", "Minimal-Dev-Approval", "test-key"])(
      "rejects lowercase/mixed-case production dummy approval code %s with 400 before coreApiFetch",
      async (dummyCode) => {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
          method: "POST",
          body: JSON.stringify({
            targetTimestamp: "2026-11-20T12:00:00Z",
            targetEnvironment: "PRODUCTION_ROLLBACK",
            confirmationPhrase: "CONFIRM-RESTORE-POINT-IN-TIME",
            dualAdminApprovalCode: dummyCode,
            otpToken: "654321",
          }),
        });

        const res = await postRestore(req);
        expect(res.status).toBe(400);
        expect(coreApiFetch).not.toHaveBeenCalled();
      }
    );

    it("rejects STAGING_SANDBOX with policy MINIMAL when dualAdminApprovalCode is missing or < 4 chars with 400 before coreApiFetch", async () => {
      for (const dualAdminApprovalCode of [undefined, "abc"]) {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
          method: "POST",
          body: JSON.stringify({
            targetTimestamp: "2026-11-20T12:00:00Z",
            targetEnvironment: "STAGING_SANDBOX",
            policy: "MINIMAL",
            confirmationPhrase: "CONFIRM",
            dualAdminApprovalCode,
            otpToken: "123456",
          }),
        });

        const res = await postRestore(req);
        expect(res.status).toBe(400);
        expect(coreApiFetch).not.toHaveBeenCalled();
      }
    });

    it("rejects STAGING_SANDBOX with policy MINIMAL when otpToken is missing or not 6 digits with 400 before coreApiFetch", async () => {
      for (const otpToken of [undefined, "12345", "12345a"]) {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
          method: "POST",
          body: JSON.stringify({
            targetTimestamp: "2026-11-20T12:00:00Z",
            targetEnvironment: "STAGING_SANDBOX",
            policy: "MINIMAL",
            confirmationPhrase: "CONFIRM",
            dualAdminApprovalCode: "ADM-9941",
            otpToken,
          }),
        });

        const res = await postRestore(req);
        expect(res.status).toBe(400);
        expect(coreApiFetch).not.toHaveBeenCalled();
      }
    });

    it("accepts STAGING_SANDBOX with policy MINIMAL, CONFIRM phrase, valid dualAdminApprovalCode, and 6-digit otpToken", async () => {
      (coreApiFetch as jest.Mock).mockResolvedValueOnce({
        success: true,
        message: "بازیابی آزمایشی آغاز شد",
        jobId: "restore-staging-minimal-1",
        targetTimestamp: "2026-11-20T12:00:00Z",
        environment: "STAGING_SANDBOX",
      });

      const req = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
        method: "POST",
        body: JSON.stringify({
          targetTimestamp: "2026-11-20T12:00:00Z",
          targetEnvironment: "STAGING_SANDBOX",
          policy: "MINIMAL",
          confirmationPhrase: "CONFIRM",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "123456",
        }),
      });

      const res = await postRestore(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.jobId).toBe("restore-staging-minimal-1");
      expect(coreApiFetch).toHaveBeenCalledTimes(1);
    });

    it("rejects STAGING_SANDBOX with policy SUPER_ADMIN_ONLY when phrase, dualAdminApprovalCode, or otpToken is invalid", async () => {
      const invalidCases = [
        {
          confirmationPhrase: "CONFIRM",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "123456",
        },
        {
          confirmationPhrase: "CONFIRM-RESTORE-TO-STAGING",
          dualAdminApprovalCode: "",
          otpToken: "123456",
        },
        {
          confirmationPhrase: "CONFIRM-RESTORE-TO-STAGING",
          dualAdminApprovalCode: "ADM-9941",
          otpToken: "12345",
        },
      ];

      for (const payload of invalidCases) {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/restore", {
          method: "POST",
          body: JSON.stringify({
            targetTimestamp: "2026-11-20T12:00:00Z",
            targetEnvironment: "STAGING_SANDBOX",
            policy: "SUPER_ADMIN_ONLY",
            ...payload,
          }),
        });

        const res = await postRestore(req);
        expect(res.status).toBe(400);
        expect(coreApiFetch).not.toHaveBeenCalled();
      }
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
    it("returns 401 when unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValueOnce(null);

      const req = new NextRequest("http://localhost:3000/api/admin/backups/download?id=bk-test-1");
      const res = await getDownload(req);
      expect(res.status).toBe(401);
    });

    it("returns 403 when authenticated user lacks download permissions", async () => {
      (auth as jest.Mock).mockResolvedValueOnce({
        user: { id: "viewer-1", role: "VIEWER" },
      });
      (hasPermission as jest.Mock).mockResolvedValue(false);

      try {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/download?id=bk-test-1");
        const res = await getDownload(req);
        expect(res.status).toBe(403);
      } finally {
        (hasPermission as jest.Mock).mockResolvedValue(true);
      }
    });

    it("rejects download without backup id with 400", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/backups/download");
      const res = await getDownload(req);
      expect(res.status).toBe(400);
    });

    it("serves backup archive with attachment headers from Core API port 3001", async () => {
      const mockStream = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([0x1f, 0x8b, 0x08, 0x00]));
          controller.close();
        },
      });

      const originalFetch = global.fetch;
      const fetchMock = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        body: mockStream,
        headers: new Headers({
          "content-type": "application/gzip",
          "content-disposition": 'attachment; filename="bk-test-1.sql.gz"',
        }),
      } as any);
      global.fetch = fetchMock;

      try {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/download?id=bk-test-1");
        const res = await getDownload(req);
        expect(res.status).toBe(200);
        expect(res.headers.get("Content-Type")).toContain("application/gzip");
        expect(res.headers.get("Content-Disposition")).toContain("attachment");
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0][0]).toBe(
          "http://localhost:3001/api/v1/admin/backups/bk-test-1/download"
        );
      } finally {
        global.fetch = originalFetch;
      }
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
      const fetchMock = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        body: mockStream,
      } as any);
      global.fetch = fetchMock;

      try {
        const req = new NextRequest("http://localhost:3000/api/admin/backups/stream/job-123");
        const res = await getStream(req, { params: Promise.resolve({ jobId: "job-123" }) });
        expect(res.status).toBe(200);
        expect(res.headers.get("Content-Type")).toBe("text/event-stream");
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0][0]).toBe(
          "http://localhost:3001/api/v1/admin/backups/stream/job-123"
        );
      } finally {
        global.fetch = originalFetch;
      }
    });
  });

  describe("getCoreApiUrl()", () => {
    const originalCoreApiUrl = process.env.CORE_API_URL;

    afterEach(() => {
      if (originalCoreApiUrl === undefined) {
        delete process.env.CORE_API_URL;
      } else {
        process.env.CORE_API_URL = originalCoreApiUrl;
      }
    });

    it("strips single and multiple trailing slashes from CORE_API_URL", () => {
      process.env.CORE_API_URL = "http://localhost:3001/";
      expect(getCoreApiUrl()).toBe("http://localhost:3001");

      process.env.CORE_API_URL = "http://localhost:3001//";
      expect(getCoreApiUrl()).toBe("http://localhost:3001");

      process.env.CORE_API_URL = "http://localhost:3001///";
      expect(getCoreApiUrl()).toBe("http://localhost:3001");
    });

    it("falls back to http://localhost:3001 when CORE_API_URL is unset", () => {
      delete process.env.CORE_API_URL;
      expect(getCoreApiUrl()).toBe("http://localhost:3001");
    });
  });
});
