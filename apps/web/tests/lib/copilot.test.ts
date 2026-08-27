/**
 * @jest-environment node
 */
import { searchCopilot, ingestTranscript } from "@/lib/v1/copilot";
import { db } from "@/lib/db";

// Mock settings and fetch for embeddings
jest.mock("@/lib/settings", () => ({
  getSetting: jest.fn().mockResolvedValue("mock-api-key"),
}));

jest.mock("@/lib/db", () => ({
  db: {
    $queryRaw: jest.fn(),
    transcriptChunk: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    courseLesson: {
      findUnique: jest.fn().mockResolvedValue({ duration: 10 }),
    },
  },
}));

global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  json: async () => ({
    data: [{ embedding: new Array(1536).fill(0.1) }],
  }),
  text: async () => "",
} as Response);

describe("v1 Copilot security fix", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("searchCopilot uses parameterized Prisma.sql without $queryRawUnsafe", async () => {
    (db.$queryRaw as jest.Mock).mockResolvedValue([
      {
        lessonId: "lesson-1",
        text: "test chunk text",
        startSecond: 0,
        endSecond: 10,
        score: 0.95,
      },
    ]);

    const untrustedId = "lesson-1' OR '1'='1";
    const results = await searchCopilot({
      lessonId: untrustedId,
      query: "react hooks",
      topK: 5,
    });

    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    const callArgs = (db.$queryRaw as jest.Mock).mock.calls[0];

    // Verify call args: 1st arg is template strings, remaining args are parameterized values
    const allArgsStr = JSON.stringify(callArgs);
    expect(allArgsStr).toContain(untrustedId);
    // Ensure raw query text does NOT directly embed untrusted string into SQL string templates
    const templateStrings = JSON.stringify(callArgs[0]);
    expect(templateStrings).not.toContain(untrustedId);

    expect(results).toHaveLength(1);
  });

  test("searchCopilot works without lessonId filter", async () => {
    (db.$queryRaw as jest.Mock).mockResolvedValue([]);

    await searchCopilot({
      query: "next.js router",
    });

    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    const callArgs = (db.$queryRaw as jest.Mock).mock.calls[0];
    const allArgsStr = JSON.stringify(callArgs);
    expect(allArgsStr).not.toContain("lesson-1");
  });

  test("ingestTranscript uses parameterized Prisma.sql with Prisma.join for bulk insert", async () => {
    (db.$queryRaw as jest.Mock).mockResolvedValue(1);

    const result = await ingestTranscript({
      lessonId: "lesson-123",
      text: "This is a test transcript for indexing.",
    });

    expect(result.chunks).toBeGreaterThan(0);
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    const callArgs = (db.$queryRaw as jest.Mock).mock.calls[0];
    const allArgsStr = JSON.stringify(callArgs);
    expect(allArgsStr).toContain("lesson-123");
  });
});
