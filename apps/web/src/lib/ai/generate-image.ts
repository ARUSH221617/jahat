import { z } from "zod";
import sharp from "sharp";
import { db } from "@/lib/db";
import { s3Put } from "@/lib/s3-storage";

export const generateImageSchema = z.object({
  prompt: z.string().describe("The prompt to generate the image from."),
  n: z.number().optional().default(1),
  size: z.string().optional().default("16:9"),
  quality: z.string().optional().default("standard"),
  background: z.string().optional(),
  imageDetail: z.string().optional(),
  outputFormat: z.string().optional().default("png"),
});

export interface GenerateImageOptions {
  prompt: string;
  n?: number;
  size?: string;
  quality?: string;
  background?: string;
  imageDetail?: string;
  outputFormat?: string;
}

/**
 * Enforces 16:9 aspect ratio on image buffer (1536x864) via sharp if ratio is not widescreen
 */
async function enforce16by9(buffer: Buffer): Promise<Buffer> {
  try {
    const meta = await sharp(buffer).metadata();
    if (!meta.width || !meta.height) return buffer;

    const ratio = meta.width / meta.height;
    // If already close to 16:9 (~1.777), return directly
    if (Math.abs(ratio - 16 / 9) < 0.05) {
      return buffer;
    }

    // Target width 1536, target height 864 (exact 16:9)
    const targetWidth = 1536;
    const targetHeight = 864;

    const resized = await sharp(buffer)
      .resize(targetWidth, targetHeight, {
        fit: "cover",
        position: "center",
      })
      .png({ quality: 90 })
      .toBuffer();

    return resized;
  } catch (err) {
    console.warn("[enforce16by9] Sharp 16:9 transformation error:", err);
    return buffer;
  }
}

async function extractAndPersistImageUrl(data: any): Promise<string | null> {
  if (!data) return null;

  // 1. Check array format [ { url: "..." } ] or [ "https://..." ]
  if (Array.isArray(data) && data.length > 0) {
    const first = data[0];
    if (typeof first === "string") return handleUrlOrBase64(first);
    if (first && typeof first === "object") {
      if (first.url) return handleUrlOrBase64(first.url);
      if (first.b64_json || first.base64 || first.image) {
        return handleUrlOrBase64(first.b64_json || first.base64 || first.image);
      }
    }
  }

  // 2. Check OpenAI standard data: [{ url: "..." }] or [{ b64_json: "..." }]
  if (data.data && Array.isArray(data.data) && data.data.length > 0) {
    const img = data.data[0];
    if (typeof img === "string") return handleUrlOrBase64(img);
    if (img && typeof img === "object") {
      if (img.url) return handleUrlOrBase64(img.url);
      if (img.b64_json || img.base64 || img.image) {
        return handleUrlOrBase64(img.b64_json || img.base64 || img.image);
      }
    }
  }

  // 3. Check Stability / Midjourney images: [{ url: "..." }] or images: ["..."]
  if (data.images && Array.isArray(data.images) && data.images.length > 0) {
    const img = data.images[0];
    if (typeof img === "string") return handleUrlOrBase64(img);
    if (img && typeof img === "object") {
      if (img.url) return handleUrlOrBase64(img.url);
      if (img.base64 || img.b64_json) return handleUrlOrBase64(img.base64 || img.b64_json);
    }
  }

  // 4. Check Replicate output: ["https://..."]
  if (data.output && Array.isArray(data.output) && data.output.length > 0) {
    const img = data.output[0];
    if (typeof img === "string") return handleUrlOrBase64(img);
  }

  // 5. Check direct root properties { url: "..." } or { image: "..." } or { result: "..." }
  if (typeof data.url === "string" && data.url) return handleUrlOrBase64(data.url);
  if (typeof data.image === "string" && data.image) return handleUrlOrBase64(data.image);
  if (typeof data.result === "string" && data.result) return handleUrlOrBase64(data.result);
  if (data.result && typeof data.result === "object" && data.result.url) {
    return handleUrlOrBase64(data.result.url);
  }

  // 6. Check Chat completion text markdown format e.g. ![image](https://...) or plain url
  if (data.choices && Array.isArray(data.choices) && data.choices[0]?.message?.content) {
    const content = String(data.choices[0].message.content).trim();
    const mdMatch = content.match(/!\[.*?\]\((https?:\/\/[^\s\)]+)\)/);
    if (mdMatch) return handleUrlOrBase64(mdMatch[1]);
    const urlMatch = content.match(/https?:\/\/[^\s"'<>\)]+/);
    if (urlMatch) return handleUrlOrBase64(urlMatch[0]);
  }

  return null;
}

async function handleUrlOrBase64(value: string): Promise<string> {
  const cleanVal = value.trim();

  // If already a valid http/https URL
  if (cleanVal.startsWith("http://") || cleanVal.startsWith("https://")) {
    try {
      const fetchRes = await fetch(cleanVal, { signal: AbortSignal.timeout(10000) });
      if (fetchRes && fetchRes.ok && typeof fetchRes.arrayBuffer === "function") {
        const arrayBuf = await fetchRes.arrayBuffer();
        const initialBuffer = Buffer.from(arrayBuf);
        const processedBuffer = await enforce16by9(initialBuffer);
        const filename = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
        const upload = await s3Put(filename, processedBuffer, { contentType: "image/png" });
        if (upload?.url) return upload.url;
      }
    } catch (err) {
      console.warn("[generateImage] Failed to persist remote image URL to S3, using remote URL:", err);
    }
    return cleanVal;
  }

  // If base64 data URI (data:image/png;base64,...)
  if (cleanVal.startsWith("data:image/")) {
    const base64Data = cleanVal.replace(/^data:image\/\w+;base64,/, "");
    const initialBuffer = Buffer.from(base64Data, "base64");
    const filename = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
    try {
      const processedBuffer = await enforce16by9(initialBuffer);
      const upload = await s3Put(filename, processedBuffer, { contentType: "image/png" });
      return upload.url;
    } catch (e) {
      console.warn("[generateImage] S3 upload of data URI failed, returning data URI:", e);
      return cleanVal;
    }
  }

  // If raw base64 string
  if (/^[A-Za-z0-9+/=]{32,}$/.test(cleanVal.replace(/\s+/g, ""))) {
    try {
      const initialBuffer = Buffer.from(cleanVal, "base64");
      const processedBuffer = await enforce16by9(initialBuffer);
      const filename = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
      const upload = await s3Put(filename, processedBuffer, { contentType: "image/png" });
      return upload.url;
    } catch (e) {
      console.warn("[generateImage] S3 upload of raw base64 failed:", e);
    }
  }

  return cleanVal;
}

// Cache discovered image models for 10 minutes
let discoveredImageModelsCache: { [providerKey: string]: { models: string[]; timestamp: number } } = {};

async function discoverProviderImageModels(baseUrl: string, apiKey?: string, providerName?: string): Promise<string[]> {
  const cacheKey = `${providerName || "unknown"}:${baseUrl}`;
  const now = Date.now();
  const cached = discoveredImageModelsCache[cacheKey];
  if (cached && now - cached.timestamp < 10 * 60 * 1000) {
    return cached.models;
  }

  const pName = (providerName || "").toLowerCase();
  const models: string[] = [];

  // 1. If 9Router, check /models/image
  if (pName.includes("9router")) {
    try {
      const url = `${baseUrl}/models/image`;
      const res = await fetch(url, {
        headers: { ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.data && Array.isArray(data.data)) {
          const list = data.data.map((m: any) => m.id || m.name).filter(Boolean);
          models.push(...list);
        }
      }
    } catch (err) {}
  }

  // 2. Generic / Liara / OpenAI /models check for image models
  if (models.length === 0) {
    try {
      const url = baseUrl.endsWith("/models") ? baseUrl : `${baseUrl}/models`;
      const res = await fetch(url, {
        headers: { ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
        const imageList = rawList
          .map((m: any) => m.id || m.name || m.model)
          .filter((id: string) => {
            if (!id || typeof id !== "string") return false;
            const lower = id.toLowerCase();
            return (
              lower.includes("image") ||
              lower.includes("gpt-image") ||
              lower.includes("flux") ||
              lower.includes("dall-e") ||
              lower.includes("sdxl")
            );
          });
        models.push(...imageList);
      }
    } catch (err) {}
  }

  if (models.length > 0) {
    discoveredImageModelsCache[cacheKey] = { models, timestamp: now };
    return models;
  }

  return [];
}

export async function generateImage(optionsOrPrompt: string | GenerateImageOptions): Promise<string> {
  const opts: GenerateImageOptions = typeof optionsOrPrompt === "string"
    ? { prompt: optionsOrPrompt }
    : optionsOrPrompt;

  // 1. Strip meta-prompt persona and clean instructions
  let enhancedPrompt = opts.prompt
    .replace(/^(?:You are an?|Act as an?|System Prompt:)[^\n]*\n+/gi, "")
    .replace(/^(?:Create a stunning|Write a prompt for|Generate an image for)[^\n]*\n+/gi, "")
    .trim();

  const lowerPrompt = enhancedPrompt.toLowerCase();
  const additions: string[] = [];

  if (!lowerPrompt.includes("16:9") && !lowerPrompt.includes("widescreen") && !lowerPrompt.includes("aspect ratio") && !lowerPrompt.includes("landscape")) {
    additions.push("16:9 widescreen aspect ratio, horizontal banner composition");
  }
  if (!lowerPrompt.includes("no text") && !lowerPrompt.includes("no typography")) {
    additions.push("strictly no text, no words, no letters, no labels, no typography, no watermarks, pure clean visual 3D render");
  }
  if (additions.length > 0) {
    enhancedPrompt += `, ${additions.join(", ")}`;
  }

  // 2. Get model routing config for image_gen
  const routingConfig = await db.modelRoutingConfig.findUnique({
    where: { taskName: "image_gen" },
  });

  const configuredPrimary = routingConfig?.primaryModelName?.trim();
  const configuredFallbacks = (routingConfig?.fallbackModels || []).filter(
    (m) => typeof m === "string" && m.trim().length > 0
  );

  // 3. Fetch Active Providers
  const providers = await db.aIProvider.findMany({
    where: { isActive: true },
  });

  if (providers.length === 0) {
    throw new Error("No active AI provider configured in DB. Please enable one in /admin/settings/models.");
  }

  // Sort providers to prioritize active provider
  const sortedProviders = [...providers];

  let lastError: any = null;

  for (const provider of sortedProviders) {
    const baseUrl = provider.baseUrl ? provider.baseUrl.trim().replace(/\/+$/, "") : "";
    if (!baseUrl) continue;
    const apiKey = provider.apiKey ? provider.apiKey.trim() : "";

    // Dynamically discover image models from provider if available
    const liveDiscoveredModels = await discoverProviderImageModels(baseUrl, apiKey, provider.name);

    const modelCandidates = Array.from(
      new Set([
        ...(configuredPrimary ? [configuredPrimary] : []),
        ...liveDiscoveredModels,
        ...configuredFallbacks,
      ])
    );

    if (modelCandidates.length === 0) {
      continue;
    }

    const isLiara = provider.name.toLowerCase().includes("liara") || baseUrl.includes("liara");

    for (const model of modelCandidates) {
      const isGptImageModel = model.toLowerCase().includes("gpt-image");
      const isGeminiImageModel =
        model.toLowerCase().includes("gemini") && model.toLowerCase().includes("image");

      // Determine size conforming to provider / model specs
      let effectiveSize = opts.size ?? "16:9";

      if (isGeminiImageModel) {
        // Gemini image models require aspect ratio in format: "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"
        const allowedGeminiSizes = [
          "1:1",
          "2:3",
          "3:2",
          "3:4",
          "4:3",
          "4:5",
          "5:4",
          "9:16",
          "16:9",
          "21:9",
        ];
        if (!allowedGeminiSizes.includes(effectiveSize)) {
          if (
            effectiveSize.includes("1792") ||
            effectiveSize.includes("1536") ||
            effectiveSize.includes("16:9") ||
            effectiveSize.includes("widescreen") ||
            effectiveSize.includes("landscape")
          ) {
            effectiveSize = "16:9";
          } else if (
            effectiveSize.includes("vertical") ||
            effectiveSize.includes("portrait") ||
            effectiveSize.includes("9:16")
          ) {
            effectiveSize = "9:16";
          } else {
            effectiveSize = "16:9";
          }
        }
      } else if (isGptImageModel || (isLiara && !isGeminiImageModel)) {
        // Liara & GPT Image models require one of: "auto", "1024x1024", "1536x1024", "1024x1536"
        const allowedSizes = ["auto", "1024x1024", "1536x1024", "1024x1536"];
        if (!allowedSizes.includes(effectiveSize)) {
          // Map wide/landscape requests (e.g. 1792x1024) to 1536x1024, tall to 1024x1536, else 1024x1024
          if (
            effectiveSize.includes("1792") ||
            effectiveSize.includes("1536") ||
            effectiveSize.includes("16:9") ||
            effectiveSize.includes("widescreen") ||
            effectiveSize.includes("landscape")
          ) {
            effectiveSize = "1536x1024";
          } else if (
            effectiveSize.includes("vertical") ||
            effectiveSize.includes("portrait") ||
            effectiveSize.includes("9:16")
          ) {
            effectiveSize = "1024x1536";
          } else {
            effectiveSize = "1536x1024";
          }
        }
      }

      // 1. Try 9Router / Liara / OpenAI /images/generations endpoint
      try {
        const url = `${baseUrl}/images/generations`;

        // Payload adapted for Liara / OpenAI vs 9Router
        const payload: Record<string, any> = {
          model,
          prompt: enhancedPrompt,
          n: opts.n ?? 1,
          size: effectiveSize,
          aspect_ratio: "16:9",
        };

        if (!isLiara) {
          payload.quality = opts.quality ?? "auto";
          payload.background = opts.background ?? "auto";
          payload.image_detail = opts.imageDetail ?? "high";
          payload.output_format = opts.outputFormat ?? "png";
        }

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify(payload),
        });

        // Check if raw binary was returned
        const contentType = response?.headers?.get ? (response.headers.get("content-type") || "") : "";
        if (response && response.ok && contentType.startsWith("image/")) {
          const arrayBuf = await response.arrayBuffer();
          const initialBuffer = Buffer.from(arrayBuf);
          const processedBuffer = await enforce16by9(initialBuffer);
          const filename = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
          const upload = await s3Put(filename, processedBuffer, { contentType });
          if (upload?.url) return upload.url;
        }

        if (response && response.ok) {
          const data = await response.json();
          const extractedUrl = await extractAndPersistImageUrl(data);
          if (extractedUrl && extractedUrl.trim().length > 0) {
            return extractedUrl;
          }
        } else if (response && response.status === 400) {
          // If standard OpenAI / Liara rejected extra fields, retry with minimal format and safe size
          const fallbackSize = isGeminiImageModel
            ? "16:9"
            : isGptImageModel
              ? "1536x1024"
              : "1536x1024";
          const retryRes = await fetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
            },
            body: JSON.stringify({
              model,
              prompt: enhancedPrompt,
              n: 1,
              size: fallbackSize,
            }),
          });
          if (retryRes && retryRes.ok) {
            const data = await retryRes.json();
            const extractedUrl = await extractAndPersistImageUrl(data);
            if (extractedUrl && extractedUrl.trim().length > 0) {
              return extractedUrl;
            }
          }
        }
      } catch (err: any) {
        lastError = err;
      }

      // 2. If endpoint was 404 or model is chat-based, try /chat/completions
      try {
        const chatUrl = `${baseUrl}/chat/completions`;
        const chatResponse = await fetch(chatUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "user",
                content: `Generate an image for: ${enhancedPrompt}`,
              },
            ],
          }),
        });

        if (chatResponse.ok) {
          const chatData = await chatResponse.json();
          const extractedUrl = await extractAndPersistImageUrl(chatData);
          if (extractedUrl && extractedUrl.trim().length > 0) {
            return extractedUrl;
          }
        }
      } catch (err: any) {
        lastError = err;
      }
    }
  }

  const errorMessage =
    lastError?.message ||
    "Image generation returned empty response. Check image model configuration in /admin/settings/models.";

  console.error("[generateImage] All image models failed:", errorMessage);
  throw new Error(errorMessage);
}
