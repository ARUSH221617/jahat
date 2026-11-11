import OpenAI from "openai";
import { db } from "@/lib/db";
import { generateImage } from "./generate-image";
import { emitWorkflowEvent } from "./blog/orchestrator/events";

export type TaskType =
  | "chat"
  | "svg_gen"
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
  // 1. Fetch routing config from DB for this task
  const routingConfig = await db.modelRoutingConfig.findUnique({
    where: { taskName: task },
  });

  const defaultModelForTask = task === "svg_gen" ? "ag/gemini-3.8-flash" : "";
  const resolvedPrimary = routingConfig?.primaryModelName?.trim() || defaultModelForTask;

  if (!resolvedPrimary) {
    throw new Error(
      `No model configured for task '${task}'. Please configure primary model in Admin Settings (/admin/settings/models).`
    );
  }

  let primaryModel = resolvedPrimary;
  const fallbackModels = (routingConfig?.fallbackModels || []).filter(
    (m) => typeof m === "string" && m.trim().length > 0
  );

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

  // If complexity-based override is defined in config
  if (complexity && extraConfig?.complexityModelMap?.[complexity]) {
    primaryModel = extraConfig.complexityModelMap[complexity];
  }

  const modelCandidates = [primaryModel, ...fallbackModels];

  // 2. Fetch active AI provider from DB
  const providers = await db.aIProvider.findMany({ where: { isActive: true } });
  if (!providers || providers.length === 0) {
    throw new Error(
      "No active AI provider configured in DB. Please enable an active provider in /admin/settings/models."
    );
  }

  const activeProvider =
    providers.find((p) => p.name.toLowerCase().includes("9router")) ||
    providers.find((p) => p.name.toLowerCase().includes("liara")) ||
    providers.find((p) => p.name.toLowerCase().includes("openrouter")) ||
    providers.find((p) => p.name.toLowerCase().includes("openai")) ||
    providers[0];

  const baseURL = activeProvider?.baseUrl
    ? activeProvider.baseUrl.trim().replace(/\/+$/, "")
    : "";

  if (!baseURL) {
    throw new Error(
      `Active AI provider '${activeProvider.name}' has no base URL configured in /admin/settings/models.`
    );
  }

  const apiKey = activeProvider?.apiKey ? activeProvider.apiKey.trim() : "";

  const client = new OpenAI({
    baseURL,
    apiKey: apiKey || "unspecified",
    fetch: async (url, options) => {
      let modifiedOptions = options;
      let isStreamingRequest = false;
      if (options && options.body) {
        try {
          const body = JSON.parse(options.body as string);
          if (body.stream) {
            isStreamingRequest = true;
          }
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
      if (!isStreamingRequest && contentType.includes("text/event-stream")) {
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
      size: "16:9",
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
