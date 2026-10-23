export interface ModelCapabilities {
  vision?: boolean;
  pdf?: boolean;
  audioInput?: boolean;
  videoInput?: boolean;
  imageOutput?: boolean;
  audioOutput?: boolean;
  search?: boolean;
  webSearch?: boolean;
  webFetch?: boolean;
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

export interface ProviderModelEndpoints {
  text: string | null;
  image: string | null;
  web: string | null;
}

interface ProviderModelConfig {
  name: string;
  baseUrl?: string | null;
  apiKey?: string | null;
}

type RawModel = Record<string, unknown>;

const DEFAULT_PROVIDER_BASE_URLS: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
  liara: "https://ai.liara.ir/api/v1",
  "9router": "http://localhost:20128/v1",
};

function providerKey(name: string): string | null {
  const normalized = name.toLowerCase();

  if (normalized.includes("9router")) return "9router";
  if (normalized.includes("liara")) return "liara";
  if (normalized.includes("openrouter")) return "openrouter";
  if (normalized.includes("openai")) return "openai";

  return null;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function getProviderModelEndpoints(
  name: string,
  baseUrl?: string | null
): ProviderModelEndpoints {
  const key = providerKey(name);
  const configuredUrl = baseUrl?.trim();
  const base = normalizeBaseUrl(
    configuredUrl || (key ? DEFAULT_PROVIDER_BASE_URLS[key] : "")
  );

  if (!base) {
    return { text: null, image: null, web: null };
  }

  const text = base.endsWith("/models")
    ? base
    : base.endsWith("/models/image")
      ? base.slice(0, -"/image".length)
      : base.endsWith("/models/web")
        ? base.slice(0, -"/web".length)
        : `${base}/models`;

  return {
    text,
    image: key === "9router" ? `${text}/image` : null,
    web: key === "9router" ? `${text}/web` : null,
  };
}

function readBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function normalizeCapabilities(
  raw: RawModel,
  imageOutput: boolean
): ModelCapabilities {
  const rawCapabilities =
    raw.capabilities && typeof raw.capabilities === "object"
      ? (raw.capabilities as RawModel)
      : {};
  const inputModalities = Array.isArray(raw.input_modalities)
    ? raw.input_modalities
    : Array.isArray(rawCapabilities.input_modalities)
      ? rawCapabilities.input_modalities
      : [];

  return {
    vision:
      readBoolean(rawCapabilities.vision) ?? inputModalities.includes("image"),
    pdf: readBoolean(rawCapabilities.pdf),
    audioInput:
      readBoolean(rawCapabilities.audioInput) ??
      readBoolean(rawCapabilities.audio_input) ??
      inputModalities.includes("audio"),
    videoInput:
      readBoolean(rawCapabilities.videoInput) ??
      readBoolean(rawCapabilities.video_input) ??
      inputModalities.includes("video"),
    imageOutput,
    audioOutput:
      readBoolean(rawCapabilities.audioOutput) ??
      readBoolean(rawCapabilities.audio_output),
    search: readBoolean(rawCapabilities.search),
    webSearch: false,
    webFetch: false,
    tools:
      readBoolean(rawCapabilities.tools) ??
      readBoolean(rawCapabilities.tool_calling),
    reasoning: readBoolean(rawCapabilities.reasoning),
    thinkingFormat:
      typeof rawCapabilities.thinkingFormat === "string"
        ? rawCapabilities.thinkingFormat
        : typeof rawCapabilities.thinking_format === "string"
          ? rawCapabilities.thinking_format
          : undefined,
    thinkingCanDisable:
      readBoolean(rawCapabilities.thinkingCanDisable) ??
      readBoolean(rawCapabilities.thinking_can_disable),
    contextWindow:
      readNumber(rawCapabilities.contextWindow) ??
      readNumber(rawCapabilities.context_window) ??
      readNumber(raw.context_window),
    maxOutput:
      readNumber(rawCapabilities.maxOutput) ??
      readNumber(rawCapabilities.max_output) ??
      readNumber(raw.max_output),
  };
}

function extractModels(payload: unknown): RawModel[] {
  if (Array.isArray(payload)) return payload as RawModel[];
  if (!payload || typeof payload !== "object") return [];

  const record = payload as RawModel;
  if (Array.isArray(record.data)) return record.data as RawModel[];
  if (Array.isArray(record.models)) return record.models as RawModel[];

  return [];
}

function toModelOptions(
  payload: unknown,
  provider: string,
  imageOutput: boolean
): ModelOption[] {
  return extractModels(payload).flatMap((raw) => {
    const id = raw.id ?? raw.name ?? raw.model;
    if (typeof id !== "string" || !id.trim()) return [];

    const value = id.trim();
    const isImage =
      imageOutput ||
      value.toLowerCase().includes("image") ||
      value.toLowerCase().includes("gpt-image");

    return [{
      value,
      label: `${provider} / ${value}`,
      provider,
      capabilities: normalizeCapabilities(raw, isImage),
    }];
  });
}

function toWebModelOptions(
  payload: unknown,
  provider: string
): ModelOption[] {
  return extractModels(payload).flatMap((raw) => {
    const id = raw.id ?? raw.name ?? raw.model;
    if (typeof id !== "string" || !id.trim()) return [];

    const value = id.trim();
    const kind = typeof raw.kind === "string" ? raw.kind : "";
    const isSearch = kind === "webSearch" || value.endsWith("/search") || value.includes("search");
    const isFetch = kind === "webFetch" || value.endsWith("/fetch") || value.includes("fetch");

    return [{
      value,
      label: `${provider} / ${value}`,
      provider,
      capabilities: {
        webSearch: isSearch,
        webFetch: isFetch,
      },
    }];
  });
}

interface CachedProviderModels {
  timestamp: number;
  data: ModelOption[];
}

const MODEL_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes cache
const providerModelCache = new Map<string, CachedProviderModels>();

export function clearProviderModelCache(name?: string) {
  if (name) {
    for (const key of providerModelCache.keys()) {
      if (key.startsWith(`${name.toLowerCase()}:`)) {
        providerModelCache.delete(key);
      }
    }
  } else {
    providerModelCache.clear();
  }
}

async function fetchCatalog(
  url: string,
  headers: Record<string, string>
): Promise<unknown> {
  const response = await fetch(url, {
    headers,
    next: { revalidate: 600 },
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function fetchProviderModels(
  config: ProviderModelConfig,
  options?: { forceRefresh?: boolean }
): Promise<ModelOption[]> {
  const { name, baseUrl, apiKey } = config;
  const cacheKey = `${name.toLowerCase()}:${baseUrl || ""}:${apiKey ? apiKey.slice(-6) : ""}`;

  if (!options?.forceRefresh) {
    const cached = providerModelCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < MODEL_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const endpoints = getProviderModelEndpoints(name, baseUrl);
  if (!endpoints.text) return [];

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const [textResult, imageResult, webResult] = await Promise.allSettled([
    fetchCatalog(endpoints.text, headers),
    endpoints.image
      ? fetchCatalog(endpoints.image, headers)
      : Promise.resolve(null),
    endpoints.web
      ? fetchCatalog(endpoints.web, headers)
      : Promise.resolve(null),
  ]);

  if (textResult.status === "rejected") {
    throw textResult.reason;
  }

  const textModels = toModelOptions(textResult.value, name, false);
  const imageModels =
    imageResult.status === "fulfilled" && imageResult.value
      ? toModelOptions(imageResult.value, name, true)
      : [];
  const webModels =
    webResult.status === "fulfilled" && webResult.value
      ? toWebModelOptions(webResult.value, name)
      : [];

  const models = new Map<string, ModelOption>();
  for (const model of [...textModels, ...imageModels, ...webModels]) {
    models.set(model.value, model);
  }

  const result = Array.from(models.values()).sort((a, b) =>
    a.label.localeCompare(b.label)
  );

  providerModelCache.set(cacheKey, {
    timestamp: Date.now(),
    data: result,
  });

  return result;
}
