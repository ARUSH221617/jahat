import { tool } from "ai";
import { z } from "zod";

export const generateChart = tool({
  description:
    "Generate structured visual diagrams, charts, workflows, mindmaps, timelines, or architectures using Mermaid.js syntax.",
  inputSchema: z.object({
    chartType: z
      .string()
      .describe(
        "The diagram type to produce (e.g. flowchart, sequence, pie, gantt, class, er, state, mindmap, timeline, gitGraph)"
      ),
    title: z
      .string()
      .describe("Concise descriptive title for the diagram or chart"),
    chartCode: z
      .string()
      .describe(
        "Valid, clean Mermaid diagram syntax. Do NOT wrap in markdown fences."
      ),
  }),
  execute: async ({ chartType, title, chartCode }) => {
    let cleanCode = chartCode.trim();
    if (cleanCode.startsWith("```")) {
      cleanCode = cleanCode.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/g, "");
    }
    return {
      success: true,
      chartType,
      title: title.trim(),
      chartCode: cleanCode.trim(),
    };
  },
});
