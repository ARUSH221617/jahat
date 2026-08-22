import OpenAI from "openai";
import { db } from "@/lib/db";
import { generateImage } from "./generate-image";
import { emitWorkflowEvent } from "./blog/orchestrator/events";

export type TaskType =
  | "agentic_planner"
  | "lightweight_outline"
  | "content_expansion"
  | "seo_audit"
  | "content_visual_enhancer"
  | "image_gen"
  | "search_intent"
  | "cannibalization"
  | "research"
  | "fact_verification"
  | "quality_evaluation"
  | "semantic_seo"
  | "entity_extraction"
  | "smart_mention"
  | "content_refresh"
  | "prompt_evaluation"
  | "web_search"
  | "web_fetch";

export type ComplexityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

const DEFAULT_TASK_MODEL_MAP: Record<TaskType, string> = {
  agentic_planner: "ag/gemini-3.7-flash-medium",
  lightweight_outline: "aval/deepseek-v4-flash",
  content_expansion: "ag/gemini-3.1-pro",
  seo_audit: "ag/gemini-3.7-flash-medium",
  content_visual_enhancer: "ag/gemini-3.7-flash-medium",
  image_gen: "ag/gemini-3.1-flash-image",
  search_intent: "ag/gemini-3.7-flash-medium",
  cannibalization: "aval/deepseek-v4-flash",
  research: "ag/gemini-3.1-pro",
  fact_verification: "ag/gemini-3.1-pro",
  quality_evaluation: "ag/gemini-3.1-pro",
  semantic_seo: "ag/gemini-3.7-flash-medium",
  entity_extraction: "aval/deepseek-v4-flash",
  smart_mention: "ag/gemini-3.7-flash-medium",
  content_refresh: "ag/gemini-3.7-flash-medium",
  prompt_evaluation: "ag/gemini-3.1-pro",
  web_search: "exa/search",
  web_fetch: "exa/fetch",
};

// Approximate pricing per 1M tokens in USD
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "ag/gemini-3.7-flash-medium": { input: 0.15, output: 0.6 },
  "aval/deepseek-v4-flash": { input: 0.14, output: 0.28 },
  "ag/gemini-3.1-pro": { input: 1.25, output: 5.0 },
  "ag/gemini-3.1-flash-image": { input: 0.2, output: 1.0 },
  default: { input: 0.5, output: 1.5 },
};

export function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING[model] || MODEL_PRICING.default;
  const cost = (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

import { getSetting } from "@/lib/settings";

function assembleSSEStreamToJSON(sseText: string): any {
  const lines = sseText.split("\n");
  let content = "";
  let reasoningContent = "";
  let role = "assistant";
  let lastId = "";
  let model = "";
  let created = 0;
  let usage = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || !line.startsWith("data:")) continue;
    const dataStr = line.replace(/^data:\s*/, "");
    if (dataStr === "[DONE]") continue;

    try {
      const parsed = JSON.parse(dataStr);
      lastId = parsed.id || lastId;
      model = parsed.model || model;
      created = parsed.created || created;
      if (parsed.usage) usage = parsed.usage;

      const delta = parsed.choices?.[0]?.delta;
      if (delta) {
        if (delta.role) role = delta.role;
        if (delta.content) content += delta.content;
        if (delta.reasoning_content) reasoningContent += delta.reasoning_content;
      }
    } catch (e) {}
  }

  return {
    id: lastId || "chatcmpl-assembled",
    object: "chat.completion",
    created: created || Math.floor(Date.now() / 1000),
    model: model || "model",
    choices: [
      {
        index: 0,
        message: {
          role,
          content,
          reasoning_content: reasoningContent || undefined,
        },
        finish_reason: "stop",
      },
    ],
    usage: usage || {
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
    },
  };
}

export async function getClientAndModel(task: TaskType, complexity?: ComplexityLevel) {
  // Fetch routing config from DB
  const routingConfig = await db.modelRoutingConfig.findUnique({
    where: { taskName: task },
  });

  let primaryModel = routingConfig?.primaryModelName || DEFAULT_TASK_MODEL_MAP[task] || "ag/gemini-3.7-flash-medium";
  let fallbackModels = routingConfig?.fallbackModels || [];

  // Parse config JSON if present (effort, enableThinking, complexityModelMap, etc.)
  let extraConfig: any = {};
  if (routingConfig?.config) {
    try {
      extraConfig =
        typeof routingConfig.config === "string"
          ? JSON.parse(routingConfig.config)
          : routingConfig.config;
    } catch (e) {}
  }

  // If complexity-based override is defined in config (PRD §35)
  if (complexity && extraConfig?.complexityModelMap?.[complexity]) {
    primaryModel = extraConfig.complexityModelMap[complexity];
  } else if (complexity === "CRITICAL" && !primaryModel.includes("pro")) {
    primaryModel = "ag/gemini-3.1-pro";
  }

  const modelCandidates = [primaryModel, ...fallbackModels];

  // Fetch active AI provider from DB
  const providers = await db.aIProvider.findMany({ where: { isActive: true } });
  const activeProvider =
    providers.find((p) => p.name.toLowerCase().includes("9router")) ||
    providers.find((p) => p.name.toLowerCase().includes("liara")) ||
    providers.find((p) => p.name.toLowerCase().includes("openrouter")) ||
    providers.find((p) => p.name.toLowerCase().includes("openai")) ||
    providers[0];

  let baseURL = activeProvider?.baseUrl
    ? activeProvider.baseUrl.replace(/\/+$/, "")
    : process.env.NINEROUTER_BASE_URL;

  let apiKey = activeProvider?.apiKey || process.env.NINEROUTER_API_KEY;

  if (!baseURL && !apiKey) {
    const openrouterKey =
      (await getSetting("openrouterApiKey")) ||
      (await getSetting("OPENROUTER_API_KEY")) ||
      process.env.OPENROUTER_API_KEY;
    if (openrouterKey) {
      baseURL = "https://openrouter.ai/api/v1";
      apiKey = openrouterKey;
    } else {
      const openaiKey =
        (await getSetting("openaiApiKey")) ||
        (await getSetting("OPENAI_API_KEY")) ||
        process.env.OPENAI_API_KEY;
      if (openaiKey) {
        baseURL = "https://api.openai.com/v1";
        apiKey = openaiKey;
      }
    }
  }

  baseURL = baseURL || "http://ai-router.jahatedu.ir/v1";
  apiKey = apiKey || "dummy";

  const client = new OpenAI({
    baseURL,
    apiKey,
    fetch: async (url, options) => {
      let modifiedOptions = options;
      if (options && options.body) {
        try {
          const body = JSON.parse(options.body as string);
          if (body.messages) {
            body.messages = body.messages.map((m: any) => {
              if (m.role === "developer") return { ...m, role: "system" };
              return m;
            });
            modifiedOptions = {
              ...options,
              body: JSON.stringify(body),
            };
          }
        } catch (error) {}
      }

      const res = await fetch(url, modifiedOptions);

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream")) {
        const text = await res.text();
        const assembled = assembleSSEStreamToJSON(text);
        return new Response(JSON.stringify(assembled), {
          status: res.status,
          headers: {
            "content-type": "application/json",
          },
        });
      }

      return res;
    },
  });

  return { client, modelCandidates, extraConfig };
}

export interface RunBlogTaskOptions {
  task: TaskType;
  prompt: string;
  systemPrompt?: string;
  complexity?: ComplexityLevel;
  runContext?: {
    runId: string;
    stepKey: string;
  };
  temperature?: number;
}

export interface TaskExecutionResult {
  content: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
}

export async function runBlogTaskWithMetrics(
  options: RunBlogTaskOptions
): Promise<TaskExecutionResult> {
  const { task, prompt, systemPrompt, complexity, runContext, temperature } = options;

  if (task === "image_gen") {
    const imageUrl = await generateImage({
      prompt,
      n: 1,
      size: "1792x1024",
      quality: "standard",
      outputFormat: "png",
    });
    return {
      content: imageUrl,
      model: "ag/gemini-3.1-flash-image",
      inputTokens: 100,
      outputTokens: 100,
      cost: 0.02, // approx fixed image cost
    };
  }

  const { client, modelCandidates, extraConfig } = await getClientAndModel(task, complexity);

  let lastError: any = null;
  let candidateIndex = 0;

  for (const model of modelCandidates) {
    try {
      if (candidateIndex > 0 && runContext) {
        await emitWorkflowEvent({
          runId: runContext.runId,
          stepKey: runContext.stepKey,
          type: "MODEL_FALLBACK",
          message: `تغییر مدل به ${model} به دلیل خطای مدل قبلی`,
          metadata: { previousError: lastError?.message, fallbackModel: model },
        });
      }

      const extraBody: Record<string, any> = {};
      if (extraConfig?.effort) extraBody.reasoning_effort = extraConfig.effort;
      if (extraConfig?.enableThinking !== undefined)
        extraBody.enable_thinking = extraConfig.enableThinking;

      const defaultTemp =
        task === "agentic_planner" ||
        task === "seo_audit" ||
        task === "fact_verification" ||
        task === "search_intent" ||
        task === "cannibalization" ||
        task === "quality_evaluation"
          ? 0.2
          : 0.7;

      const completion = await client.chat.completions.create({
        model,
        messages: [
          ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
          { role: "user", content: prompt },
        ],
        temperature: temperature !== undefined ? temperature : defaultTemp,
        ...extraBody,
      });

      const content = completion.choices[0]?.message?.content || "";
      const inputTokens = completion.usage?.prompt_tokens || Math.round(prompt.length / 3);
      const outputTokens = completion.usage?.completion_tokens || Math.round(content.length / 3);
      const cost = estimateCost(model, inputTokens, outputTokens);

      return {
        content,
        model,
        inputTokens,
        outputTokens,
        cost,
      };
    } catch (err: any) {
      console.warn(`[runBlogTask] Task '${task}' model '${model}' failed:`, err.message);
      lastError = err;
      candidateIndex++;
    }
  }

  throw new Error(
    `All models failed for task '${task}': ${lastError?.message || "Unknown error"}`
  );
}

/**
 * Backward-compatible helper that returns content directly
 */
export async function runBlogTask(
  task: TaskType,
  prompt: string,
  systemPrompt?: string,
  complexity?: ComplexityLevel
): Promise<string> {
  const res = await runBlogTaskWithMetrics({ task, prompt, systemPrompt, complexity });
  return res.content;
}
