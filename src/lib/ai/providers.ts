import { createOpenAI } from "@ai-sdk/openai";
import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from "ai";
import { isTestEnvironment } from "../constants";
import { db } from "@/lib/db";
import { ChatSDKError } from "@/lib/errors";

const openrouter = createOpenAI({
  baseURL: process.env.OPENROUTER_API_BASE_URL ?? "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY ?? "",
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

const openai = createOpenAI({
  baseURL: process.env.OPENAI_API_BASE_URL ?? "https://api.openai.com/v1",
  apiKey: process.env.OPENAI_API_KEY ?? "",
});

function getProviderSource() {
  const providerKey = (process.env.AI_PROVIDER || "openrouter").toLowerCase();

  if (providerKey === "openai") {
    if (!process.env.OPENAI_API_KEY) {
      if (process.env.OPENROUTER_API_KEY) return openrouter;
      throw new ChatSDKError("bad_request:api", "OPENAI_API_KEY or OPENROUTER_API_KEY must be configured.");
    }
    return openai;
  }

  if (providerKey === "openrouter") {
    if (!process.env.OPENROUTER_API_KEY) {
      if (process.env.OPENAI_API_KEY) return openai;
      throw new ChatSDKError("bad_request:api", "OPENROUTER_API_KEY or OPENAI_API_KEY must be configured.");
    }
    return openrouter;
  }

  if (process.env.OPENROUTER_API_KEY) return openrouter;
  if (process.env.OPENAI_API_KEY) return openai;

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

  const settings = await db.setting.findMany();
  const settingsMap = settings.reduce((acc, curr) => {
    acc[curr.key] = curr.value;
    return acc;
  }, {} as Record<string, string>);

  const defaultModel = "openai/gpt-oss-20b:free";
  const agentModel = settingsMap["agentModel"] || defaultModel;
  const reasoningModel = settingsMap["reasoningModel"] || defaultModel;
  const titleModel = settingsMap["titleModel"] || agentModel;
  const artifactModel = settingsMap["artifactModel"] || agentModel;

  const providerSource = getProviderSource();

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
