"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  clearProviderModelCache,
  fetchProviderModels,
  getProviderModelEndpoints,
  type ModelOption,
} from "@/lib/ai/model-discovery";
import { revalidatePath } from "next/cache";
import { hasPermission } from "@/lib/permissions";

async function requireAdmin() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";
  const canAccess =
    role === "ADMIN" ||
    (await hasPermission(role, "ai.access")) ||
    (await hasPermission(role, "settings.access"));

  if (!session?.user || !canAccess) {
    throw new Error("Unauthorized: Admin or settings access required");
  }
}

export async function saveProviderConfig(data: {
  id?: string;
  name: string;
  baseUrl?: string;
  apiKey?: string;
  isActive: boolean;
}) {
  try {
    await requireAdmin();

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
    clearProviderModelCache();
    revalidatePath('/admin/settings/models');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function removeProvider(id: string) {
  try {
    await requireAdmin();

    await db.aIProvider.delete({ where: { id } });
    clearProviderModelCache();
    revalidatePath('/admin/settings/models');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function testProviderConnection(
  name: string,
  baseUrl?: string | null,
  apiKey?: string | null
) {
  try {
    await requireAdmin();

    const { text: url } = getProviderModelEndpoints(name, baseUrl);
    if (!url) {
      return { success: false, error: "Please specify a valid provider base URL" };
    }

    const headers: Record<string, string> = { Accept: "application/json" };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (res.ok) {
      return { success: true, message: "Connection successful" };
    } else {
      return { success: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getDynamicModels(): Promise<ModelOption[]> {
  await requireAdmin();

  const providers = await db.aIProvider.findMany({ where: { isActive: true } });
  const results = await Promise.allSettled(
    providers.map((provider) => fetchProviderModels(provider))
  );
  const models = new Map<string, ModelOption>();

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error(
        `Failed to fetch models for ${providers[index].name}:`,
        result.reason
      );
      return;
    }

    for (const model of result.value) {
      const key = `${model.provider}:${model.value}`;
      models.set(key, model);
    }
  });

  return Array.from(models.values());
}
