import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ingestTranscript } from "@/lib/v1/copilot";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/copilot/ingest
 * Body: { lessonId: string, transcript: string }
 * Role: ADMIN only. Chunks + embeds a lesson transcript into TranscriptChunk.
 * Intended to be driven by an admin/transcriber worker, not the public API.
 */
export async function POST(request: NextRequest) {
  const userSession = await auth();
  const role = (userSession?.user as any)?.role;
  if (!userSession?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { lessonId?: string; transcript?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const lessonId = (body.lessonId || "").trim();
  const transcript = (body.transcript || "").trim();
  if (!lessonId || !transcript) {
    return NextResponse.json({ error: "lessonId and transcript are required" }, { status: 400 });
  }

  const lesson = await db.courseLesson.findUnique({
    where: { id: lessonId },
    select: { id: true },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  try {
    const { chunks } = await ingestTranscript({ lessonId, text: transcript });
    return NextResponse.json({ ok: true, chunks });
  } catch (err) {
    console.error("copilot ingest error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    const isConfig =
      typeof message === "string" && message.includes("OPENROUTER_API_KEY");
    return NextResponse.json(
      { error: isConfig ? "AI Copilot is not configured (OPENROUTER_API_KEY missing)" : message },
      { status: isConfig ? 503 : 500 },
    );
  }
}
