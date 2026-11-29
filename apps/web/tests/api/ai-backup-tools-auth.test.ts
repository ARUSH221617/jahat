/**
 * @jest-environment node
 */

import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";
import {
  readBackupTelemetry,
  readBackups,
  readBackupTables,
  triggerBackup,
  runCustomBackupCheck,
  runDrDrill,
} from "@/lib/ai/tools/admin/backups";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api/config"),
  coreApiFetch: jest.fn(),
}));

const toolCases: Array<{
  name: string;
  run: () => Promise<unknown>;
  mockResponse: Record<string, unknown>;
}> = [
  {
    name: "readBackupTelemetry",
    run: () => (readBackupTelemetry as any).execute({}),
    mockResponse: { currentRpoSeconds: 10, rpoStatus: "HEALTHY" },
  },
  {
    name: "readBackups",
    run: () => (readBackups as any).execute({ type: "ALL", limit: 5 }),
    mockResponse: { success: true, backups: [], drills: [] },
  },
  {
    name: "readBackupTables",
    run: () => (readBackupTables as any).execute({ category: "ALL" }),
    mockResponse: { categories: [] },
  },
  {
    name: "triggerBackup",
    run: () => (triggerBackup as any).execute({ type: "FULL", tablesIncluded: ["*"] }),
    mockResponse: { success: true, job: { id: "bk-1" } },
  },
  {
    name: "runCustomBackupCheck",
    run: () =>
      (runCustomBackupCheck as any).execute({
        includedTables: ["User"],
        excludeVectorIndexes: true,
        compressionLevel: 6,
        includeRawMasters: false,
        includeHlsSegments: false,
        includeExamSubmissions: true,
        includeAvatars: true,
      }),
    mockResponse: { success: true, jobId: "bk-custom-1" },
  },
  {
    name: "runDrDrill",
    run: () => (runDrDrill as any).execute({ drillType: "SYNTHETIC_RESTORE" }),
    mockResponse: { drillId: "drill-1", status: "PASSED" },
  },
];

describe("AI Backup Tools checkAdmin() enforcement", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (coreApiFetch as jest.Mock).mockReset();
  });

  it.each(toolCases)(
    "$name rejects unauthenticated caller (auth() returns null) before calling coreApiFetch",
    async ({ run }) => {
      (auth as jest.Mock).mockResolvedValueOnce(null);

      await expect(run()).rejects.toThrow("Unauthorized: Admin access required");
      expect(coreApiFetch).not.toHaveBeenCalled();
    }
  );

  it.each(toolCases)(
    "$name rejects non-admin caller (role: USER) before calling coreApiFetch",
    async ({ run }) => {
      (auth as jest.Mock).mockResolvedValueOnce({
        user: { id: "user-1", role: "USER" },
      });

      await expect(run()).rejects.toThrow("Unauthorized: Admin access required");
      expect(coreApiFetch).not.toHaveBeenCalled();
    }
  );

  it.each(toolCases)(
    "$name allows uppercase ADMIN caller",
    async ({ run, mockResponse }) => {
      (auth as jest.Mock).mockResolvedValueOnce({
        user: { id: "admin-1", role: "ADMIN" },
      });
      (coreApiFetch as jest.Mock).mockResolvedValueOnce(mockResponse);

      await expect(run()).resolves.toBeDefined();
      expect(coreApiFetch).toHaveBeenCalledTimes(1);
    }
  );

  it.each(toolCases)(
    "$name allows lowercase admin caller",
    async ({ run, mockResponse }) => {
      (auth as jest.Mock).mockResolvedValueOnce({
        user: { id: "admin-2", role: "admin" },
      });
      (coreApiFetch as jest.Mock).mockResolvedValueOnce(mockResponse);

      await expect(run()).resolves.toBeDefined();
      expect(coreApiFetch).toHaveBeenCalledTimes(1);
    }
  );
});
