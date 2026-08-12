import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  storeMediaKey,
  buildEncryptedPlaylist,
} from "@/lib/v1/hls";
import { getSession } from "@/lib/v1/devices";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/media/key?lesson=<lessonId>&session=<deviceSessionToken>
 *
 * Distributes a temporary HLS AES-128 key grant for a lesson. Requires a valid
 * authenticated user and a live device session (Deny policy). The response is
 * an HMAC-signed grant the player exchanges for the key file; the actual key
 * bytes are only ever returned by /api/v1/media/keyfile (not here), so the
 * key material never reaches the page's JS.
 *
 * Returns the encrypted playlist too, since after packaging we can mint the
 * m3u8 that points at this endpoint.
 */
export async function GET(request: NextRequest) {
  const lessonId = request.nextUrl.searchParams.get("lesson");
  const sessionToken = request.nextUrl.searchParams.get("session");

  if (!lessonId || !sessionToken) {
    return NextResponse.json({ error: "lesson and session are required" }, { status: 400 });
  }

  const userSession = await auth();
  if (!userSession?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Enforce Deny policy: only a live, owner-matching device session plays.
  const deviceSession = await getSession(sessionToken);
  if (!deviceSession || deviceSession.userId !== userSession.user.id) {
    return NextResponse.json({ error: "No active device session", code: "no_session" }, { status: 403 });
  }

  const lesson = await db.courseLesson.findUnique({
    where: { id: lessonId },
    select: { id: true, duration: true, title: true },
  });
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  const { grant, expiresAt } = await storeMediaKey({ lessonId });

  const keyEndpoint = `${request.nextUrl.origin}/api/v1/media/keyfile?grant=${encodeURIComponent(grant)}`;
  const baseHlsPath = `/api/media/videos/${lessonId}/index`;
  // Placeholder: the real segment count is known after packaging; front-end
  // issues a refresh once the true playlist is available.
  const playlist = buildEncryptedPlaylist({
    keyEndpoint,
    baseHlsPath,
    segmentCount: 1,
    targetDuration: 6,
  });

  return NextResponse.json({
    lessonId: lesson.id,
    grant,
    expiresAt,
    keyUri: keyEndpoint,
    playlist,
  });
}
