/** @jest-environment node */

import { generateImage } from "../generate-image";
import { db } from "@/lib/db";

jest.mock("@/lib/db", () => ({
  db: {
    modelRoutingConfig: {
      findUnique: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
    },
    aIProvider: {
      findMany: jest.fn(),
    },
  },
}));

jest.mock("@/lib/s3-storage", () => ({
  s3Put: jest.fn().mockResolvedValue({ url: "https://s3.example.com/biome.png" }),
}));

describe("generateImage per-run model override", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("uses explicit opts.model for that run without reading or mutating modelRoutingConfig", async () => {
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      {
        id: "p1",
        name: "openrouter",
        baseUrl: "https://openrouter.ai/api/v1",
        apiKey: "test-key",
        isActive: true,
      },
    ]);

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({
        data: [{ b64_json: `data:image/png;base64,${Buffer.from("fake-image").toString("base64")}` }],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const url = await generateImage({
      prompt: "Serene Persian valley",
      model: "  openai/gpt-image-1  ",
    });

    expect(url).toBe("https://s3.example.com/biome.png");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe("https://openrouter.ai/api/v1/images/generations");
    const parsedBody = JSON.parse(init.body);
    expect(parsedBody.model).toBe("openai/gpt-image-1");

    expect(db.modelRoutingConfig.findUnique).not.toHaveBeenCalled();
    expect(db.modelRoutingConfig.update).not.toHaveBeenCalled();
    expect(db.modelRoutingConfig.upsert).not.toHaveBeenCalled();
    expect(db.modelRoutingConfig.create).not.toHaveBeenCalled();
  });

  it("falls back to db.modelRoutingConfig image_gen when model is omitted", async () => {
    (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
      taskName: "image_gen",
      primaryModelName: "google/gemini-2.5-flash-image",
      fallbackModels: [],
    });
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      {
        id: "p1",
        name: "openrouter",
        baseUrl: "https://openrouter.ai/api/v1",
        apiKey: "test-key",
        isActive: true,
      },
    ]);

    const fetchMock = jest.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith("/models")) {
        return {
          ok: true,
          json: async () => ({ data: [] }),
        };
      }
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({
          data: [{ b64_json: `data:image/png;base64,${Buffer.from("fake-image").toString("base64")}` }],
        }),
      };
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const url = await generateImage({ prompt: "Mountain pass" });

    expect(url).toBe("https://s3.example.com/biome.png");
    expect(db.modelRoutingConfig.findUnique).toHaveBeenCalledWith({
      where: { taskName: "image_gen" },
    });

    const genCall = fetchMock.mock.calls.find(([u]) =>
      String(u).endsWith("/images/generations")
    );
    expect(genCall).toBeDefined();
    expect(JSON.parse(String(genCall![1]?.body ?? "{}")).model).toBe(
      "google/gemini-2.5-flash-image"
    );
  });
});
