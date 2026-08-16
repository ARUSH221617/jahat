import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const presets = await db.promptPreset.findMany({
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(presets);
  } catch (error: any) {
    console.error("Error fetching presets:", error);
    return NextResponse.json(
      { error: "Failed to fetch presets" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { pattern, systemPrompt } = body;

    if (!pattern || !systemPrompt) {
      return NextResponse.json(
        { error: "Pattern name and system prompt are required" },
        { status: 400 }
      );
    }

    const preset = await db.promptPreset.upsert({
      where: { pattern: pattern.trim() },
      update: { systemPrompt: systemPrompt.trim() },
      create: {
        pattern: pattern.trim(),
        systemPrompt: systemPrompt.trim(),
      },
    });

    return NextResponse.json(preset);
  } catch (error: any) {
    console.error("Error saving preset:", error);
    return NextResponse.json(
      { error: "Failed to save preset" },
      { status: 500 }
    );
  }
}
