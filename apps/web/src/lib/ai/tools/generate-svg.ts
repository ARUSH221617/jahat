import { tool } from "ai";
import { z } from "zod";
import { generateSvg as runGenerateSvg } from "@/lib/ai/generate-svg";
import { sanitizeSvg } from "@/lib/ai/svg-sanitize";

export const generateSvg = tool({
  description:
    "Generate modern, scalable SVG vector graphics, icons, badges, illustrations, or geometric diagrams. You can provide the complete SVG code directly in the 'svg' parameter for instantaneous rendering, or provide a 'prompt' to synthesize it.",
  inputSchema: z.object({
    title: z
      .string()
      .optional()
      .describe("Short title or label for the vector graphic"),
    svg: z
      .string()
      .optional()
      .describe(
        "Complete, valid standalone SVG code starting with <svg> and ending with </svg>. Include viewBox, xmlns, modern gradients, styling, and clean vector paths. Do NOT wrap in markdown fences."
      ),
    prompt: z
      .string()
      .optional()
      .describe(
        "Detailed visual description of the SVG graphic, including style, colors, elements, and layout"
      ),
    referenceImageUrl: z
      .string()
      .url()
      .optional()
      .or(z.literal(""))
      .describe(
        "Optional public URL to a reference image to guide the style, geometry, or layout"
      ),
  }),
  execute: async ({ prompt, svg, referenceImageUrl, title }) => {
    try {
      const resolvedTitle =
        title?.trim() || prompt?.slice(0, 40).trim() || "Vector Graphic";

      // 1. Instant path: If the model directly generated the SVG code
      if (svg && svg.trim()) {
        const cleanSvg = sanitizeSvg(svg);
        if (cleanSvg) {
          const base64 = Buffer.from(cleanSvg, "utf-8").toString("base64");
          return {
            success: true,
            svg: cleanSvg,
            url: `data:image/svg+xml;base64,${base64}`,
            title: resolvedTitle,
          };
        }
      }

      // 2. Programmatic fallback: If only prompt is supplied, run the AI generator with safety timeout
      if (!prompt || !prompt.trim()) {
        return {
          success: false,
          error: "Either valid 'svg' code or a 'prompt' is required to generate an SVG.",
        };
      }

      const cleanRefUrl =
        typeof referenceImageUrl === "string" && referenceImageUrl.trim()
          ? referenceImageUrl.trim()
          : undefined;

      // 25-second timeout safety guard so the chat stream never hangs
      const generatePromise = runGenerateSvg({
        prompt: prompt.trim(),
        referenceImageUrl: cleanRefUrl,
        title: resolvedTitle,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("SVG generation timed out after 25 seconds.")),
          25000
        )
      );

      const result = await Promise.race([generatePromise, timeoutPromise]);

      return {
        success: true,
        svg: result.svg,
        url: result.url,
        title: result.title,
      };
    } catch (error: any) {
      console.error("[generateSvg tool] Error:", error);
      return {
        success: false,
        error: error?.message || "Failed to generate SVG graphic.",
      };
    }
  },
});
