import { z } from "zod";
import { db } from "@/lib/db";
import { s3Put } from "@/lib/s3-storage";

export const generateImageSchema = z.object({
  prompt: z.string().describe("The prompt to generate the image from."),
  n: z.number().optional().default(1),
  size: z.string().optional().default("auto"),
  quality: z.string().optional().default("auto"),
  background: z.string().optional().default("auto"),
  imageDetail: z.string().optional().default("high"),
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
    if (mdMatch) return mdMatch[1];
    const urlMatch = content.match(/https?:\/\/[^\s"'<>\)]+/);
    if (urlMatch) return urlMatch[0];
  }

  return null;
}

async function handleUrlOrBase64(value: string): Promise<string> {
  const cleanVal = value.trim();

  // If already a valid http/https URL, return it
  if (cleanVal.startsWith("http://") || cleanVal.startsWith("https://")) {
    return cleanVal;
  }

  // If base64 data URI (data:image/png;base64,...)
  if (cleanVal.startsWith("data:image/")) {
    const base64Data = cleanVal.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");
    const filename = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
    try {
      const upload = await s3Put(filename, buffer, { contentType: "image/png" });
      return upload.url;
    } catch (e) {
      console.warn("[generateImage] S3 upload of data URI failed, returning data URI:", e);
      return cleanVal;
    }
  }

  // If raw base64 string
  if (/^[A-Za-z0-9+/=]{32,}$/.test(cleanVal.replace(/\s+/g, ""))) {
    try {
      const buffer = Buffer.from(cleanVal, "base64");
      const filename = `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
      const upload = await s3Put(filename, buffer, { contentType: "image/png" });
      return upload.url;
    } catch (e) {
      console.warn("[generateImage] S3 upload of raw base64 failed:", e);
    }
  }

  return cleanVal;
}

export async function generateImage(optionsOrPrompt: string | GenerateImageOptions): Promise<string> {
  const opts: GenerateImageOptions = typeof optionsOrPrompt === "string"
    ? { prompt: optionsOrPrompt }
    : optionsOrPrompt;

  // Enforce 16:9 widescreen composition and strictly no-text keywords in prompt if not already present
  let enhancedPrompt = opts.prompt.trim();
  const lowerPrompt = enhancedPrompt.toLowerCase();
  const additions: string[] = [];

  if (!lowerPrompt.includes("16:9") && !lowerPrompt.includes("widescreen") && !lowerPrompt.includes("aspect ratio")) {
    additions.push("wide horizontal composition, 16:9 aspect ratio, widescreen blog layout");
  }
  if (!lowerPrompt.includes("no text") && !lowerPrompt.includes("no typography")) {
    additions.push("strictly no text, no words, no letters, no labels, no typography, no watermarks, pure clean visual render");
  }
  if (additions.length > 0) {
    enhancedPrompt += `, ${additions.join(", ")}`;
  }

  // 1. Get model routing config for image_gen
  const routingConfig = await db.modelRoutingConfig.findUnique({
    where: { taskName: "image_gen" },
  });

  const configuredPrimary = routingConfig?.primaryModelName || "ag/gemini-3.1-flash-image";
  const configuredFallbacks = routingConfig?.fallbackModels || [];
  
  // Standard fallback models for image generation across modern AI providers
  const defaultImageModelFallbacks = [
    "ag/gemini-3.1-flash-image",
    "dall-e-3",
    "flux",
    "black-forest-labs/flux-1-schnell",
    "stabilityai/stable-diffusion-3-medium",
  ];

  const modelCandidates = Array.from(
    new Set([configuredPrimary, ...configuredFallbacks, ...defaultImageModelFallbacks])
  );

  // 2. Fetch Active Providers (prioritize 9Router, fallback to others)
  const providers = await db.aIProvider.findMany({
    where: { isActive: true },
  });

  if (providers.length === 0) {
    throw new Error("No active AI provider configured in DB.");
  }

  // Sort providers to prioritize 9Router or OpenAI
  const sortedProviders = [...providers].sort((a, b) => {
    const aName = a.name.toLowerCase();
    const bName = b.name.toLowerCase();
    if (aName.includes("9router")) return -1;
    if (bName.includes("9router")) return 1;
    if (aName.includes("openai")) return -1;
    if (bName.includes("openai")) return 1;
    return 0;
  });

  let lastError: any = null;

  for (const provider of sortedProviders) {
    const baseUrl = (provider.baseUrl || "http://ai-router.jahatedu.ir/v1").replace(/\/+$/, "");
    const apiKey = provider.apiKey || "";

    for (const model of modelCandidates) {
      try {
        const url = `${baseUrl}/images/generations`;

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify({
            model,
            prompt: enhancedPrompt,
            n: opts.n ?? 1,
            size: opts.size ?? "auto",
            quality: opts.quality ?? "auto",
            background: opts.background ?? "auto",
            image_detail: opts.imageDetail ?? "high",
            output_format: opts.outputFormat ?? "png",
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const extractedUrl = await extractAndPersistImageUrl(data);
          if (extractedUrl && extractedUrl.trim().length > 0) {
            return extractedUrl;
          }
        } else {
          const errText = await response.text();
          console.warn(`[generateImage] Provider '${provider.name}' Model '${model}' failed: HTTP ${response.status} - ${errText}`);
          lastError = new Error(`HTTP ${response.status}: ${errText}`);
        }
      } catch (err: any) {
        console.warn(`[generateImage] Error trying provider '${provider.name}' model '${model}':`, err.message);
        lastError = err;
      }
    }
  }

  console.warn("All image models failed, falling back to placeholder:", lastError);
  return `https://placehold.co/600x400?text=${encodeURIComponent(opts.prompt.substring(0, 20))}`;
}
