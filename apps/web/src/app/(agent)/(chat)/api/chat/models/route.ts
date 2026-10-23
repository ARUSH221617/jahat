import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { fetchProviderModels, type ModelOption } from "@/lib/ai/model-discovery";
import { chatModels } from "@/lib/ai/models";

export async function GET() {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [providers, chatRoutingConfig, settings] = await Promise.all([
      db.aIProvider.findMany({ where: { isActive: true } }),
      db.modelRoutingConfig.findUnique({ where: { taskName: "chat" } }),
      db.setting.findMany(),
    ]);

    const settingsMap = settings.reduce((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {} as Record<string, string>);

    const dynamicModelsMap = new Map<string, ModelOption>();

    // Add built-in presets
    for (const preset of chatModels) {
      dynamicModelsMap.set(preset.id, {
        value: preset.id,
        label: preset.name,
        provider: "system",
        capabilities: {
          tools: preset.id === "agent",
          reasoning: preset.id === "reasoning",
        },
      });
    }

    // Fetch models from active providers
    if (providers.length > 0) {
      const results = await Promise.allSettled(
        providers.map((p) =>
          fetchProviderModels({
            name: p.name,
            baseUrl: p.baseUrl,
            apiKey: p.apiKey,
          })
        )
      );

      results.forEach((res, index) => {
        if (res.status === "fulfilled" && Array.isArray(res.value)) {
          for (const m of res.value) {
            dynamicModelsMap.set(m.value, m);
          }
        } else if (res.status === "rejected") {
          console.warn(`Failed to discover models for ${providers[index]?.name}:`, res.reason);
        }
      });
    }

    const primaryModel = chatRoutingConfig?.primaryModelName || settingsMap["agentModel"] || "agent";
    const fallbackModels = chatRoutingConfig?.fallbackModels || [];

    return NextResponse.json(
      {
        models: Array.from(dynamicModelsMap.values()),
        primaryModel,
        fallbackModels,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("Failed to load chat models:", error);
    // Return base models as fallback
    return NextResponse.json({
      models: chatModels.map((m) => ({
        value: m.id,
        label: m.name,
        provider: "system",
      })),
      primaryModel: "agent",
      fallbackModels: [],
    });
  }
}
