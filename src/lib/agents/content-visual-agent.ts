import { runBlogTask } from "@/lib/ai/task-router";
import { db } from "@/lib/db";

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

Complete Article Content:
{{content}}

CRITICAL SELECTION & RESTRAINT RULES:
1. STRICT NECESSITY ONLY: Do NOT create visuals for every heading or paragraph. Only select a section if visual representation adds genuine instructional value (e.g. complex architectural concepts, multi-step workflows, comparative models, abstract data flows).
2. DO NOT create decorative, generic, or redundant visuals for simple textual explanations, introductions, conclusions, or FAQs.
3. QUALITY OVER QUANTITY: Let the content dictate the needs naturally. If an article only has 1 or 2 complex points, select only those. If a short article requires no visual, return an empty array [].
4. TARGET IDENTIFICATION: In "targetSection", provide the exact heading (H2, H3, etc.) or prominent opening sentence of the section where the visual must be placed.

Style Guidelines for "imagePrompt":
- Jahat Brand Color Palette: Deep Blue (#023047), Sky Cyan (#219ebc), Amber Gold (#ffb703)
- Style: Ultra-clean modern 3D isometric or vector technical diagram, high contrast, clean minimalist background, no distorted text or illegible typography.

Output strictly a valid JSON array of objects with no markdown code blocks:
[
  {
    "targetSection": "Exact heading or distinctive anchor text from the article",
    "reason": "Clear justification of why this specific section critically needs a visual diagram",
    "imagePrompt": "Detailed English image generation prompt following Jahat style guidelines",
    "altText": "Descriptive Persian alt text for SEO and accessibility"
  }
]`;

export function compileTemplate(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    result = result.replace(regex, () => value ?? "");
  }
  return result;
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

  // 2. Compile prompt with all content and variables
  const compiledPrompt = compileTemplate(systemPrompt, {
    topic,
    primary_keyword: primaryKeyword,
    content,
  });

  // 3. Run LLM Agent to dynamically detect sections needing visuals and craft prompts
  let selectedItems: SectionImageSelection[] = [];
  try {
    const rawResult = await runBlogTask("content_visual_enhancer", compiledPrompt);
    if (rawResult) {
      const cleanJson = rawResult
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();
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

  // 4. Generate Images for Dynamically Identified Sections
  const successfulImages: Array<{ targetSection: string; imageUrl: string; altText: string }> = [];

  for (const item of selectedItems) {
    const target = item.targetSection || (item as any).h2 || (item as any).section;
    if (!target || !item.imagePrompt) continue;
    try {
      const imageUrl = await runBlogTask("image_gen", item.imagePrompt);
      if (imageUrl) {
        successfulImages.push({
          targetSection: target.trim(),
          imageUrl,
          altText: item.altText?.trim() || target.trim(),
        });
      }
    } catch (imgError) {
      console.warn(`[ContentVisualEnhancer] Image generation failed for section "${target}":`, imgError);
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
    const figureHtml = `\n\n<figure class="my-6 text-center">\n  <img src="${item.imageUrl}" alt="${item.altText}" class="rounded-xl mx-auto shadow-md max-h-96 w-full object-cover" />\n  <figcaption class="text-xs text-muted-foreground mt-2">${item.altText}</figcaption>\n</figure>\n`;

    // Attempt 1: Match Markdown Heading (#, ##, ###, ####)
    const mdRegex = new RegExp(`(^#{1,6}\\s+.*${escapeRegExp(cleanTargetText)}.*$)`, "gim");
    if (mdRegex.test(modifiedContent)) {
      modifiedContent = modifiedContent.replace(mdRegex, `$1${figureHtml}`);
      insertedSections.push(item.targetSection);
      continue;
    }

    // Attempt 2: Match HTML Heading (<h1>, <h2>, <h3>, <h4>)
    const htmlRegex = new RegExp(`(<h[1-6][^>]*>.*${escapeRegExp(cleanTargetText)}.*<\\/h[1-6]>)`, "gim");
    if (htmlRegex.test(modifiedContent)) {
      modifiedContent = modifiedContent.replace(htmlRegex, `$1${figureHtml}`);
      insertedSections.push(item.targetSection);
      continue;
    }

    // Attempt 3: Match Exact Target Paragraph or Anchor Text
    if (modifiedContent.includes(item.targetSection)) {
      modifiedContent = modifiedContent.replace(item.targetSection, `${item.targetSection}${figureHtml}`);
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
