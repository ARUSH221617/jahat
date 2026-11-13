import { MCP_ADMIN_TOOLS, getPermittedMcpTools } from "@/lib/mcp/server-tools";
import { hasPermission } from "@/lib/permissions";
import * as backupTools from "@/lib/ai/tools/admin/backups";

// Mock next-auth / auth module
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
      expect(res.success).toBe(true);
      expect(res.backups.length).toBeLessThanOrEqual(3);
    });

    it("executes readBackupTables AI tool", async () => {
      const res = await (backupTools.readBackupTables as any).execute({
        category: "CURRICULUM",
      });
      expect(res.success).toBe(true);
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
