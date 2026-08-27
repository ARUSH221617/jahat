/**
 * @jest-environment node
 */

import {
  normalize9RouterModel,
  search9Router,
  fetch9RouterWeb,
} from "@/lib/ai/web-search";
import { db } from "@/lib/db";

jest.mock("@/lib/db", () => ({
  db: {
    aIProvider: {
      findMany: jest.fn(),
    },
    modelRoutingConfig: {
      findUnique: jest.fn(),
    },
  },
}));

describe("9Router Web Search & Web Fetch", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      {
        name: "9Router",
        baseUrl: "https://ai-router.jahatedu.ir/v1",
        apiKey: "test-token",
        isActive: true,
      },
    ]);
  });

  describe("normalize9RouterModel", () => {
    it("strips /search suffix correctly", () => {
      expect(normalize9RouterModel("exa/search")).toBe("exa");
      expect(normalize9RouterModel("tavily/search")).toBe("tavily");
    });

    it("strips /fetch suffix correctly", () => {
      expect(normalize9RouterModel("exa/fetch")).toBe("exa");
      expect(normalize9RouterModel("firecrawl/fetch")).toBe("firecrawl");
    });

    it("handles provider labels", () => {
      expect(normalize9RouterModel("9Router / exa/search")).toBe("exa");
    });
  });

  describe("search9Router", () => {
    it("executes search and parses response correctly", async () => {
      (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
        taskName: "web_search",
        primaryModelName: "exa/search",
        fallbackModels: ["tavily/search"],
      });

      const fetchMock = jest.spyOn(global, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            provider: "exa",
            query: "React 19 features",
            results: [
              {
                title: "React 19 Release",
                url: "https://react.dev/blog/2024/12/05/react-19",
                snippet: "React 19 is now available",
                score: 0.95,
              },
            ],
            usage: { queries_used: 1, search_cost_usd: 0.005 },
          }),
          { status: 200 }
        )
      );

      const result = await search9Router({
        query: "React 19 features",
        maxResults: 3,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        "https://ai-router.jahatedu.ir/v1/search",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            model: "exa",
            query: "React 19 features",
            max_results: 3,
            search_type: "web",
          }),
        })
      );

      expect(result.results.length).toBe(1);
      expect(result.results[0].title).toBe("React 19 Release");
      expect(result.results[0].url).toBe("https://react.dev/blog/2024/12/05/react-19");
    });

    it("falls back to next model on failure", async () => {
      (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
        taskName: "web_search",
        primaryModelName: "tavily/search",
        fallbackModels: ["exa/search"],
      });

      const fetchMock = jest
        .spyOn(global, "fetch")
        .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              provider: "exa",
              query: "Next.js 16",
              results: [
                {
                  title: "Next.js 16",
                  url: "https://nextjs.org/blog/next-16",
                  snippet: "Next 16 announcement",
                },
              ],
            }),
            { status: 200 }
          )
        );

      const result = await search9Router({
        query: "Next.js 16",
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.results.length).toBe(1);
      expect(result.provider).toBe("exa");
    });
  });

  describe("fetch9RouterWeb", () => {
    it("fetches page content in markdown format", async () => {
      (db.modelRoutingConfig.findUnique as jest.Mock).mockResolvedValue({
        taskName: "web_fetch",
        primaryModelName: "firecrawl/fetch",
      });

      const fetchMock = jest.spyOn(global, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            provider: "firecrawl",
            url: "https://react.dev/blog",
            title: "React Blog",
            content: {
              format: "markdown",
              text: "# React Blog Content",
              length: 20,
            },
          }),
          { status: 200 }
        )
      );

      const result = await fetch9RouterWeb({
        url: "https://react.dev/blog",
        format: "markdown",
        maxCharacters: 1000,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        "https://ai-router.jahatedu.ir/v1/web/fetch",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            model: "firecrawl",
            url: "https://react.dev/blog",
            format: "markdown",
            max_characters: 1000,
          }),
        })
      );

      expect(result).not.toBeNull();
      expect(result?.content.text).toBe("# React Blog Content");
    });
  });
});
