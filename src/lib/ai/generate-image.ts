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

  const selectedModel = routingConfig?.primaryModelName || "ag/gemini-3.1-flash-image";
  const fallbackModels = routingConfig?.fallbackModels || [];
  const modelCandidates = [selectedModel, ...fallbackModels];

  // 2. Fetch Active Providers (prioritize 9Router, fallback to others)
  const providers = await db.aIProvider.findMany({
    where: { isActive: true },
  });

  if (providers.length === 0) {
    throw new Error("No active AI provider configured in DB.");
  }

  // Prefer provider matching 9Router or with custom baseUrl/apiKey
  const primaryProvider = providers.find((p) => p.name.toLowerCase().includes("9router")) || providers[0];
  const baseUrl = (primaryProvider.baseUrl || "http://ai-router.jahatedu.ir/v1").replace(/\/+$/, "");
  const apiKey = primaryProvider.apiKey || "";

  let lastError: any = null;

  for (const model of modelCandidates) {
    try {
      // Check endpoint: if standard /images/generations is available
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
        // 9Router image generation response format: { data: [{ url: "..." }] } or { data: [{ b64_json: "..." }] }
        if (data.data && Array.isArray(data.data) && data.data[0]) {
          const img = data.data[0];
          if (img.url) return img.url;
          if (img.b64_json) {
            const buffer = Buffer.from(img.b64_json, "base64");
            const upload = await s3Put("ai-generated.png", buffer, {
              contentType: "image/png",
            });
            return upload.url;
          }
        }
        if (data.url) return data.url;
      } else {
        const errText = await response.text();
        console.warn(`[generateImage] Model ${model} failed via /images/generations: HTTP ${response.status} - ${errText}`);
        lastError = new Error(`HTTP ${response.status}: ${errText}`);
      }
    } catch (err: any) {
      console.warn(`[generateImage] Error trying model ${model}:`, err.message);
      lastError = err;
    }
  }

  console.warn("All image models failed, falling back to placeholder:", lastError);
  return `https://placehold.co/600x400?text=${encodeURIComponent(opts.prompt.substring(0, 20))}`;
}
