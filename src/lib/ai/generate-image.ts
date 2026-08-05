import { z } from "zod";
import { getSetting } from "@/lib/settings";

export const generateImageSchema = z.object({
  prompt: z.string().describe("The prompt to generate the image from."),
});

export async function generateImage(prompt: string): Promise<string> {
  const apiKey = await getSetting("OPENROUTER_API_KEY");
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000",
        "X-Title": "Jahat Agent",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image", // Nano Banana
        messages: [{ role: "user", content: `Generate an image based on this prompt: ${prompt}. Return ONLY the URL of the generated image.` }],
      }),
    });

    if (!response.ok) {
       console.error("Image generation failed:", await response.text());
       throw new Error("Failed to generate image via OpenRouter");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) {
        const urlMatch = content.match(/https?:\/\/[^\s"']+/);
        if (urlMatch) return urlMatch[0];
        return content;
    }

    throw new Error("No content returned from image generation model");

  } catch (error) {
    console.warn("Image generation error, falling back to placeholder:", error);
    return `https://placehold.co/600x400?text=${encodeURIComponent(prompt.substring(0, 20))}`;
  }
}
