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

async function createOpenRouterClient() {
  const apiKey = (await getSetting("OPENROUTER_API_KEY")) || "";
  const baseURL = process.env.OPENROUTER_API_BASE_URL ?? "https://openrouter.ai/api/v1";

  return createOpenAI({
    baseURL,
    apiKey,
    fetch: async (url, options) => {
      if (options && options.body) {
        try {
          const body = JSON.parse(options.body as string);
          if (body.messages) {
            body.messages = body.messages.map((m: any) => {
              if (m.role === "developer") return { ...m, role: "system" };
              return m;
            });
            options.body = JSON.stringify(body);
          }
        } catch (error) {
          console.error("OpenRouter fetch interceptor failed to parse body", error);
        }
      }
      return fetch(url, options);
    },
  });
}

function createOpenAIClient() {
  return createOpenAI({
    baseURL: process.env.OPENAI_API_BASE_URL ?? "https://api.openai.com/v1",
    apiKey: process.env.OPENAI_API_KEY ?? "",
  });
}

async function getProviderSource() {
  const providerKey = (process.env.AI_PROVIDER || "openrouter").toLowerCase();
  const openrouterKey = await getSetting("OPENROUTER_API_KEY");
  const openaiKey = process.env.OPENAI_API_KEY;

  if (providerKey === "openai") {
    if (!openaiKey) {
      if (openrouterKey) return createOpenRouterClient();
      throw new ChatSDKError("bad_request:api", "OPENAI_API_KEY or OPENROUTER_API_KEY must be configured.");
    }
    return createOpenAIClient();
  }

  if (providerKey === "openrouter") {
    if (!openrouterKey) {
      if (openaiKey) return createOpenAIClient();
      throw new ChatSDKError("bad_request:api", "OPENROUTER_API_KEY or OPENAI_API_KEY must be configured.");
    }
    return createOpenRouterClient();
  }

  if (openrouterKey) return createOpenRouterClient();
  if (openaiKey) return createOpenAIClient();

  throw new ChatSDKError("bad_request:api", "No AI provider API key is configured.");
}

export const getMyProvider = async () => {
  if (isTestEnvironment) {
    const { artifactModel, chatModel, reasoningModel, titleModel } = await import("./models.mock");
    return customProvider({
      languageModels: {
        "agent": chatModel,
        "reasoning": reasoningModel,
        "title-model": titleModel,
        "artifact-model": artifactModel,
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

  const defaultModel = "openai/gpt-oss-20b:free";
  const configuredChatModel = chatRoutingConfig?.primaryModelName || settingsMap["agentModel"] || defaultModel;
  const agentModel = configuredChatModel;
  const reasoningModel = settingsMap["reasoningModel"] || defaultModel;
  const titleModel = settingsMap["titleModel"] || agentModel;
  const artifactModel = settingsMap["artifactModel"] || agentModel;

  const providerSource = await getProviderSource();

  return customProvider({
    languageModels: {
      "agent": providerSource.chat(agentModel),
      "reasoning": wrapLanguageModel({
        model: providerSource.chat(reasoningModel),
        middleware: extractReasoningMiddleware({ tagName: "think" }),
      }),
      "title-model": providerSource.chat(titleModel),
      "artifact-model": providerSource.chat(artifactModel),
    },
  });
};
