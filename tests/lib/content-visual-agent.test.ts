/**
 * @jest-environment node
 */

import { runContentVisualEnhancer } from "@/lib/agents/content-visual-agent";
import { generateImage } from "@/lib/ai/generate-image";

const mockRunBlogTask = jest.fn();
jest.mock("@/lib/ai/task-router", () => ({
  runBlogTask: (task: string, prompt: string) => mockRunBlogTask(task, prompt),
}));

jest.mock("@/lib/s3-storage", () => ({
  s3Put: jest.fn().mockImplementation(async (filename: string) => ({
    url: `https://storage.jahatedu.ir/${filename}`,
    pathname: filename,
    size: 1024,
    uploadedAt: new Date().toISOString(),
  })),
}));

jest.mock("@/lib/db", () => ({
  db: {
    promptPreset: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ value: "fa" }),
    },
    modelRoutingConfig: {
      findUnique: jest.fn().mockResolvedValue({ primaryModelName: "dall-e-3" }),
    },
    aIProvider: {
      findMany: jest.fn().mockResolvedValue([
        { name: "9Router", baseUrl: "http://ai-router.jahatedu.ir/v1", apiKey: "test-key", isActive: true },
      ]),
    },
  },
}));

// Mock fetch for image generation
global.fetch = jest.fn() as any;

describe("Content Visual Enhancer and Image Generator", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("enforces strict no-text and 16:9 widescreen rules for visual explanations", async () => {
    mockRunBlogTask.mockImplementation(async (task: string, prompt: string) => {
      if (task === "content_visual_enhancer") {
        return JSON.stringify([
          {
            targetSection: "## روش‌های حل مسئله",
            reason: "نمایش مرحله‌به‌مرحله فرآیند حل مسئله به صورت بصری",
            imagePrompt: "3D isometric diagram of problem solving process with gears and flow arrows",
            altText: "نمودار سه‌بعدی فرآیند حل مسئله ریاضی",
          },
        ]);
      }
      if (task === "image_gen") {
        return "https://storage.jahatedu.ir/problem-solving-3d.png";
      }
      return "";
    });

    const content = `# آموزش ریاضی هفتم\n\nمقدمه‌ای بر ریاضیات.\n\n## روش‌های حل مسئله\nدر این بخش به بررسی تکنیک‌ها می‌پردازیم.\n`;

    const result = await runContentVisualEnhancer({
      content,
      topic: "آموزش ریاضی هفتم",
      primaryKeyword: "حل مسئله ریاضی",
    });

    expect(result.insertedCount).toBe(1);
    expect(result.enhancedContent).toContain("https://storage.jahatedu.ir/problem-solving-3d.png");
    expect(result.enhancedContent).toContain("<figcaption class=\"text-xs text-muted-foreground mt-2\">نمودار سه‌بعدی فرآیند حل مسئله ریاضی</figcaption>");

    // Verify the prompt passed to image_gen enforced 16:9 and no-text
    const imageGenCall = mockRunBlogTask.mock.calls.find((call) => call[0] === "image_gen");
    expect(imageGenCall).toBeDefined();
    const promptPassed = imageGenCall[1].toLowerCase();
    expect(promptPassed).toContain("16:9");
    expect(promptPassed).toContain("no text");
  });

  it("returns original content untouched if no sections require visuals", async () => {
    mockRunBlogTask.mockImplementation(async (task: string) => {
      if (task === "content_visual_enhancer") {
        return JSON.stringify([]);
      }
      return "";
    });

    const content = `# خلاصه درس\nاین یک متن کوتاه است.\n`;
    const result = await runContentVisualEnhancer({
      content,
      topic: "خلاصه",
      primaryKeyword: "خلاصه",
    });

    expect(result.insertedCount).toBe(0);
    expect(result.enhancedContent).toBe(content);
  });

  it("generateImage strips meta-prompt persona and parses standard OpenAI { data: [{ url }] } format", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url.includes("/models/image")) {
        return {
          ok: true,
          json: async () => ({ data: [{ id: "dall-e-3" }] }),
        };
      }
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({
          data: [{ url: "https://storage.jahatedu.ir/generated-visual.png" }],
        }),
      };
    });

    const url = await generateImage({
      prompt: "You are a visual design prompt engineer for Jahat.\nCreate a stunning 3D conceptual workspace render for mathematics.",
    });

    expect(url).toBe("https://storage.jahatedu.ir/generated-visual.png");
    const fetchCalls = (global.fetch as jest.Mock).mock.calls;
    expect(fetchCalls.length).toBeGreaterThan(0);
    const genCall = fetchCalls.find((c) => c[0].includes("/images/generations"));
    expect(genCall).toBeDefined();
    const requestBody = JSON.parse(genCall[1].body);
    const sentPrompt = requestBody.prompt;

    // Must NOT contain meta-prompt persona
    expect(sentPrompt).not.toContain("You are a visual design prompt engineer");
    expect(sentPrompt.toLowerCase()).toContain("16:9");
    expect(sentPrompt.toLowerCase()).toContain("no text");
  });

  it("generateImage parses Stability/Replicate/direct image response formats", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url.includes("/models/image")) {
        return { ok: true, json: async () => ({ data: [] }) };
      }
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({
          images: [{ url: "https://cdn.example.com/stability-output.png" }],
        }),
      };
    });

    const url = await generateImage({
      prompt: "Concept diagram",
    });

    expect(url).toBe("https://cdn.example.com/stability-output.png");
  });

  it("generateImage persists base64 data URIs to S3 and returns clean URL", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url.includes("/models/image")) {
        return { ok: true, json: async () => ({ data: [] }) };
      }
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({
          data: [{ b64_json: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" }],
        }),
      };
    });

    const url = await generateImage({
      prompt: "Isometric icon",
    });

    expect(url).toContain("https://storage.jahatedu.ir/hero-");
  });

  it("generateImage throws explicit error when all AI image models fail", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 500,
      headers: { get: () => "text/plain" },
      text: async () => "Internal AI provider error",
    });

    await expect(
      generateImage({
        prompt: "آموزش ریاضی هفتم",
      })
    ).rejects.toThrow("خطا در تولید تصویر");
  });
});
