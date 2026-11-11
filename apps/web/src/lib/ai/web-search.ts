import { db } from "@/lib/db";

export interface SearchResultItem {
  title: string;
  url: string;
  displayUrl?: string;
  snippet: string;
  position?: number;
  score?: number | null;
  publishedAt?: string | null;
  faviconUrl?: string | null;
  content?: string | null;
  metadata?: Record<string, any>;
  citation?: {
    provider?: string;
    retrieved_at?: string;
    rank?: number;
  };
}

export interface SearchResponse {
  provider: string;
  query: string;
  results: SearchResultItem[];
  answer?: string | null;
  usage?: {
    queries_used?: number;
    search_cost_usd?: number;
  };
  metrics?: {
    response_time_ms?: number;
    upstream_latency_ms?: number;
    total_results_available?: number;
  };
  errors?: any[];
}

export interface WebFetchResponse {
  provider: string;
  url: string;
  title?: string;
  content: {
    format: string;
    text: string;
    length: number;
  };
  metadata?: Record<string, any>;
  usage?: {
    fetch_cost_usd?: number;
  };
  metrics?: {
    response_time_ms?: number;
    upstream_latency_ms?: number;
  };
}

export interface SearchOptions {
  query: string;
  model?: string;
  maxResults?: number;
  searchType?: "web" | "news";
  country?: string;
  language?: string;
  domainFilter?: string[];
}

export interface WebFetchOptions {
  url: string;
  model?: string;
  format?: "markdown" | "text" | "html";
  maxCharacters?: number;
}

/**
 * Normalizes a model identifier for 9Router search or fetch endpoints.
 * E.g., "exa/search" -> "exa", "firecrawl/fetch" -> "firecrawl", "9router / exa" -> "exa".
 */
export function normalize9RouterModel(modelName: string): string {
  let clean = modelName.trim();
  const slashIdx = clean.indexOf(" / ");
  if (slashIdx !== -1) {
    clean = clean.slice(slashIdx + 3).trim();
  }
  clean = clean.replace(/\/(search|fetch)$/i, "");
  return clean;
}

/**
 * Retrieves base URL and API key from active database AIProvider or environment.
 */
export async function get9RouterConfig(): Promise<{ baseUrl: string; apiKey: string }> {
  const providers = await db.aIProvider.findMany({ where: { isActive: true } });
  if (!providers || providers.length === 0) {
    throw new Error("No active AI provider configured in DB for web search/fetch. Please configure in /admin/settings/models.");
  }
  const activeProvider =
    providers.find((p) => p.name.toLowerCase().includes("9router")) ||
    providers.find((p) => p.baseUrl && p.baseUrl.includes("ai-router")) ||
    providers[0];

  const baseUrl = (activeProvider?.baseUrl || "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new Error(`Active AI provider '${activeProvider.name}' has no base URL configured.`);
  }

  const apiKey = (activeProvider?.apiKey || "").trim();
  return { baseUrl, apiKey };
}

/**
 * Executes a web search using 9Router /v1/search endpoint.
 */
export async function search9Router(options: SearchOptions): Promise<SearchResponse> {
  const { baseUrl, apiKey } = await get9RouterConfig();

  // Determine candidate models strictly from DB configuration
  let modelCandidates: string[] = [];

  if (options.model) {
    modelCandidates.push(options.model);
  } else {
    const routingConfig = await db.modelRoutingConfig.findUnique({
      where: { taskName: "web_search" },
    });
    if (routingConfig?.primaryModelName?.trim()) {
      modelCandidates.push(routingConfig.primaryModelName.trim());
    }
    if (Array.isArray(routingConfig?.fallbackModels)) {
      modelCandidates.push(...routingConfig.fallbackModels.filter((m) => typeof m === "string" && m.trim().length > 0));
    }
  }

  if (modelCandidates.length === 0) {
    throw new Error("No web_search model configured in DB. Please configure task 'web_search' in /admin/settings/models.");
  }

  console.log(`[AI Search] Starting search for query: "${options.query}" | Candidate models: ${modelCandidates.join(", ")}`);

  let lastError: any = null;

  for (const rawModel of modelCandidates) {
    const model = normalize9RouterModel(rawModel);
    const startTime = Date.now();
    try {
      const payload: Record<string, any> = {
        model,
        query: options.query,
        max_results: options.maxResults ?? 5,
        search_type: options.searchType ?? "web",
      };

      if (options.country) payload.country = options.country;
      if (options.language) payload.language = options.language;
      if (options.domainFilter && options.domainFilter.length > 0) {
        payload.domain_filter = options.domainFilter;
      }

      console.log(`[AI Search] POST ${baseUrl}/search -> model: "${model}", query: "${options.query}", max_results: ${payload.max_results}`);

      const response = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });

      const duration = Date.now() - startTime;

      if (!response.ok) {
        const errText = await response.text();
        console.warn(`[AI Search] HTTP ${response.status} (${duration}ms) from model "${model}": ${errText}`);
        throw new Error(`HTTP ${response.status}: ${errText}`);
      }

      const data = (await response.json()) as SearchResponse;
      const resultCount = Array.isArray(data.results) ? data.results.length : 0;
      console.log(`[AI Search] Success (${duration}ms) with model "${model}": found ${resultCount} results`);

      if (data && Array.isArray(data.results)) {
        data.results.forEach((r, i) => {
          console.log(`[AI Search Result #${i + 1}] Title: "${r.title}" | URL: ${r.url}`);
        });

        return {
          provider: data.provider || model,
          query: data.query || options.query,
          results: data.results.map((r, idx) => ({
            title: r.title || `نتیجه جستجو ${idx + 1}`,
            url: r.url,
            displayUrl: r.displayUrl || (r.url ? new URL(r.url).hostname : ""),
            snippet: r.snippet || "",
            position: r.position ?? idx + 1,
            score: r.score ?? null,
            publishedAt: r.publishedAt ?? null,
            faviconUrl: r.faviconUrl ?? null,
            content: r.content ?? null,
            metadata: r.metadata,
            citation: r.citation,
          })),
          answer: data.answer,
          usage: data.usage,
          metrics: data.metrics,
          errors: data.errors,
        };
      }
    } catch (err: any) {
      console.warn(`[AI Search] Search attempt with model "${model}" failed:`, err.message);
      lastError = err;
    }
  }

  console.error(`[AI Search] All search providers failed for query: "${options.query}"`, lastError);
  return {
    provider: "fallback",
    query: options.query,
    results: [],
    errors: [lastError?.message || "Search failed"],
  };
}

/**
 * Fetches and parses a web page into markdown or text using 9Router /v1/web/fetch endpoint.
 */
export async function fetch9RouterWeb(options: WebFetchOptions): Promise<WebFetchResponse | null> {
  const { baseUrl, apiKey } = await get9RouterConfig();

  // Determine candidate models strictly from DB configuration
  let modelCandidates: string[] = [];

  if (options.model) {
    modelCandidates.push(options.model);
  } else {
    const routingConfig = await db.modelRoutingConfig.findUnique({
      where: { taskName: "web_fetch" },
    });
    if (routingConfig?.primaryModelName?.trim()) {
      modelCandidates.push(routingConfig.primaryModelName.trim());
    }
    if (Array.isArray(routingConfig?.fallbackModels)) {
      modelCandidates.push(...routingConfig.fallbackModels.filter((m) => typeof m === "string" && m.trim().length > 0));
    }
  }

  if (modelCandidates.length === 0) {
    throw new Error("No web_fetch model configured in DB. Please configure task 'web_fetch' in /admin/settings/models.");
  }

  console.log(`[AI WebFetch] Starting fetch for URL: "${options.url}" | Candidate models: ${modelCandidates.join(", ")}`);

  for (const rawModel of modelCandidates) {
    const model = normalize9RouterModel(rawModel);
    const startTime = Date.now();
    try {
      const payload: Record<string, any> = {
        model,
        url: options.url,
        format: options.format ?? "markdown",
        max_characters: options.maxCharacters ?? 0,
      };

      console.log(`[AI WebFetch] POST ${baseUrl}/web/fetch -> model: "${model}", url: "${options.url}", format: "${payload.format}"`);

      const response = await fetch(`${baseUrl}/web/fetch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20_000),
      });

      const duration = Date.now() - startTime;

      if (!response.ok) {
        const errText = await response.text();
        console.warn(`[AI WebFetch] HTTP ${response.status} (${duration}ms) from model "${model}" for URL "${options.url}": ${errText}`);
        throw new Error(`HTTP ${response.status}: ${errText}`);
      }

      const data = (await response.json()) as WebFetchResponse;
      if (data && data.content && typeof data.content.text === "string") {
        const contentLength = data.content.text.length;
        console.log(`[AI WebFetch] Success (${duration}ms) with model "${model}": retrieved ${contentLength} chars for "${options.url}" | Title: "${data.title || "n/a"}"`);
        return data;
      }
    } catch (err: any) {
      console.warn(`[AI WebFetch] Fetch attempt with model "${model}" failed for "${options.url}":`, err.message);
    }
  }

  console.error(`[AI WebFetch] All fetch providers failed for URL: "${options.url}"`);
  return null;
}