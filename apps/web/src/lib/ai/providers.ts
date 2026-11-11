import { createOpenAI } from "@ai-sdk/openai";
import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from "ai";
import { isTestEnvironment } from "../constants";
import { db } from "@/lib/db";
import { ChatSDKError } from "@/lib/errors";
import { getSetting } from "@/lib/settings";

/**
 * SSE Parser to assemble streamed chunks when a non-streaming API call receives text/event-stream
 */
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
    } catch (e) {
      // Ignore non-JSON SSE lines
    }
  }

  // Construct standard OpenAI non-streaming JSON response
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

async function createOpenAICompatibleClient(baseURL: string, apiKey: string) {
  return createOpenAI({
    baseURL: baseURL.replace(/\/+$/, ""),
    apiKey: apiKey || "dummy",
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
        } catch (error) {
          console.error("AI provider fetch interceptor failed to parse body", error);
        }
      }

      const res = await fetch(url, modifiedOptions);

      // Handle gateway proxies that return text/event-stream even for standard requests
      const contentType = res.headers.get("content-type") || "";
      if (!isStreamingRequest && contentType.includes("text/event-stream")) {
        const sseText = await res.text();
        const assembledJson = assembleSSEStreamToJSON(sseText);

        return new Response(JSON.stringify(assembledJson), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
          },
        });
      }

      return res;
    },
  });
}

async function getProviderSource() {
  // 1. Fetch active AI Provider from AIProvider table (managed in /admin/settings/models)
  const dbProviders = await db.aIProvider.findMany({ where: { isActive: true } });
  if (dbProviders && dbProviders.length > 0) {
    const activeProvider =
      dbProviders.find((p) => p.name.toLowerCase().includes("9router")) ||
      dbProviders.find((p) => p.name.toLowerCase().includes("liara")) ||
      dbProviders.find((p) => p.name.toLowerCase().includes("openrouter")) ||
      dbProviders.find((p) => p.name.toLowerCase().includes("openai")) ||
      dbProviders[0];

    const baseURL = activeProvider.baseUrl ? activeProvider.baseUrl.trim().replace(/\/+$/, "") : "";
    if (!baseURL) {
      throw new Error(`Active provider '${activeProvider.name}' has no baseUrl configured in /admin/settings/models.`);
    }

    const apiKey = activeProvider.apiKey ? activeProvider.apiKey.trim() : "";
    return createOpenAICompatibleClient(baseURL, apiKey);
  }

  // 2. Fallback to settings table if configured
  const openrouterKey = (await getSetting("openrouterApiKey")) || (await getSetting("OPENROUTER_API_KEY"));
  const openaiKey = (await getSetting("openaiApiKey")) || (await getSetting("OPENAI_API_KEY"));

  if (openrouterKey) {
    return createOpenAICompatibleClient("https://openrouter.ai/api/v1", openrouterKey);
  }

  if (openaiKey) {
    return createOpenAICompatibleClient("https://api.openai.com/v1", openaiKey);
  }

  throw new Error("No active AI provider configured in DB. Please configure one in /admin/settings/models.");
}

export const getMyProvider = async (selectedChatModel?: string) => {
  if (isTestEnvironment) {
    const { artifactModel, chatModel, reasoningModel, titleModel } = await import("./models.mock");
    return customProvider({
      languageModels: {
        "agent": chatModel,
        "reasoning": reasoningModel,
        "title-model": titleModel,
        "artifact-model": artifactModel,
        ...(selectedChatModel ? { [selectedChatModel]: chatModel } : {}),
      },
    });
  }

  // First check if there is a ModelRoutingConfig for "chat"
  const chatRoutingConfig = await db.modelRoutingConfig.findUnique({
    where: { taskName: "chat" },
  });

  const settings = await db.setting.findMany();
  const settingsMap = settings.reduce((acc, curr) => {
    acc[curr.key] = curr.value;
    return acc;
  }, {} as Record<string, string>);

  const configuredChatModel = chatRoutingConfig?.primaryModelName || settingsMap["agentModel"];
  if (!configuredChatModel) {
    throw new Error("No chat model configured in DB. Please configure task 'chat' in /admin/settings/models.");
  }

  const agentModel = configuredChatModel;
  const reasoningModel = settingsMap["reasoningModel"] || agentModel;
  const titleModel = settingsMap["titleModel"] || agentModel;
  const artifactModel = settingsMap["artifactModel"] || agentModel;

  const providerSource = await getProviderSource();

  const languageModels: Record<string, any> = {
    "agent": providerSource.chat(agentModel),
    "reasoning": wrapLanguageModel({
      model: providerSource.chat(reasoningModel),
      middleware: extractReasoningMiddleware({ tagName: "think" }),
    }),
    "title-model": providerSource.chat(titleModel),
    "artifact-model": providerSource.chat(artifactModel),
  };

  if (selectedChatModel && !languageModels[selectedChatModel]) {
    languageModels[selectedChatModel] = providerSource.chat(selectedChatModel);
  }

  if (chatRoutingConfig?.fallbackModels && Array.isArray(chatRoutingConfig.fallbackModels)) {
    for (const fb of chatRoutingConfig.fallbackModels) {
      if (fb && !languageModels[fb]) {
        languageModels[fb] = providerSource.chat(fb);
      }
    }
  }

  return customProvider({
    languageModels,
  });
};
