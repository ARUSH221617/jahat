import { randomUUID } from "crypto";
import { getClientAndModel } from "./task-router";
import { s3Put } from "@/lib/s3-storage";
import { sanitizeSvg } from "./svg-sanitize";

export { sanitizeSvg };

export interface GenerateSvgOptions {
  prompt: string;
  referenceImageUrl?: string;
  title?: string;
}

export interface GenerateSvgResult {
  svg: string;
  url: string;
  title: string;
}

const SVG_SYSTEM_PROMPT = `You are a world-class SVG designer, graphic artist, and vector engineer.
Your task is to generate clean, modern, production-ready, beautiful, and scalable SVG vector graphics based on the user's description.

Rules:
1. Output ONLY valid, standalone SVG code starting with <svg> and ending with </svg>.
2. Do NOT wrap in markdown code blocks (\`\`\`xml or \`\`\`svg), do not include preambles, and do not provide any explanations.
3. Always include standard root attributes:
   - xmlns="http://www.w3.org/2000/svg"
   - viewBox="0 0 W H" (e.g. viewBox="0 0 800 600" or viewBox="0 0 512 512")
   - width="100%"
   - height="100%"
4. Make the visual design modern, polished, and aesthetically stunning:
   - Use well-chosen, harmonious color palettes (modern tech, pastel, or vibrant gradients).
   - Use <defs> with linearGradient or radialGradient for depth and lighting.
   - Use drop shadows or glow filters where appropriate with <filter>.
   - Use smooth bezier curves, rounded corners (rx, ry), and clear visual hierarchy.
5. Self-contained: Do NOT reference external fonts or external images. Use standard system web fonts or convert text to paths if necessary.
6. Absolutely NO <script> tags, NO event handlers, NO JavaScript execution.`;

export async function generateSvg(options: GenerateSvgOptions): Promise<GenerateSvgResult> {
  const { prompt, referenceImageUrl, title } = options;
  if (!prompt || !prompt.trim()) {
    throw new Error("Prompt is required for SVG generation.");
  }

  const { client, modelCandidates, extraConfig } = await getClientAndModel("svg_gen");

  const resolvedTitle = title?.trim() || prompt.slice(0, 40).trim();

  // Multimodal user content if reference image is provided
  const userContent: any = referenceImageUrl
    ? [
        {
          type: "text",
          text: `Create an SVG vector graphic representing:\n"${prompt}"\n\nReference Image provided: Use the provided reference image for visual context, color palette, style, layout, or icon geometry guidance.`,
        },
        {
          type: "image_url",
          image_url: { url: referenceImageUrl },
        },
      ]
    : `Create an SVG vector graphic representing:\n"${prompt}"`;

  let lastError: any = null;

  for (const model of modelCandidates) {
    try {
      const extraBody: Record<string, any> = {};
      if (extraConfig?.effort) extraBody.reasoning_effort = extraConfig.effort;
      if (extraConfig?.enableThinking !== undefined) extraBody.enable_thinking = extraConfig.enableThinking;

      const completion = await client.chat.completions.create(
        {
          model,
          messages: [
            { role: "system", content: SVG_SYSTEM_PROMPT },
            { role: "user", content: userContent },
          ],
          temperature: 0.7,
          ...extraBody,
        },
        {
          timeout: 20000,
        }
      );

      const rawContent = completion.choices[0]?.message?.content || "";
      const cleanSvg = sanitizeSvg(rawContent);
      if (!cleanSvg) {
        throw new Error("Model failed to output a valid SVG element.");
      }

      // Persist to S3 / storage with timeout fallback
      let publicUrl = "";
      try {
        const filename = `svg-${Date.now()}-${randomUUID().slice(0, 8)}.svg`;
        const uploadPromise = s3Put(filename, Buffer.from(cleanSvg, "utf-8"), {
          contentType: "image/svg+xml",
          prefix: "svgs",
        });
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("S3 upload timeout")), 3000)
        );
        const upload = await Promise.race([uploadPromise, timeoutPromise]);
        if (upload?.url) {
          publicUrl = upload.url;
        }
      } catch (s3Err) {
        console.warn("[generateSvg] S3 storage failed or timed out, using data URI fallback:", s3Err);
      }

      if (!publicUrl) {
        const base64 = Buffer.from(cleanSvg, "utf-8").toString("base64");
        publicUrl = `data:image/svg+xml;base64,${base64}`;
      }

      return {
        svg: cleanSvg,
        url: publicUrl,
        title: resolvedTitle,
      };
    } catch (err: any) {
      console.warn(`[generateSvg] Model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }

  throw new Error(`Failed to generate SVG across all candidate models: ${lastError?.message || "Unknown error"}`);
}
