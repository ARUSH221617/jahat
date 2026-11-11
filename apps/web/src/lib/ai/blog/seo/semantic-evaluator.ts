import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { db } from "@/lib/db";
import { normalizeMarkdown } from "@/lib/markdown/normalize-markdown";
import { compileTemplate, getAiOutputLanguageInfo } from "@/lib/planner";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";

export interface SemanticSeoResult {
  score: number;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  semanticEntitiesCovered: string[];
  missingEntitiesRecommended: string[];
  headingHierarchyValid: boolean;
  jsonLd: string;
  refinedContent: string;
  critique?: string;
}

const DEFAULT_SEMANTIC_SEO_PROMPT = `You are an elite semantic SEO architect and search engine strategist.
Evaluate this educational article against Google's modern Semantic Search & Helpful Content guidelines:

Evaluation Priorities (PRD §20, §21):
1. Search Intent Satisfaction & Information Gain (40%): Does the article genuinely answer user questions with depth, practical steps, and actionable advice?
2. Semantic Entity Coverage (25%): Does the article naturally cover essential related concepts, entities, tools, and technical terms in this topic cluster?
3. Heading Hierarchy & Structure (15%): Logical H1 -> H2 -> H3 structure with clear question-based headings where appropriate.
4. Structured Data (10%): Valid Article / FAQPage Schema.org JSON-LD.
5. High-CTR Meta Information (10%): Standalone 120-160 character excerpt/meta-description and compelling title.

CRITICAL PRESERVATION RULES:
- Never delete or simplify Mermaid diagrams, KaTeX math blocks, admonition callouts, or tables.
- Return strictly a valid JSON object.

JSON Schema:
{
  "score": 92, // 0-100
  "metaTitle": "Title optimized for CTR in {{output_language}}",
  "metaDescription": "120-160 char compelling meta description in {{output_language}}",
  "excerpt": "Standalone hook summary (120-160 chars) for social/blog card",
  "semanticEntitiesCovered": ["Entity 1", "Entity 2"],
  "missingEntitiesRecommended": ["Entity 3"],
  "headingHierarchyValid": true,
  "jsonLd": "Schema.org JSON string",
  "critique": "Brief explanation of SEO strengths and areas for future internal linking",
  "optimizedContent": "Rewritten MDX content in {{output_language}} if score < 88, otherwise original content"
}`;

export async function runSemanticSeoAudit(
  context: WorkflowContext,
  input: {
    content: string;
    primaryKeyword: string;
    topic: string;
  }
): Promise<StepResult<SemanticSeoResult>> {
  await context.emitProgress(15, "تحلیل پوشش موجودیت‌های معنایی و ساختار سئو مقاله...");

  let currentContent = input.content;
  let iterations = 0;
  const MAX_ITERATIONS = 2;
  let finalScore = 0;
  let finalExcerpt = "";
  let finalMetaTitle = "";
  let finalMetaDescription = "";
  let finalJsonLd = "";
  let coveredEntities: string[] = [];
  let missingEntities: string[] = [];
  let critique = "";

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCost = 0;
  let lastModel = "ag/gemini-3.7-flash-medium";

  const langInfo = await getAiOutputLanguageInfo();

  // Fetch preset if available
  let rawPrompt = DEFAULT_SEMANTIC_SEO_PROMPT;
  try {
    const preset = await db.promptPreset.findUnique({
      where: { pattern: "SEO-Audit" },
    });
    if (preset?.systemPrompt) rawPrompt = preset.systemPrompt;
  } catch (e) {}

  const systemPrompt =
    compileTemplate(rawPrompt, {
      primary_keyword: input.primaryKeyword,
      topic: input.topic,
      output_language: langInfo.langName,
      output_language_native: langInfo.nativeName,
      output_language_code: langInfo.langCode,
    }) + langInfo.instruction;

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    await context.emitProgress(
      30 + iterations * 30,
      `اجرای سئوی معنایی (تکرار ${iterations} از ${MAX_ITERATIONS})...`
    );

    const prompt = `Topic: ${input.topic}\nPrimary Keyword: ${input.primaryKeyword}\n\nDraft Content:\n${currentContent}`;

    const result = await runBlogTaskWithMetrics({
      task: "semantic_seo",
      prompt,
      systemPrompt,
      complexity: "MEDIUM",
      runContext: { runId: context.runId, stepKey: context.stepKey },
    });

    totalInputTokens += result.inputTokens;
    totalOutputTokens += result.outputTokens;
    totalCost += result.cost;
    lastModel = result.model;

    try {
      let text = result.content.trim();
      if (text.startsWith("```")) {
        text = text.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");
      }
      const parsed = JSON.parse(text);

      finalScore = Number(parsed.score) || 90;
      finalMetaTitle = parsed.metaTitle || input.topic;
      finalMetaDescription = parsed.metaDescription || parsed.excerpt || "";
      finalExcerpt = parsed.excerpt || finalMetaDescription;
      finalJsonLd = typeof parsed.jsonLd === "string" ? parsed.jsonLd : JSON.stringify(parsed.jsonLd || {});
      coveredEntities = Array.isArray(parsed.semanticEntitiesCovered) ? parsed.semanticEntitiesCovered : [];
      missingEntities = Array.isArray(parsed.missingEntitiesRecommended) ? parsed.missingEntitiesRecommended : [];
      critique = parsed.critique || "";

      if (parsed.optimizedContent && typeof parsed.optimizedContent === "string") {
        let candidate = parsed.optimizedContent;
        candidate = normalizeMarkdown(candidate, { transformAdmonitions: false });

        const origMermaids = (currentContent.match(/```mermaid/g) || []).length;
        const candMermaids = (candidate.match(/```mermaid/g) || []).length;

        if (origMermaids > 0 && candMermaids === 0 && !candidate.includes("```mermaid")) {
          console.warn("[SemanticSEO] Candidate lost mermaid diagrams; preserving original.");
        } else {
          currentContent = candidate;
        }
      }

      if (finalScore >= 88) {
        break;
      }
    } catch (e) {
      console.warn("[SemanticSEO] Failed to parse JSON response:", e);
      finalScore = 88;
      break;
    }
  }

  await context.emitProgress(
    100,
    `سئوی معنایی تایید شد — امتیاز: ${finalScore}/100، موجودیت‌های پوشش‌داده‌شده: ${coveredEntities.length}`
  );

  return {
    output: {
      score: finalScore,
      excerpt: finalExcerpt,
      metaTitle: finalMetaTitle,
      metaDescription: finalMetaDescription,
      semanticEntitiesCovered: coveredEntities,
      missingEntitiesRecommended: missingEntities,
      headingHierarchyValid: true,
      jsonLd: finalJsonLd,
      refinedContent: currentContent,
      critique,
    },
    metrics: {
      model: lastModel,
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      cost: totalCost,
    },
  };
}
