import { runBlogTask } from '../ai/task-router';

export async function runSeoAuditLoop(draftContent: string, primaryKeyword: string) {
  let currentContent = draftContent;
  let iterations = 0;
  const MAX_ITERATIONS = 3;
  let finalScore = 0;
  let currentJsonLd = '';

  const systemPrompt = `You are an expert SEO auditor and optimizer.
Given a draft blog post and a primary keyword, evaluate it against a 100-point rubric considering:
- Readability
- Search intent
- LSI keyword distribution
- Structured metadata (JSON-LD)

Return a JSON object in this exact format:
{
  "score": number, // 0-100
  "critique": "Detailed feedback on what to improve",
  "jsonLd": "The JSON-LD schema for this article (Article / FAQPage) as a string",
  "optimizedContent": "The rewritten content based on the critique, if score < 88. Otherwise, the original content."
}`;

  while (iterations < MAX_ITERATIONS) {
    const prompt = `Primary Keyword: ${primaryKeyword}\n\nDraft Content:\n${currentContent}`;
    const resultJsonStr = await runBlogTask('seo_audit', prompt, systemPrompt);

    if (!resultJsonStr) {
      break;
    }

    try {
      // Remove any markdown formatting if present
      const cleanJson = resultJsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
      const result = JSON.parse(cleanJson);

      finalScore = result.score;
      currentJsonLd = result.jsonLd || '';

      if (finalScore >= 88) {
        currentContent = result.optimizedContent || currentContent;
        break;
      }

      currentContent = result.optimizedContent || currentContent;
    } catch (e) {
      console.error("Failed to parse SEO audit result:", e);
      // Try to extract content with regex as fallback or just break
      break;
    }

    iterations++;
  }

  return {
    refinedContent: currentContent,
    finalScore: finalScore,
    jsonLd: currentJsonLd
  };
}
