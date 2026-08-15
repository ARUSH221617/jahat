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
      });
  });

  it("discovers and classifies text and image models independently", async () => {
    const fetchMock = jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{ id: "cc/claude-sonnet", capabilities: { tools: true } }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{ id: "ag/flux-1" }],
      }), { status: 200 }));

    const models = await fetchProviderModels({
      name: "9Router",
      baseUrl: "http://localhost:20128/v1",
      apiKey: "test-key",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:20128/v1/models",
      expect.objectContaining({ cache: "no-store" })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:20128/v1/models/image",
      expect.objectContaining({ cache: "no-store" })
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
    ]));
  });

  it("keeps text models available when the optional image catalog fails", async () => {
    jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: [{ id: "text-model" }],
      }), { status: 200 }))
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
