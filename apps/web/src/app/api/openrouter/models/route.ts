import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { NextResponse } from "next/server";

const FALLBACK_MODELS = [
  {
    id: "openai/gpt-4o",
    name: "OpenAI: GPT-4o",
    pricing: { prompt: "0", completion: "0" },
    supported_parameters: ["tools", "reasoning"],
  },
  {
    id: "openai/gpt-4o-mini",
    name: "OpenAI: GPT-4o-mini",
    pricing: { prompt: "0", completion: "0" },
    supported_parameters: ["tools"],
  },
  {
    id: "anthropic/claude-3.5-sonnet",
    name: "Anthropic: Claude 3.5 Sonnet",
    pricing: { prompt: "0", completion: "0" },
    supported_parameters: ["tools"],
  },
  {
    id: "deepseek/deepseek-r1",
    name: "DeepSeek: R1",
    pricing: { prompt: "0", completion: "0" },
    supported_parameters: ["reasoning"],
  },
  {
    id: "google/gemini-2.0-flash-001",
    name: "Google: Gemini 2.0 Flash",
    pricing: { prompt: "0", completion: "0" },
    supported_parameters: ["tools"],
  },
];

export async function GET() {
  const session = await auth();
  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "ADMIN";
  if (!session || !isAdmin) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const activeProvider = await db.aIProvider.findFirst({ where: { isActive: true } });
    const baseUrl = activeProvider?.baseUrl?.replace(/\/+$/, "") || "https://openrouter.ai/api/v1";
    const apiKey = activeProvider?.apiKey || (await getSetting("OPENROUTER_API_KEY"));

    const headers: Record<string, string> = {};
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    const response = await fetch(`${baseUrl}/models`, {
      headers,
    });

    if (!response.ok) {
      console.warn(`Provider models error (${response.status}: ${response.statusText}), using fallback models`);
      return NextResponse.json({ data: FALLBACK_MODELS });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    // ponytail: fallback static models ceiling; replace with redis cache when upstream is blocked
    console.warn("Failed to fetch provider models, using fallback models:", error);
    return NextResponse.json({ data: FALLBACK_MODELS });
  }
}
