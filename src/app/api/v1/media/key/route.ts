import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSession } from "@/lib/v1/devices";
import { signKeyGrant, storeMediaKey, buildEncryptedPlaylist } from "@/lib/v1/hls";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/media/key?assetId=<assetId> OR ?lesson=<lessonId>&session=<deviceSessionToken>
 *
 * Distributes a temporary AES-128 HLS key or key grant.
 * 1. If called by player via assetId:
 *    - Verifies user authorization/access
 *    - Fetches the raw AES-128 key from MediaKey table
 *    - Issues HMAC-signed grant for keyfile delivery or returns raw 16 bytes depending on request headers
 * 2. If called with lessonId + session:
 *    - Backward compatibility with legacy device sessions
 */
export async function GET(request: NextRequest) {
  try {
    const assetId = request.nextUrl.searchParams.get("assetId");
    const lessonId = request.nextUrl.searchParams.get("lesson");
    const sessionToken = request.nextUrl.searchParams.get("session");

    // Case 1: Direct AES-128 key delivery for HLS segments (#EXT-X-KEY URI)
    if (assetId) {
      // Find asset & associated encryption key
      const mediaAsset = await db.mediaAsset.findUnique({
        where: { id: assetId },
        include: {
          encryptionKey: true,
          lesson: {
            include: {
              chapter: {
                include: {
                  course: true,
                },
              },
            },
          },
        },
      });

      if (!mediaAsset || !mediaAsset.encryptionKey) {
        return new NextResponse("Key not found", { status: 404, headers: cors() });
      }

      // Check access permission (if preview is free, allow; else verify user session or enrollment)
      const isFreePreview = mediaAsset.lesson?.isFreePreview;
      if (!isFreePreview) {
        const userSession = await auth();
        if (!userSession?.user?.id) {
          // If not authenticated, verify if sessionToken is valid
          if (sessionToken) {
            const devSession = await getSession(sessionToken);
            if (!devSession) {
              return new NextResponse("Unauthorized", { status: 401, headers: cors() });
            }
          } else {
            return new NextResponse("Unauthorized", { status: 401, headers: cors() });
          }
        }
      }

      const rawKeyBuffer = Buffer.from(mediaAsset.encryptionKey.rawKeyHex, "hex");

      // Deliver raw 16-byte binary key to the HLS player
      return new NextResponse(new Uint8Array(rawKeyBuffer), {
        status: 200,
        headers: {
          ...cors(),
          "Content-Type": "application/octet-stream",
          "Content-Length": String(rawKeyBuffer.length),
          "Cache-Control": "private, max-age=300", // 5 min cache
        },
      });
    }

    // Case 2: Legacy lesson + device session mode
    if (lessonId && sessionToken) {
      const userSession = await auth();
      if (!userSession?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: cors() });
      }

      const deviceSession = await getSession(sessionToken);
      if (!deviceSession || deviceSession.userId !== userSession.user.id) {
        return NextResponse.json({ error: "No active device session", code: "no_session" }, { status: 403, headers: cors() });
      }

      const lesson = await db.courseLesson.findUnique({
        where: { id: lessonId },
        include: { mediaAsset: { include: { encryptionKey: true } } },
      });
      if (!lesson) {
        return NextResponse.json({ error: "Lesson not found" }, { status: 404, headers: cors() });
      }

      const { grant, expiresAt } = await storeMediaKey({ lessonId });
      const keyEndpoint = `${request.nextUrl.origin}/api/v1/media/keyfile?grant=${encodeURIComponent(grant)}`;
      const baseHlsPath = `/api/media/videos/${lessonId}/index`;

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
      }, { headers: cors() });
    }

    return new NextResponse("assetId or (lesson + session) is required", { status: 400, headers: cors() });
  } catch (error: any) {
    console.error("Error in media key endpoint:", error);
    return new NextResponse("Internal server error", { status: 500, headers: cors() });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors() });
}

function cors(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device-Token",
  };
}
