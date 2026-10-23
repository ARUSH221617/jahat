import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { SECRET_SETTINGS } from "@/lib/settings";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "ADMIN";

  const [settings, chatRouting] = await Promise.all([
    db.setting.findMany(),
    db.modelRoutingConfig.findUnique({ where: { taskName: "chat" } }),
  ]);

  const settingsMap = settings.reduce((acc, curr) => {
    if (isAdmin || !SECRET_SETTINGS.includes(curr.key)) {
      acc[curr.key] = curr.value;
    }
    return acc;
  }, {} as Record<string, string>);

  if (!settingsMap["agentModel"] && chatRouting?.primaryModelName) {
    settingsMap["agentModel"] = chatRouting.primaryModelName;
  }

  return NextResponse.json(settingsMap);
}

export async function POST(request: Request) {
  const session = await auth();
  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "ADMIN";
  if (!session || !isAdmin) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const body = await request.json();
  const { key, value } = body;

  const syncChatRouting = async (modelName: string) => {
    if (!modelName) return;
    try {
      await db.modelRoutingConfig.upsert({
        where: { taskName: "chat" },
        update: { primaryModelName: modelName },
        create: {
          taskName: "chat",
          primaryModelName: modelName,
          fallbackModels: [],
        },
      });
    } catch (e) {
      console.warn("Failed to sync chat model routing:", e);
    }
  };

  if (key && value !== undefined) {
    await db.setting.upsert({
      where: { key },
      update: { value: String(value) },
      create: { key, value: String(value) },
    });
    if (key === "agentModel") {
      await syncChatRouting(String(value));
    }
    return NextResponse.json({ success: true });
  }

  const { settings } = body;
  if (settings) {
    const updates = Array.isArray(settings)
      ? settings
      : Object.entries(settings).map(([k, v]) => ({ key: k, value: v }));
    for (const { key: k, value: v } of updates) {
      if (v !== undefined) {
        await db.setting.upsert({
          where: { key: k },
          update: { value: String(v) },
          create: { key: k, value: String(v) },
        });
        if (k === "agentModel") {
          await syncChatRouting(String(v));
        }
      }
    }
    return NextResponse.json({ success: true });
  }

  return new NextResponse("Missing settings", { status: 400 });
}
