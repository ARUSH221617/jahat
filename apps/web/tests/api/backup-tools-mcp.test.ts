import { MCP_ADMIN_TOOLS, getPermittedMcpTools } from "@/lib/mcp/server-tools";
import { hasPermission } from "@/lib/permissions";
import * as backupTools from "@/lib/ai/tools/admin/backups";

// Mock next/headers & next-auth / auth module
jest.mock("next/headers", () => ({
  cookies: jest.fn().mockResolvedValue({
    get: jest.fn().mockReturnValue({ value: "test-token" }),
  }),
  headers: jest.fn().mockResolvedValue(new Headers()),
}));

jest.mock("@/lib/auth", () => ({
  auth: jest.fn().mockResolvedValue({
    user: {
      id: "admin-test-id",
      name: "Admin Tester",
      role: "ADMIN",
    },
  }),
}));

describe("Backup System Integration - MCP Server Tools & AI Agent Tools", () => {
  beforeEach(() => {
    jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = init?.body ? JSON.parse(String(init.body)) : {};

      if (url.endsWith("/api/v1/admin/backups/telemetry")) {
        const telemetry = {
          currentRpoSeconds: 12,
          rpoStatus: "HEALTHY",
          compliance32110: { offsiteS3: true, immutableWorm: true },
          storageBreakdown: { relationalDbBytes: 1000, totalBackupBytes: 500 },
        };
        return new Response(
          JSON.stringify({ success: true, ...telemetry, telemetry }),
          { status: 200 }
        );
      }

      if (url.endsWith("/api/v1/admin/backups") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            success: true,
            backups: [
              { id: "b1", type: "FULL", status: "COMPLETED" },
              { id: "b2", type: "DIFF", status: "COMPLETED" },
            ],
            drills: [],
          }),
          { status: 200 }
        );
      }

      if (url.endsWith("/api/v1/admin/backups/tables")) {
        const makeTables = (cat: string, names: string[]) =>
          names.map((name) => ({ name, category: cat }));
        return new Response(
          JSON.stringify({
            categories: [
              { category: "IDENTITY", labelFa: "هویتی", tables: makeTables("IDENTITY", ["User", "Device", "DeviceSession", "Otp"]) },
              { category: "CURRICULUM", labelFa: "آموزشی", tables: makeTables("CURRICULUM", ["Course", "CourseChapter", "CourseLesson", "Roadmap"]) },
              { category: "EXAMS", labelFa: "آزمون", tables: makeTables("EXAMS", ["Exam", "ExamQuestion", "ExamSubmission"]) },
            ],
          }),
          { status: 200 }
        );
      }

      if (url.endsWith("/api/v1/admin/backups") && init?.method === "POST") {
        const type = body.type || "FULL";
        return new Response(
          JSON.stringify({
            success: true,
            job: {
              id: "job-1",
              type,
              status: "COMPLETED",
              s3Key: `backups/prod/${type.toLowerCase()}/job-1.tar.gz`,
              checksum: "sha256:abc123",
            },
          }),
          { status: 201 }
        );
      }

      if (url.endsWith("/api/v1/admin/backups/custom-check")) {
        return new Response(
          JSON.stringify({
            success: true,
            preflight: {
              diskSpaceCheck: "PASS",
              s3WriteCheck: "PASS",
              overallStatus: "READY",
            },
            job: {
              id: "job-custom-1",
              type: "CUSTOM_SELECTIVE",
              tablesIncluded: body.includedTables || [],
            },
          }),
          { status: 202 }
        );
      }

      if (url.endsWith("/api/v1/admin/backups/dr-drill")) {
        return new Response(
          JSON.stringify({
            success: true,
            result: {
              drillType: body.drillType || "SYNTHETIC_RESTORE",
              status: "PASSED",
              assertionsPassed: 4,
              verifiedCounts: { pgvectorSimilarityTest: true },
              certificateUrl: "/api/admin/backups/dr-drill/cert",
              hashVerification: "SHA256:deadbeef",
            },
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ error: "Not mocked" }), { status: 404 });
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
  describe("RBAC Permissions for Role AGENT", () => {
    it("allows AGENT to view backups, create backups, and run DR drills", async () => {
      const canView = await hasPermission("AGENT", "backups.view");
      const canCreate = await hasPermission("AGENT", "backups.create");
      const canDrill = await hasPermission("AGENT", "backups.drill");
      const canRestore = await hasPermission("AGENT", "backups.restore");

      expect(canView).toBe(true);
      expect(canCreate).toBe(true);
      expect(canDrill).toBe(true);
      // Restore requires strict human dual-admin safety shield
      expect(canRestore).toBe(false);
    });

    it("includes backup tools in getPermittedMcpTools for AGENT", async () => {
      const permittedTools = await getPermittedMcpTools("AGENT");
      const toolNames = permittedTools.map((t) => t.name);

      expect(toolNames).toContain("get_backup_telemetry");
      expect(toolNames).toContain("list_backups");
      expect(toolNames).toContain("get_backup_tables_metadata");
      expect(toolNames).toContain("create_backup");
      expect(toolNames).toContain("run_custom_backup_check");
      expect(toolNames).toContain("run_dr_drill");
    });
  });

  describe("MCP Server Tools (jahat-admin-mcp)", () => {
    const mockContext = { agentUser: { id: "agent-user-1", role: "AGENT" } };

    it("executes get_backup_telemetry MCP tool", async () => {
      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === "get_backup_telemetry");
      expect(tool).toBeDefined();
      expect(tool?.permissionKey).toBe("backups.view");

      const telemetry = await tool!.handler({}, mockContext);
      expect(telemetry).toBeDefined();
      expect(typeof telemetry.currentRpoSeconds).toBe("number");
      expect(["HEALTHY", "DEGRADED", "CRITICAL"]).toContain(telemetry.rpoStatus);
      expect(telemetry.compliance32110).toBeDefined();
      expect(telemetry.compliance32110.offsiteS3).toBe(true);
      expect(telemetry.storageBreakdown).toBeDefined();
    });

    it("executes list_backups MCP tool with filtering and limit", async () => {
      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === "list_backups");
      expect(tool).toBeDefined();

      const result = await tool!.handler({ limit: 5 }, mockContext);
      expect(result.success ?? true).toBeTruthy();
      expect(result.backups.length).toBeGreaterThan(0);
      expect(result.backups.length).toBeLessThanOrEqual(5);

      const filteredResult = await tool!.handler({ type: "FULL" }, mockContext);
      expect(filteredResult.backups.every((b: any) => b.type === "FULL")).toBe(true);
    });

    it("executes get_backup_tables_metadata MCP tool with category filter", async () => {
      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === "get_backup_tables_metadata");
      expect(tool).toBeDefined();

      const allTables = await tool!.handler({}, mockContext);
      expect(allTables.tables.length).toBeGreaterThan(10);

      const identityTables = await tool!.handler({ category: "IDENTITY" }, mockContext);
      expect(identityTables.tables.length).toBeGreaterThan(0);
      expect(identityTables.tables.every((t: any) => t.category === "IDENTITY")).toBe(true);
      expect(identityTables.tables.some((t: any) => t.name === "User")).toBe(true);
    });

    it("executes create_backup MCP tool and creates new backup job", async () => {
      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === "create_backup");
      expect(tool).toBeDefined();
      expect(tool?.permissionKey).toBe("backups.create");

      const res = await tool!.handler(
        { type: "FULL", note: "Automated MCP test backup" },
        mockContext
      );

      expect(res.success).toBe(true);
      expect(res.job).toBeDefined();
      expect(res.job.type).toBe("FULL");
      expect(res.job.status).toBe("COMPLETED");
      expect(res.job.s3Key).toMatch(/^backups\/prod\/full\//);
      expect(res.job.checksum).toMatch(/^sha256:/);
    });

    it("executes run_custom_backup_check MCP tool with selective tables", async () => {
      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === "run_custom_backup_check");
      expect(tool).toBeDefined();
      expect(tool?.permissionKey).toBe("backups.create");

      const res = await tool!.handler(
        {
          includedTables: ["User", "Course", "Exam"],
          excludeVectorIndexes: true,
          compressionLevel: 4,
        },
        mockContext
      );

      expect(res.success).toBe(true);
      expect(res.preflight).toBeDefined();
      expect(res.preflight.diskSpaceCheck).toBe("PASS");
      expect(res.preflight.s3WriteCheck).toBe("PASS");
      expect(res.job).toBeDefined();
      expect(res.job.type).toBe("CUSTOM_SELECTIVE");
      expect(res.job.tablesIncluded).toEqual(["User", "Course", "Exam"]);
    });

    it("executes run_dr_drill MCP tool and issues certificate", async () => {
      const tool = MCP_ADMIN_TOOLS.find((t) => t.name === "run_dr_drill");
      expect(tool).toBeDefined();
      expect(tool?.permissionKey).toBe("backups.drill");

      const res = await tool!.handler(
        { drillType: "SYNTHETIC_RESTORE" },
        mockContext
      );

      expect(res.success).toBe(true);
      expect(res.result).toBeDefined();
      expect(res.result.status).toBe("PASSED");
      expect(res.result.assertionsPassed).toBe(4);
      expect(res.result.verifiedCounts.pgvectorSimilarityTest).toBe(true);
      expect(res.result.certificateUrl).toBeDefined();
      expect(res.result.hashVerification).toMatch(/^SHA256:/);
    });
  });

  describe("AI Agent Chat Tools (@/lib/ai/tools/admin/backups)", () => {
    it("executes readBackupTelemetry AI tool", async () => {
      const res = await (backupTools.readBackupTelemetry as any).execute({});
      expect(res.success).toBe(true);
      expect(res.telemetry).toBeDefined();
      expect(res.telemetry.compliance32110.immutableWorm).toBe(true);
    });

    it("executes readBackups AI tool", async () => {
      const res = await (backupTools.readBackups as any).execute({
        type: "ALL",
        limit: 3,
      });
      expect(res.backups).toBeDefined();
      expect(res.backups.length).toBeLessThanOrEqual(3);
    });

    it("executes readBackupTables AI tool", async () => {
      const res = await (backupTools.readBackupTables as any).execute({
        category: "CURRICULUM",
      });
      expect(res.tables).toBeDefined();
      expect(res.tables.some((t: any) => t.name === "Course")).toBe(true);
    });

    it("executes triggerBackup AI tool", async () => {
      const res = await (backupTools.triggerBackup as any).execute({
        type: "DIFF",
        note: "Triggered by AI assistant",
      });
      expect(res.success).toBe(true);
      expect(res.job.type).toBe("DIFF");
      expect(res.job.status).toBe("COMPLETED");
    });

    it("executes runCustomBackupCheck AI tool", async () => {
      const res = await (backupTools.runCustomBackupCheck as any).execute({
        includedTables: ["Course", "Exam"],
        compressionLevel: 5,
        excludeVectorIndexes: true,
      });
      expect(res.success).toBe(true);
      expect(res.preflight.overallStatus).toBe("READY");
      expect(res.job.type).toBe("CUSTOM_SELECTIVE");
    });

    it("executes runDrDrill AI tool", async () => {
      const res = await (backupTools.runDrDrill as any).execute({
        drillType: "KEY_CONTINUITY",
      });
      expect(res.success).toBe(true);
      expect(res.result.drillType).toBe("KEY_CONTINUITY");
      expect(res.result.status).toBe("PASSED");
    });
  });
});
