import { runBlogTask } from "@/lib/ai/task-router";
import { db } from "@/lib/db";
import { compileTemplate, getAiOutputLanguageInfo } from "@/lib/planner";

export interface SectionImageSelection {
  targetSection: string; // The exact heading text (H2, H3, etc.) or distinct anchor paragraph/line in the section
  imagePrompt: string;
  altText?: string;
  reason?: string;
}

export interface EnhanceContentVisualOptions {
  content: string;
  topic: string;
  primaryKeyword: string;
}

export interface EnhanceContentVisualResult {
  enhancedContent: string;
  insertedCount: number;
  selectedSections: string[];
}

const DEFAULT_CONTENT_VISUAL_PROMPT = `You are an elite visual strategist, instructional designer, and art director for Jahat technical and educational publications.
Your mission is to analyze the complete article content and dynamically identify which specific sections or conceptual topics genuinely demand a visual diagram, infographic, flowchart, or conceptual illustration to aid reader comprehension.

Target Topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Target Language: {{output_language}} ({{output_language_native}})

Complete Article Content:
{{content}}

CRITICAL SELECTION & RESTRAINT RULES:
1. STRICT NECESSITY ONLY: Do NOT create visuals for every heading or paragraph. Only select a section if visual representation adds genuine instructional value (e.g. complex architectural concepts, multi-step workflows, comparative models, abstract data flows).
2. DO NOT create decorative, generic, or redundant visuals for simple textual explanations, introductions, conclusions, or FAQs.
3. QUALITY OVER QUANTITY: Let the content dictate the needs naturally. If an article only has 1 or 2 complex points, select only those. If a short article requires no visual, return an empty array [].
4. TARGET IDENTIFICATION: In "targetSection", provide the exact heading (H2, H3, etc.) or prominent opening sentence of the section where the visual must be placed.

Style Guidelines for "imagePrompt":
- Aspect Ratio & Composition: STRICT 16:9 widescreen horizontal format (e.g. "16:9 widescreen layout, horizontal composition"). NEVER request square (1:1) or vertical (9:16) aspect ratios.
- Jahat Brand Color Palette: Deep Blue (#023047), Sky Cyan (#219ebc), Amber Gold (#ffb703)
- Style: Ultra-clean modern 3D isometric or vector technical diagram, high contrast, clean minimalist background, no distorted text or illegible typography.
- Language: ALWAYS write "imagePrompt" in detailed ENGLISH so image generation models understand it accurately. Include "16:9 widescreen ratio" in every prompt.

Output strictly a valid JSON array of objects with no markdown code blocks:
[
  {
    "targetSection": "Exact heading or distinctive anchor text from the article",
    "reason": "Clear justification in {{output_language}} of why this specific section critically needs a visual diagram",
    "imagePrompt": "Detailed English image generation prompt following Jahat style guidelines with 16:9 widescreen aspect ratio (MUST be in English)",
    "altText": "Descriptive alt text in {{output_language}} for SEO and accessibility"
  }
]`;

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Content Visual Enhancer Agent
 * Dynamically detects which sections critically require visual illustrations,
 * generates images strictly for necessary concepts, and injects them under their respective sections.
 */
export async function runContentVisualEnhancer({
  content,
  topic,
  primaryKeyword,
}: EnhanceContentVisualOptions): Promise<EnhanceContentVisualResult> {
  if (!content || !content.trim()) {
    return { enhancedContent: content, insertedCount: 0, selectedSections: [] };
  }

  // 1. Load Custom Preset from Database if configured
  let systemPrompt = DEFAULT_CONTENT_VISUAL_PROMPT;
  try {
    const preset = await db.promptPreset.findUnique({
      where: { pattern: "Content-Visual-Enhancer" },
    });
    if (preset?.systemPrompt?.trim()) {
      systemPrompt = preset.systemPrompt.trim();
    }
  } catch (e) {
    console.warn("Failed to query Content-Visual-Enhancer preset, using default fallback:", e);
  }

  // 2. Load configured AI Output Language and compile prompt
  const langInfo = await getAiOutputLanguageInfo();

  const compiledPrompt =
    compileTemplate(systemPrompt, {
      topic,
      primary_keyword: primaryKeyword,
      content,
      output_language: langInfo.langName,
      output_language_native: langInfo.nativeName,
      output_language_code: langInfo.langCode,
    }) +
    `\n\n**CRITICAL INSTRUCTIONS:**\n1. Write the "reason" and "altText" in ${langInfo.langName} (${langInfo.nativeName}).\n2. Write "imagePrompt" strictly in ENGLISH for AI image diffusion models.\n3. Every "imagePrompt" MUST enforce a 16:9 widescreen horizontal aspect ratio (include "16:9 widescreen ratio, horizontal composition").`;

  // 3. Run LLM Agent to dynamically detect sections needing visuals and craft prompts
  let selectedItems: SectionImageSelection[] = [];
  try {
    const rawResult = await runBlogTask("content_visual_enhancer", compiledPrompt);
    if (rawResult) {
      let cleanJson = rawResult.trim();
      if (cleanJson.startsWith("```")) {
        cleanJson = cleanJson
          .replace(/^```(?:json)?\s*\n?/i, "")
          .replace(/\n?```\s*$/i, "")
          .trim();
      }
      const parsed = JSON.parse(cleanJson);
      if (Array.isArray(parsed)) {
        selectedItems = parsed;
      } else if (parsed && Array.isArray(parsed.selections)) {
        selectedItems = parsed.selections;
      }
    }
  } catch (error) {
    console.warn("[ContentVisualEnhancer] LLM dynamic section detection failed:", error);
    return { enhancedContent: content, insertedCount: 0, selectedSections: [] };
  }

  if (!selectedItems || selectedItems.length === 0) {
    return { enhancedContent: content, insertedCount: 0, selectedSections: [] };
  }

  // 4. Generate Images for Dynamically Identified Sections (in parallel for efficiency with 16:9 aspect ratio)
  const validItems = selectedItems
    .map((item) => {
      let promptText = item.imagePrompt?.trim() || "";
      if (promptText && !promptText.toLowerCase().includes("16:9") && !promptText.toLowerCase().includes("widescreen")) {
        promptText += ", 16:9 widescreen aspect ratio, horizontal composition";
      }
      return {
        target: (item.targetSection || (item as any).h2 || (item as any).section || "").trim(),
        imagePrompt: promptText,
        altText: (item.altText?.trim() || item.targetSection || "").trim(),
      };
    })
    .filter((item) => item.target && item.imagePrompt);

  const imageResults = await Promise.allSettled(
    validItems.map(async (item) => {
      const imageUrl = await runBlogTask("image_gen", item.imagePrompt);
      if (!imageUrl) throw new Error("Image generation returned empty URL");
      return {
        targetSection: item.target,
        imageUrl,
        altText: item.altText,
      };
    })
  );

  const successfulImages: Array<{ targetSection: string; imageUrl: string; altText: string }> = [];
  for (const res of imageResults) {
    if (res.status === "fulfilled" && res.value) {
      successfulImages.push(res.value);
    } else if (res.status === "rejected") {
      console.warn("[ContentVisualEnhancer] Image generation failed for a section:", res.reason);
    }
  }

  if (successfulImages.length === 0) {
    return { enhancedContent: content, insertedCount: 0, selectedSections: [] };
  }

  // 5. In-Content Insertion Logic
  let modifiedContent = content;
  const insertedSections: string[] = [];

  for (const item of successfulImages) {
    const cleanTargetText = item.targetSection.replace(/[#*`_\[\]()]/g, "").trim();
    const safeAlt = escapeHtmlAttr(item.altText);
    const figureHtml = `\n\n<figure class="my-6 text-center">\n  <img src="${item.imageUrl}" alt="${safeAlt}" class="rounded-xl mx-auto shadow-md max-h-96 w-full object-cover" />\n  <figcaption class="text-xs text-muted-foreground mt-2">${safeAlt}</figcaption>\n</figure>\n`;

    // Attempt 1: Match Markdown Heading (#, ##, ###, ####)
    const mdRegex = new RegExp(`(^#{1,6}\\s+.*${escapeRegExp(cleanTargetText)}.*$)`, "im");
    const match = modifiedContent.match(mdRegex);
    if (match) {
      modifiedContent = modifiedContent.replace(mdRegex, () => `${match[0]}${figureHtml}`);
      insertedSections.push(item.targetSection);
      continue;
    }

    // Attempt 2: Match HTML Heading (<h1>, <h2>, <h3>, <h4>)
    const htmlRegex = new RegExp(`(<h[1-6][^>]*>.*${escapeRegExp(cleanTargetText)}.*<\\/h[1-6]>)`, "im");
    const htmlMatch = modifiedContent.match(htmlRegex);
    if (htmlMatch) {
      modifiedContent = modifiedContent.replace(htmlRegex, () => `${htmlMatch[0]}${figureHtml}`);
      insertedSections.push(item.targetSection);
      continue;
    }

    // Attempt 3: Match Exact Target Paragraph or Anchor Text
    if (modifiedContent.includes(item.targetSection)) {
      modifiedContent = modifiedContent.replace(item.targetSection, () => `${item.targetSection}${figureHtml}`);
      insertedSections.push(item.targetSection);
    }
  }

  return {
    enhancedContent: modifiedContent,
    insertedCount: insertedSections.length,
    selectedSections: insertedSections,
  };
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
