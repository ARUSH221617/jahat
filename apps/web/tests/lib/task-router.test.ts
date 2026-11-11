/**
 * @jest-environment node
 */

import { getClientAndModel } from "@/lib/ai/task-router";
import { db } from "@/lib/db";

jest.mock("@/lib/db", () => ({
  db: {
    modelRoutingConfig: {
      findUnique: jest.fn(),
    },
    aIProvider: {
      findMany: jest.fn(),
    },
  },
}));

describe("Dynamic Model & Provider Routing", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("throws an error if no active AI provider is configured in DB", async () => {
    (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
      taskName: "content_expansion",
      primaryModelName: "custom/my-model",
      fallbackModels: [],
    });
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([]);

    await expect(getClientAndModel("content_expansion")).rejects.toThrow(
      "No active AI provider configured in DB"
    );
  });

  it("throws an error if no model is configured for task in DB", async () => {
    (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue(null);
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      { id: "prov1", name: "Custom Provider", baseUrl: "https://ai.example.com/v1", apiKey: "key", isActive: true },
    ]);

    await expect(getClientAndModel("content_expansion")).rejects.toThrow(
      "No model configured for task 'content_expansion'"
    );
  });

  it("successfully returns client and candidate models when properly configured in DB", async () => {
    (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
      taskName: "content_expansion",
      primaryModelName: "custom-provider/gpt-4o",
      fallbackModels: ["custom-provider/claude-3-5"],
      config: JSON.stringify({ enableThinking: true }),
    });
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      { id: "prov1", name: "Custom Provider", baseUrl: "https://ai.example.com/v1", apiKey: "secret", isActive: true },
    ]);

    const result = await getClientAndModel("content_expansion");
    expect(result.modelCandidates).toEqual(["custom-provider/gpt-4o", "custom-provider/claude-3-5"]);
    expect(result.extraConfig?.enableThinking).toBe(true);
    expect(result.client.baseURL).toBe("https://ai.example.com/v1");
  });
});
