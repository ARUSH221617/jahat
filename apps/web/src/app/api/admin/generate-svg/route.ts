import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { generateSvg } from "@/lib/ai/generate-svg";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user.role || "").toUpperCase();
    if (!["ADMIN", "SUPER_WRITER", "WRITER"].includes(userRole)) {
      return NextResponse.json({ error: "Forbidden: Staff access required" }, { status: 403 });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { prompt, referenceImageUrl, title } = body || {};

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const result = await generateSvg({
      prompt: prompt.trim(),
      referenceImageUrl:
        typeof referenceImageUrl === "string" && referenceImageUrl.trim()
          ? referenceImageUrl.trim()
          : undefined,
      title: typeof title === "string" && title.trim() ? title.trim() : undefined,
    });

    return NextResponse.json({
      success: true,
      svg: result.svg,
      url: result.url,
      title: result.title,
    });
  } catch (error: any) {
    console.error("[POST /api/admin/generate-svg] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to generate SVG." },
      { status: 500 }
    );
  }
}
