/**
 * @jest-environment node
 */

import {
  fetchProviderModels,
  getProviderModelEndpoints,
} from "@/lib/ai/model-discovery";

describe("AI provider model discovery", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it("builds the documented 9Router catalog endpoints", () => {
    expect(
      getProviderModelEndpoints("9Router", "http://localhost:20128/v1")
    ).toEqual({
      text: "http://localhost:20128/v1/models",
      image: "http://localhost:20128/v1/models/image",
      web: "http://localhost:20128/v1/models/web",
    });
  });

  it("accepts a full models endpoint without duplicating the path", () => {
    expect(
      getProviderModelEndpoints(
        "9Router",
        "http://localhost:20128/v1/models"
      )
    ).toEqual({
      text: "http://localhost:20128/v1/models",
      image: "http://localhost:20128/v1/models/image",
      web: "http://localhost:20128/v1/models/web",
    });
  });

  it("discovers and classifies text, image, and web models independently", async () => {
    const fetchMock = jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{ id: "cc/claude-sonnet", capabilities: { tools: true } }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{ id: "ag/flux-1" }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [
          { id: "exa/search", kind: "webSearch" },
          { id: "firecrawl/fetch", kind: "webFetch" }
        ],
      }), { status: 200 }));

    const models = await fetchProviderModels({
      name: "9Router",
      baseUrl: "http://localhost:20128/v1",
      apiKey: "test-key",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:20128/v1/models",
      expect.objectContaining({ next: { revalidate: 600 } })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:20128/v1/models/image",
      expect.objectContaining({ next: { revalidate: 600 } })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "http://localhost:20128/v1/models/web",
      expect.objectContaining({ next: { revalidate: 600 } })
    );
    expect(models).toEqual(expect.arrayContaining([
      expect.objectContaining({
        value: "cc/claude-sonnet",
        capabilities: expect.objectContaining({ imageOutput: false, tools: true }),
      }),
      expect.objectContaining({
        value: "ag/flux-1",
        capabilities: expect.objectContaining({ imageOutput: true }),
      }),
      expect.objectContaining({
        value: "exa/search",
        capabilities: expect.objectContaining({ webSearch: true, webFetch: false }),
      }),
      expect.objectContaining({
        value: "firecrawl/fetch",
        capabilities: expect.objectContaining({ webSearch: false, webFetch: true }),
      }),
    ]));
  });

  it("keeps text models available when optional image or web catalogs fail", async () => {
    jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{ id: "text-model" }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
      .mockResolvedValueOnce(new Response("Not Found", { status: 404 }));

    await expect(fetchProviderModels({
      name: "9Router",
      baseUrl: "http://localhost:20128/v1",
    })).resolves.toEqual([
      expect.objectContaining({
        value: "text-model",
        capabilities: expect.objectContaining({ imageOutput: false }),
      }),
    ]);
  });
});
