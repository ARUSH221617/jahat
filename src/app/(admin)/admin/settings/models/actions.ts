"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function saveProviderConfig(data: {
  id?: string;
  name: string;
  baseUrl?: string;
  apiKey?: string;
  isActive: boolean;
}) {
  try {
    if (data.id) {
      await db.aIProvider.update({
        where: { id: data.id },
        data: {
          name: data.name,
          baseUrl: data.baseUrl,
          apiKey: data.apiKey,
          isActive: data.isActive,
        },
      });
    } else {
      await db.aIProvider.upsert({
        where: { name: data.name },
        update: {
          baseUrl: data.baseUrl,
          apiKey: data.apiKey,
          isActive: data.isActive,
        },
        create: {
          name: data.name,
          baseUrl: data.baseUrl,
          apiKey: data.apiKey,
          isActive: data.isActive,
        },
      });
    }
    revalidatePath('/admin/settings/models');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function removeProvider(id: string) {
  try {
    await db.aIProvider.delete({ where: { id } });
    revalidatePath('/admin/settings/models');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function testProviderConnection(name: string, baseUrl?: string | null, apiKey?: string | null) {
  // Simple mock test connection logic based on known APIs
  try {
    let url = baseUrl;
    let headers: Record<string, string> = {};

    if (!url) {
      if (name.toLowerCase().includes('openai')) url = 'https://api.openai.com/v1/models';
      else if (name.toLowerCase().includes('openrouter')) url = 'https://openrouter.ai/api/v1/models';
      else if (name.toLowerCase().includes('9router')) url = 'https://9router.ai/v1/models';
      else if (name.toLowerCase().includes('google')) {
         // Google API test logic is different, returning true if api key exists for mock
         if (apiKey) return { success: true, message: 'Connection successful (Mocked for Google)' };
         else return { success: false, error: 'API Key missing' };
      } else {
         return { success: false, error: 'Unknown provider, please specify a base URL' };
      }
    }

    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const res = await fetch(url, { headers });

    if (res.ok) {
      return { success: true, message: 'Connection successful' };
    } else {
      return { success: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }

  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export interface ModelCapabilities {
  vision?: boolean;
  pdf?: boolean;
  audioInput?: boolean;
  videoInput?: boolean;
  imageOutput?: boolean;
  audioOutput?: boolean;
  search?: boolean;
  tools?: boolean;
  reasoning?: boolean;
  thinkingFormat?: string | null;
  thinkingCanDisable?: boolean;
  thinkingRange?: { min: number; max: number } | null;
  contextWindow?: number;
  maxOutput?: number;
}

export interface ModelOption {
  value: string;
  label: string;
  provider: string;
  capabilities?: ModelCapabilities;
}

const KNOWN_IMAGE_MODELS: ModelOption[] = [
  {
    value: "ag/gemini-3.1-flash-image",
    label: "9Router / ag/gemini-3.1-flash-image",
    provider: "9Router",
    capabilities: { imageOutput: true, vision: true, tools: false }
  },
  {
    value: "ag/imagen-3",
    label: "9Router / ag/imagen-3",
    provider: "9Router",
    capabilities: { imageOutput: true, vision: false, tools: false }
  },
  {
    value: "ag/flux-1-schnell",
    label: "9Router / ag/flux-1-schnell",
    provider: "9Router",
    capabilities: { imageOutput: true, vision: false, tools: false }
  },
  {
    value: "ag/dall-e-3",
    label: "9Router / ag/dall-e-3",
    provider: "9Router",
    capabilities: { imageOutput: true, vision: false, tools: false }
  },
  {
    value: "dall-e-3",
    label: "OpenAI / dall-e-3",
    provider: "OpenAI",
    capabilities: { imageOutput: true, vision: false, tools: false }
  },
  {
    value: "dall-e-2",
    label: "OpenAI / dall-e-2",
    provider: "OpenAI",
    capabilities: { imageOutput: true, vision: false, tools: false }
  },
  {
    value: "black-forest-labs/flux-1-schnell",
    label: "OpenRouter / flux-1-schnell",
    provider: "OpenRouter",
    capabilities: { imageOutput: true, vision: false, tools: false }
  },
  {
    value: "black-forest-labs/flux-1-dev",
    label: "OpenRouter / flux-1-dev",
    provider: "OpenRouter",
    capabilities: { imageOutput: true, vision: false, tools: false }
  }
];

export async function getDynamicModels(): Promise<ModelOption[]> {
  const providers = await db.aIProvider.findMany({ where: { isActive: true } });

  let models: ModelOption[] = [...KNOWN_IMAGE_MODELS];

  for (const provider of providers) {
     try {
        const testRes = await testProviderConnection(provider.name, provider.baseUrl, provider.apiKey);
        if (testRes.success) {
           let url = provider.baseUrl;
           if (!url) {
             if (provider.name.toLowerCase().includes('openai')) url = 'https://api.openai.com/v1/models';
             else if (provider.name.toLowerCase().includes('openrouter')) url = 'https://openrouter.ai/api/v1/models';
             else if (provider.name.toLowerCase().includes('9router')) url = 'https://9router.ai/v1/models';
           }

           if (url) {
             const res = await fetch(url, { headers: provider.apiKey ? { 'Authorization': `Bearer ${provider.apiKey}` } : {} });
             if (res.ok) {
                const data = await res.json();
                if (data.data && Array.isArray(data.data)) {
                   data.data.forEach((m: any) => {
                      models.push({
                         value: m.id,
                         label: `${provider.name} / ${m.id}`,
                         provider: provider.name,
                         capabilities: m.capabilities ?? undefined,
                      });
                   });
                }
             }
           } else if (provider.name.toLowerCase().includes('google')) {
              models.push({
                value: 'gemini-3.6-flash',
                label: 'Google / gemini-3.6-flash',
                provider: 'Google',
                capabilities: { reasoning: true, tools: true, contextWindow: 1048576 }
              });
              models.push({
                value: 'gemini-3.1-pro',
                label: 'Google / gemini-3.1-pro',
                provider: 'Google',
                capabilities: { reasoning: true, tools: true, contextWindow: 1048576 }
              });
           }
        }
     } catch (e) {
        console.error("Failed to fetch models for", provider.name, e);
     }
  }

  // Deduplicate
  return models.filter((v, i, a) => a.findIndex(t => (t.value === v.value)) === i);
}
