/** @jest-environment node */

import { getBiomeStudioModels } from "../biome-models";
import { db } from "@/lib/db";
import { fetchProviderModels, type ModelOption } from "@/lib/ai/model-discovery";

jest.mock("@/lib/db", () => ({
  db: {
    aIProvider: {
      findMany: jest.fn(),
    },
    modelRoutingConfig: {
      findMany: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock("@/lib/ai/model-discovery", () => ({
  fetchProviderModels: jest.fn(),
}));

describe("getBiomeStudioModels", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("splits imageModels and svgModels matching ModelMatrixForm rules, deduplicates, and reads defaults without mutating DB", async () => {
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      { id: "p1", name: "openrouter", baseUrl: "https://openrouter.ai/api/v1", apiKey: "k1", isActive: true },
      { id: "p2", name: "liara", baseUrl: "https://ai.liara.ir/api/v1", apiKey: "k2", isActive: true },
    ]);

    (db.modelRoutingConfig.findMany as jest.Mock).mockResolvedValue([
      { taskName: "image_gen", primaryModelName: "openai/gpt-image-1" },
      { taskName: "svg_gen", primaryModelName: "  " },
    ]);

    const p1Models: ModelOption[] = [
      {
        value: "openai/gpt-image-1",
        label: "OpenAI / gpt-image-1",
        provider: "openrouter",
        capabilities: { imageOutput: true },
      },
      {
        value: "openai/gpt-image-1",
        label: "OpenAI / gpt-image-1",
        provider: "openrouter",
        capabilities: { imageOutput: true },
      },
      {
        value: "anthropic/claude-sonnet-4",
        label: "Anthropic / claude-sonnet-4",
        provider: "openrouter",
        capabilities: { tools: true, reasoning: true, contextWindow: 200000 },
      },
      {
        value: "perplexity/sonar-pro",
        label: "Perplexity / sonar-pro",
        provider: "openrouter",
        capabilities: { webSearch: true },
      },
      {
        value: "jina/reader",
        label: "Jina / reader",
        provider: "openrouter",
        capabilities: { webFetch: true },
      },
      {
        value: "google/gemini-2.5-pro",
        label: "Google / gemini-2.5-pro",
        provider: "openrouter",
        capabilities: { webSearch: true, vision: true, tools: true },
      },
    ];

    (fetchProviderModels as jest.Mock)
      .mockResolvedValueOnce(p1Models)
      .mockRejectedValueOnce(new Error("Liara timeout"));

    const result = await getBiomeStudioModels();

    expect(result.imageModels.map((m) => m.value)).toEqual(["openai/gpt-image-1"]);
    expect(result.svgModels.map((m) => m.value)).toEqual([
      "anthropic/claude-sonnet-4",
      "google/gemini-2.5-pro",
    ]);
    expect(result.defaults).toEqual({
      imageGen: "openai/gpt-image-1",
      svgGen: null,
    });

    expect(db.modelRoutingConfig.update).not.toHaveBeenCalled();
    expect(db.modelRoutingConfig.upsert).not.toHaveBeenCalled();
    expect(db.modelRoutingConfig.create).not.toHaveBeenCalled();
  });
});
