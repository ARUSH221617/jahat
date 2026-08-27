import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { searchCopilot } from "@/lib/v1/copilot";
import { getSession } from "@/lib/v1/devices";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/copilot/search
 * Body: { query: string, lessonId?: string, topK?: number, sessionToken?: string }
 *
 * Returns transcript passage(s) semantically closest to the query with the
 * exact start second so the player can jump to `?t=XXs`. Requires auth; if a
 * device session is scoped to a lesson we enforce it, otherwise any signed-in
 * user may ask (kept permissive for MVP).
 */
export async function POST(request: NextRequest) {
  const userSession = await auth();
  if (!userSession?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { query?: string; lessonId?: string; topK?: number; sessionToken?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const query = (body.query || "").trim();
  if (!query) {
    return NextResponse.json({ error: "query is required" }, { status: 400 });
  }

  // Optional strictness: if a session token is provided and lesson scoped,
  // verify ownership (Deny policy applies to playback, search stays permissive).
  if (body.sessionToken) {
    const deviceSession = await getSession(body.sessionToken);
    if (deviceSession && deviceSession.userId !== userSession.user.id) {
      return NextResponse.json({ error: "No active device session" }, { status: 403 });
    }
  }

  try {
    const results = await searchCopilot({
      lessonId: body.lessonId,
      query,
      topK: body.topK,
    });
    const enriched = results.map((r) => ({
      ...r,
      // URL the player can load: `?t=<second>` (matches web_prd.md: ?t=XXs)
      seekUrl: `/watch/${r.lessonId}?t=${r.startSecond}s`,
    }));
    return NextResponse.json({ query, results: enriched });
  } catch (err) {
    console.error("copilot search error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    const isConfig =
      typeof message === "string" && message.includes("OPENROUTER_API_KEY");
    return NextResponse.json(
      { error: isConfig ? "AI Copilot is not configured (OPENROUTER_API_KEY missing)" : message },
      { status: isConfig ? 503 : 500 },
    );
  }
}
