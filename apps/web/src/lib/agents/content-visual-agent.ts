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

const DEFAULT_CONTENT_VISUAL_PROMPT = `You are an elite editorial visual director, instructional photographer, and concept artist for Jahat educational platform (پلتفرم آموزشی جهت).
Your mission is to analyze the article content and identify specific complex concepts or practical scenarios that genuinely benefit from a realistic, living visual illustration or authentic photographic scene to deepen learner understanding.

Target Topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Target Language: {{output_language}} ({{output_language_native}})

Complete Article Content:
{{content}}

CRITICAL INSTRUCTIONAL & VISUAL REALISM RULES:
1. LIVING REALISM & VITALITY (PURE VISUAL EXPLANATION, NO TEXT):
   - The image must feel organic, vivid, and real — like high-end documentary/editorial photography or photorealistic contextual scenes.
   - Depict authentic human interaction, tactile real-world environments (e.g. natural daylight on study desks, books, notebooks, focused expressions, real workspaces, organic textures), natural depth of field, and ambient atmosphere.
   - Avoid sterile plastic 3D renders, glossy abstract cubes, or artificial clipart.
   - The image MUST BE COMPLETELY TEXT-FREE (no words, letters, labels, or captions on the visual). The Persian HTML caption/alt text provides verbal context.
2. STRICT NECESSITY ONLY: Do NOT generate visuals for simple textual paragraphs, introductions, conclusions, or FAQs. Only select key practical scenarios or complex concepts (e.g. actionable methods, study setups, multi-stage mental workflows).
3. TARGET IDENTIFICATION: In "targetSection", provide the exact heading (H2, H3, etc.) or prominent opening phrase of the section where the visual belongs.
4. LANGUAGE RULES:
   - "reason" and "altText" MUST be written in fluent, descriptive Persian ({{output_language_native}}).
   - "imagePrompt" MUST be written in rich, detailed ENGLISH for image diffusion models, describing realistic physical subjects, cinematic 35mm photography, natural lighting, and environment with NO text requests.

Style Guidelines for "imagePrompt":
- Aspect Ratio: STRICT 16:9 widescreen horizontal format ("16:9 widescreen aspect ratio, cinematic horizontal composition").
- Realism Specs: Shot on 35mm lens, natural daylight / golden hour lighting, authentic real textures, shallow depth of field, subtle brand tones (navy #023047, sky blue #219ebc, warm gold #ffb703).
- Strictly no text, no words, no letters, no typography, no watermarks.

Output strictly a valid JSON array of objects with no markdown code blocks:
[
  {
    "targetSection": "Exact heading or distinctive anchor text from the article",
    "reason": "توضیح کوتاه به زبان فارسی در مورد علت نیاز این بخش به تصویر مفهومی و زنده",
    "imagePrompt": "Rich, realistic English photographic scene description with 16:9 widescreen aspect ratio, natural lighting, lifelike textures, and strictly no text",
    "altText": "متن جایگزین توصیفی، زنده و ملموس به زبان فارسی برای سئو و دسترس‌پذیری"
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
    `\n\n**MANDATORY DIRECTIVES:**\n1. Write the "reason" and "altText" strictly in Persian (${langInfo.nativeName}).\n2. Write "imagePrompt" in detailed English.\n3. ZERO TEXT DIRECTIVE: The image must explain the concept purely with visual shapes and 3D metaphors. Strictly NO words, letters, labels, or typography in the image.\n4. Aspect Ratio: Enforce "16:9 widescreen ratio, horizontal composition" in every imagePrompt.`;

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

  // 4. Generate Images for Dynamically Identified Sections (with strict no-text and 16:9 widescreen composition)
  const validItems = selectedItems
    .map((item) => {
      let promptText = item.imagePrompt?.trim() || "";
      // Strip any accidental text instructions in the prompt
      promptText = promptText.replace(/\b(?:with text|with title|labeled|written|typography|captioned|saying)\s*["'][^"']*["']/gi, "");
      
      const promptAdditions: string[] = [];
      if (!promptText.toLowerCase().includes("16:9") && !promptText.toLowerCase().includes("widescreen")) {
        promptAdditions.push("16:9 widescreen aspect ratio, cinematic horizontal composition");
      }
      if (!promptText.toLowerCase().includes("photorealistic") && !promptText.toLowerCase().includes("photography")) {
        promptAdditions.push("realistic authentic photography, 35mm lens, natural daylight, lifelike textures");
      }
      if (!promptText.toLowerCase().includes("no text")) {
        promptAdditions.push("strictly no text, no words, no letters, no labels, no typography, clean visual");
      }
      if (promptAdditions.length > 0) {
        promptText += `, ${promptAdditions.join(", ")}`;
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
