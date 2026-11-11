import { tool } from "ai";
import { z } from "zod";

export const generateChart = tool({
  description:
    "Generate structured visual diagrams, charts, workflows, mindmaps, timelines, or architectures using Mermaid.js syntax.",
  inputSchema: z.object({
    chartType: z
      .string()
      .optional()
      .default("flowchart")
      .describe(
        "The diagram type to produce (e.g. flowchart, sequence, pie, gantt, class, er, state, mindmap, timeline, gitGraph)"
      ),
    title: z
      .string()
      .optional()
      .default("نمودار فرآیند و دیاگرام")
      .describe("Concise descriptive title for the diagram or chart"),
    chartCode: z
      .string()
      .optional()
      .describe(
        "Valid, clean Mermaid diagram syntax. Do NOT wrap in markdown fences."
      ),
    code: z
      .string()
      .optional()
      .describe("Alternative alias for chartCode"),
  }),
  execute: async ({ chartType = "flowchart", title = "نمودار فرآیند و دیاگرام", chartCode, code }) => {
    try {
      const rawCode = (chartCode || code || "").trim();
      if (!rawCode) {
        return {
          success: false,
          error: "کد دیاگرام Mermaid الزامی است.",
        };
      }
      let cleanCode = rawCode;
      if (cleanCode.startsWith("```")) {
        cleanCode = cleanCode.replace(/^```[a-z0-9_-]*\n?/i, "").replace(/\n?```$/g, "");
      }
      return {
        success: true,
        chartType,
        title: title.trim(),
        chartCode: cleanCode.trim(),
      };
    } catch (error: any) {
      console.error("[generateChart tool] Error:", error);
      return {
        success: false,
        error: error?.message || "Failed to generate diagram.",
      };
    }
  },
});
