import { runBlogTask } from '../ai/task-router';
import { db } from '../db';
import { normalizeMarkdown } from '../markdown/normalize-markdown';
import { compileTemplate, getAiOutputLanguageInfo } from '../planner';

const DEFAULT_SEO_SYSTEM_PROMPT = `You are an expert SEO auditor, technical copywriter, and meta-content strategist for Jahat.
Given a draft blog post and a primary keyword, evaluate it against a 100-point rubric considering:
- Readability, grammar, and natural fluency in the target language ({{output_language}})
- Search intent & title relevance
- LSI keyword distribution & heading hierarchy (H1, H2, H3)
- Compelling hook excerpt for search engine results and social previews (120-160 characters) in {{output_language}}
- Structured metadata (JSON-LD Article / FAQPage)

CRITICAL PRESERVATION & SAFETY RULES:
1. Zero Modification of Widgets: You MUST preserve all \`\`\`mermaid diagrams, \`\`\`math blocks, :::tip/:::note/:::warning callouts, and GFM markdown tables verbatim. NEVER delete, simplify, un-fence, or corrupt them.
2. No Backslash Escaping: Do NOT backslash-escape brackets (\\[, \\]), colons (\\:::), underscores (\\_), or equals (\\=).
3. JSON-LD output must be valid Schema.org JSON string without markdown code fences.
4. Excerpt: Generate a standalone, compelling, high-CTR excerpt in {{output_language}} summarizing the core value of the article (between 120 and 160 characters). Do NOT simply cut the first sentence.

Return a JSON object in this exact format:
{
  "score": number, // 0-100
  "excerpt": "Compelling 120-160 character summary in {{output_language}} for SEO meta description and post card",
  "critique": "Detailed feedback on what to improve in {{output_language}}",
  "jsonLd": "The JSON-LD schema for this article (Article / FAQPage) as a string",
  "optimizedContent": "The rewritten content in {{output_language}} based on the critique, if score < 88. Otherwise, the original content."
}`;

function cleanJsonResponse(raw: string): string {
  let text = raw.trim();
  // Strip outer markdown code block if present (```json ... ``` or ``` ...)
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');
  }
  return text.trim();
}

export async function runSeoAuditLoop(draftContent: string, primaryKeyword: string) {
  let currentContent = draftContent;
  let iterations = 0;
  const MAX_ITERATIONS = 3;
  let finalScore = 0;
  let currentJsonLd = '';
  let finalExcerpt = '';

  const langInfo = await getAiOutputLanguageInfo();

  // Check if custom preset is configured in database
  const customPreset = await db.promptPreset.findUnique({
    where: { pattern: "SEO-Audit" },
  });

  const rawSystemPrompt = customPreset?.systemPrompt || DEFAULT_SEO_SYSTEM_PROMPT;
  const systemPrompt =
    compileTemplate(rawSystemPrompt, {
      primary_keyword: primaryKeyword,
      output_language: langInfo.langName,
      output_language_native: langInfo.nativeName,
      output_language_code: langInfo.langCode,
    }) + langInfo.instruction;

  while (iterations < MAX_ITERATIONS) {
    const prompt = `Primary Keyword: ${primaryKeyword}\n\nDraft Content:\n${currentContent}`;
    const resultJsonStr = await runBlogTask('seo_audit', prompt, systemPrompt);

    if (!resultJsonStr) {
      break;
    }

    try {
      const cleanJson = cleanJsonResponse(resultJsonStr);
      const result = JSON.parse(cleanJson);

      finalScore = result.score;
      currentJsonLd = result.jsonLd || '';
      if (result.excerpt && typeof result.excerpt === 'string' && result.excerpt.trim().length > 20) {
        finalExcerpt = result.excerpt.trim();
      }

      if (result.optimizedContent) {
        let candidateContent = result.optimizedContent;

        // Verify that optimized content didn't drop critical widgets compared to currentContent
        const currentMermaidCount = (currentContent.match(/```mermaid/g) || []).length;
        const candidateMermaidCount = (candidateContent.match(/```mermaid/g) || []).length;

        // If candidate lost mermaid fences, heal it with normalizeMarkdown
        candidateContent = normalizeMarkdown(candidateContent, { transformAdmonitions: false });

        if (currentMermaidCount > 0 && candidateMermaidCount === 0 && !candidateContent.includes('```mermaid')) {
          // LLM stripped mermaid diagrams; retain currentContent to preserve rich widgets
          console.warn("SEO agent stripped diagrams; keeping existing rich content.");
        } else {
          currentContent = candidateContent;
        }
      }

      if (finalScore >= 88) {
        break;
      }
    } catch (e) {
      console.error("Failed to parse SEO audit result:", e);
      break;
    }

    iterations++;
  }

  return {
    refinedContent: currentContent,
    finalScore: finalScore,
    jsonLd: currentJsonLd,
    excerpt: finalExcerpt,
  };
}
