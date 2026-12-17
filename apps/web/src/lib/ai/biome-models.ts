import { db } from "@/lib/db";
import { fetchProviderModels, type ModelOption } from "@/lib/ai/model-discovery";

export interface BiomeStudioModelsDefaults {
  imageGen: string | null;
  svgGen: string | null;
}

export interface BiomeStudioModelsResponse {
  imageModels: ModelOption[];
  svgModels: ModelOption[];
  defaults: BiomeStudioModelsDefaults;
}

function isImageCapableModel(model: ModelOption): boolean {
  return Boolean(model.capabilities?.imageOutput);
}

function isSvgCapableModel(model: ModelOption): boolean {
  const caps = model.capabilities;
  if (isImageCapableModel(model)) return false;
  if (caps?.webFetch) return false;
  if (caps?.webSearch && !caps?.tools && !caps?.reasoning && !caps?.vision) {
    return false;
  }
  return true;
}

function normalizeDefaultModel(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

/**
 * Discovers active provider models and read-only global routing defaults
 * (`image_gen` and `svg_gen`) for the Admin Biome Studio.
 * Never mutates `db.modelRoutingConfig`.
 */
export async function getBiomeStudioModels(): Promise<BiomeStudioModelsResponse> {
  const [providers, routingConfigs] = await Promise.all([
    db.aIProvider.findMany({ where: { isActive: true } }),
    db.modelRoutingConfig.findMany({
      where: { taskName: { in: ["image_gen", "svg_gen"] } },
      select: { taskName: true, primaryModelName: true },
    }),
  ]);

  const results = await Promise.allSettled(
    providers.map((provider) => fetchProviderModels(provider))
  );

  const deduped = new Map<string, ModelOption>();
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error(
        `[biome-models] Failed to fetch models for ${providers[index]?.name ?? "unknown"}:`,
        result.reason
      );
      return;
    }

    for (const model of result.value) {
      const key = `${model.provider}:${model.value}`;
      deduped.set(key, model);
    }
  });

  const allModels = Array.from(deduped.values());
  const imageModels = allModels.filter(isImageCapableModel);
  const svgModels = allModels.filter(isSvgCapableModel);

  const imageGenConfig = routingConfigs.find((c) => c.taskName === "image_gen");
  const svgGenConfig = routingConfigs.find((c) => c.taskName === "svg_gen");

  return {
    imageModels,
    svgModels,
    defaults: {
      imageGen: normalizeDefaultModel(imageGenConfig?.primaryModelName),
      svgGen: normalizeDefaultModel(svgGenConfig?.primaryModelName),
    },
  };
}
