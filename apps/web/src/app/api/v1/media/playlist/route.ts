import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { auth } from "@/lib/auth";
import { getSession } from "@/lib/v1/devices";
import { db } from "@/lib/db";
import { storeMediaKey, buildEncryptedPlaylist } from "@/lib/v1/hls";
import { checkUserCourseAccess } from "@/lib/enrollment";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/media/playlist?lesson=<lessonId>&session=<deviceSessionToken>
 *
 * Returns the AES-128 encrypted HLS master playlist for a lesson. Authorizes
 * the caller (auth + live device session), mints a fresh key grant, and builds
 * the .m3u8 whose #EXT-X-KEY URI points at /api/v1/media/keyfile.
 *
 * Serving the playlist as the DVR endpoint lets future S3-packaged segment
 * counts be read from storage; today it mints a static VOD playlist over the
 * /api/media proxy prefix.
 */
export async function GET(request: NextRequest) {
  const lessonId = request.nextUrl.searchParams.get("lesson");
  const sessionToken = request.nextUrl.searchParams.get("session");

  if (!lessonId) {
    return new NextResponse("lesson is required", { status: 400, headers: cors() });
  }

  const lesson = await db.courseLesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      duration: true,
      videoUrl: true,
      isFreePreview: true,
      chapter: {
        select: {
          courseId: true,
        },
      },
    },
  });
  if (!lesson) {
    return new NextResponse("Lesson not found", { status: 404, headers: cors() });
  }

  // If not a free preview, enforce authentication, device session, or bearer token, and course ownership
  if (!lesson.isFreePreview) {
    const authHeader =
      request.headers.get("authorization") ||
      request.headers.get("Authorization");
    const bearerFromHeader = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
    const tokenParam =
      request.nextUrl.searchParams.get("token") ||
      request.nextUrl.searchParams.get("bearer") ||
      bearerFromHeader;

    let bearerUserId: string | null = null;
    let bearerRole: string | null = null;
    if (tokenParam) {
      const secrets = [
        process.env.JWT_SECRET,
        process.env.NEXTAUTH_SECRET,
        process.env.AUTH_SECRET,
      ].filter(Boolean) as string[];

      for (const sec of secrets) {
        try {
          const decoded = jwt.verify(tokenParam, sec) as any;
          if (decoded && (decoded.id || decoded.sub)) {
            bearerUserId = (decoded.id || decoded.sub) as string;
            bearerRole = (decoded.role as string)?.toUpperCase();
            break;
          }
        } catch {
          // try next secret
        }
      }
    }

    const userSession = !bearerUserId ? await auth() : null;
    const userId = userSession?.user?.id || bearerUserId;
    const role = ((userSession?.user as any)?.role || bearerRole)?.toUpperCase();
    const isAdmin = role === "ADMIN";

    if (!userId) {
      return new NextResponse("Unauthorized", { status: 401, headers: cors() });
    }

    if (sessionToken) {
      const deviceSession = await getSession(sessionToken);
      if (!deviceSession || deviceSession.userId !== userId) {
        return new NextResponse("No active device session", { status: 403, headers: cors() });
      }
    }

    if (!isAdmin) {
      const courseId = lesson.chapter?.courseId;
      if (!courseId) {
        return new NextResponse("Course not found for this lesson", { status: 404, headers: cors() });
      }
      const hasAccess = await checkUserCourseAccess(userId, courseId, false);
      if (!hasAccess) {
        return new NextResponse("Forbidden: Course ownership required", { status: 403, headers: cors() });
      }
    }
  }

  const { grant } = await storeMediaKey({ lessonId });
  const origin = request.nextUrl.origin;
  const keyUri = `${origin}/api/v1/media/keyfile?grant=${encodeURIComponent(grant)}`;

  const playlist = buildEncryptedPlaylist({
    keyEndpoint: keyUri,
    baseHlsPath: `/api/media/videos/${lessonId}/index`,
    segmentCount: 1,
    targetDuration: 6,
  });

  return new NextResponse(playlist, {
    status: 200,
    headers: {
      ...cors(),
      "Content-Type": "application/vnd.apple.mpegurl",
      "Cache-Control": "no-store",
    },
  });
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
