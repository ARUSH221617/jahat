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

export async function getDynamicModels() {
  const providers = await db.aIProvider.findMany({ where: { isActive: true } });

  let models: { value: string, label: string }[] = [];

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
                      models.push({ value: m.id, label: `${provider.name} / ${m.id}` });
                   });
                }
             }
           } else if (provider.name.toLowerCase().includes('google')) {
              models.push({ value: 'gemini-3.6-flash', label: 'Google / gemini-3.6-flash' });
              models.push({ value: 'gemini-3.1-pro', label: 'Google / gemini-3.1-pro' });
           }
        }
     } catch (e) {
        console.error("Failed to fetch models for", provider.name, e);
     }
  }

  // Deduplicate
  return models.filter((v, i, a) => a.findIndex(t => (t.value === v.value)) === i);
}
