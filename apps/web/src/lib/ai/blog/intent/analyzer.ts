import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";

export type SearchIntentType =
  | "INFORMATIONAL"
  | "TUTORIAL"
  | "COMMERCIAL_INVESTIGATION"
  | "TRANSACTIONAL"
  | "NAVIGATIONAL"
  | "COMPARISON"
  | "DEFINITION"
  | "TROUBLESHOOTING"
  | "FRESHNESS";

export interface SearchIntentResult {
  primaryIntent: SearchIntentType;
  secondaryIntent?: SearchIntentType;
  journeyStage: "awareness" | "consideration" | "decision" | "retention";
  confidence: number;
  recommendedAngle: string;
  targetAudiencePainPoints: string[];
}

export async function analyzeSearchIntent(
  context: WorkflowContext,
  input: { topic: string; primaryKeyword: string; language?: string }
): Promise<StepResult<SearchIntentResult>> {
  await context.emitProgress(20, "تحلیل روان‌شناختی و هدف کاربر از جستجوی کلمه کلیدی...");

  const prompt = `Analyze the search intent, user journey stage, and audience expectations for this blog topic:

Topic: ${input.topic}
Primary Keyword: ${input.primaryKeyword}
Language: ${input.language || "Persian"}

Classify into one primary intent from: [INFORMATIONAL, TUTORIAL, COMMERCIAL_INVESTIGATION, TRANSACTIONAL, NAVIGATIONAL, COMPARISON, DEFINITION, TROUBLESHOOTING, FRESHNESS].
Classify journeyStage from: [awareness, consideration, decision, retention].

Respond strictly with a JSON object in this format:
{
  "primaryIntent": "TUTORIAL",
  "secondaryIntent": "INFORMATIONAL",
  "journeyStage": "consideration",
  "confidence": 0.95,
  "recommendedAngle": "راهنمای عملی قدم‌به‌قدم با مثال‌های کاربردی",
  "targetAudiencePainPoints": ["سردرگمی در شروع", "نبود منابع منسجم فارسی"]
}`;

  await context.emitProgress(60, "دریافت و اعتبارسنجی تحلیل قصد جستجو از مدل هوش مصنوعی...");

  const result = await runBlogTaskWithMetrics({
    task: "search_intent",
    prompt,
    runContext: { runId: context.runId, stepKey: context.stepKey },
  });

  let parsed: SearchIntentResult;
  try {
    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    parsed = jsonMatch
      ? JSON.parse(jsonMatch[0])
      : {
          primaryIntent: "INFORMATIONAL",
          journeyStage: "awareness",
          confidence: 0.8,
          recommendedAngle: "راهنمای جامع و آموزشی",
          targetAudiencePainPoints: [],
        };
  } catch (e) {
    parsed = {
      primaryIntent: "INFORMATIONAL",
      journeyStage: "awareness",
      confidence: 0.8,
      recommendedAngle: "راهنمای جامع و آموزشی",
      targetAudiencePainPoints: [],
    };
  }

  await context.emitProgress(
    100,
    `قصد جستجو تعیین شد: ${parsed.primaryIntent} (مرحله: ${parsed.journeyStage})`
  );

  return {
    output: parsed,
    metrics: {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
    },
  };
}
