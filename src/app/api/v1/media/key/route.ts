import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSession } from "@/lib/v1/devices";
import { storeMediaKey, buildEncryptedPlaylist } from "@/lib/v1/hls";

export const dynamic = "force-dynamic";

function getFallbackKeyHex(assetId: string): string {
  const secret =
    process.env.V1_MEDIA_KEY_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "jahat-v1-insecure-key";
  return createHmac("sha256", secret)
    .update(assetId)
    .digest("hex")
    .slice(0, 32); // 16 bytes = 32 hex chars
}

/**
 * GET /api/v1/media/key?assetId=<assetId> OR ?lesson=<lessonId>&session=<deviceSessionToken>
 *
 * Distributes the 16-byte AES-128 HLS decryption key to authorized players.
 */
export async function GET(request: NextRequest) {
  try {
    const assetId = request.nextUrl.searchParams.get("assetId");
    const lessonId = request.nextUrl.searchParams.get("lesson");
    const sessionToken = request.nextUrl.searchParams.get("session");

    // Case 1: Direct AES-128 key delivery for HLS segments (#EXT-X-KEY URI)
    if (assetId) {
      // 1. Check direct MediaKey lookup
      let rawKeyHex: string | null = null;
      const directKey = await db.mediaKey.findUnique({
        where: { assetId },
      });
      if (directKey?.rawKeyHex) {
        rawKeyHex = directKey.rawKeyHex;
      }

      // 2. Lookup associated MediaAsset & relations
      const mediaAsset = await db.mediaAsset.findFirst({
        where: {
          OR: [
            { id: assetId },
            { rawS3Key: { contains: assetId } },
            { hlsMasterUrl: { contains: assetId } },
          ],
        },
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

      if (!rawKeyHex && mediaAsset?.encryptionKey?.rawKeyHex) {
        rawKeyHex = mediaAsset.encryptionKey.rawKeyHex;
      } else if (!rawKeyHex && mediaAsset?.id) {
        const keyByAsset = await db.mediaKey.findUnique({
          where: { assetId: mediaAsset.id },
        });
        if (keyByAsset?.rawKeyHex) {
          rawKeyHex = keyByAsset.rawKeyHex;
        }
      }

      // 3. Legacy Setting lookup (v1:hls:key:<id>)
      if (!rawKeyHex) {
        const legacyKeys = [`v1:hls:key:${assetId}`];
        if (mediaAsset?.lessonId) {
          legacyKeys.push(`v1:hls:key:${mediaAsset.lessonId}`);
        }
        const setting = await db.setting.findFirst({
          where: { key: { in: legacyKeys } },
        });
        if (setting?.value) {
          rawKeyHex =
            setting.value.length === 32
              ? setting.value
              : Buffer.from(setting.value, "base64url").toString("hex");
        }
      }

      // 4. Access Authorization Check
      const userSession = await auth();
      const role = userSession?.user?.role;
      const isStaffOrAdmin =
        role === "ADMIN" || role === "SUPER_WRITER" || role === "WRITER";
      const isFreePreview = mediaAsset?.lesson?.isFreePreview;

      // Allow if: Staff/Admin OR Free Preview OR Authenticated User OR Valid Device Session
      if (!isStaffOrAdmin && !isFreePreview) {
        if (!userSession?.user?.id) {
          if (sessionToken) {
            const devSession = await getSession(sessionToken);
            if (!devSession) {
              return new NextResponse("Unauthorized", {
                status: 401,
                headers: cors(),
              });
            }
          } else {
            return new NextResponse("Unauthorized", {
              status: 401,
              headers: cors(),
            });
          }
        }
      }

      // 5. If key still doesn't exist in DB, derive deterministic fallback key and persist
      if (!rawKeyHex) {
        rawKeyHex = getFallbackKeyHex(assetId);
        try {
          // If mediaAsset exists in DB, persist key for future lookups
          if (mediaAsset?.id) {
            await db.mediaKey.upsert({
              where: { assetId: mediaAsset.id },
              update: { rawKeyHex },
              create: { assetId: mediaAsset.id, rawKeyHex },
            });
          }
        } catch (e) {
          console.warn("Could not persist fallback mediaKey:", e);
        }
      }

      const rawKeyBuffer = Buffer.from(rawKeyHex, "hex");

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
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401, headers: cors() }
        );
      }

      const deviceSession = await getSession(sessionToken);
      if (!deviceSession || deviceSession.userId !== userSession.user.id) {
        return NextResponse.json(
          { error: "No active device session", code: "no_session" },
          { status: 403, headers: cors() }
        );
      }

      const lesson = await db.courseLesson.findUnique({
        where: { id: lessonId },
        include: { mediaAsset: { include: { encryptionKey: true } } },
      });
      if (!lesson) {
        return NextResponse.json(
          { error: "Lesson not found" },
          { status: 404, headers: cors() }
        );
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

      return NextResponse.json(
        {
          lessonId: lesson.id,
          grant,
          expiresAt,
          keyUri: keyEndpoint,
          playlist,
        },
        { headers: cors() }
      );
    }

    return new NextResponse("assetId or (lesson + session) is required", {
      status: 400,
      headers: cors(),
    });
  } catch (error: any) {
    console.error("Error in media key endpoint:", error);
    return new NextResponse("Internal server error", {
      status: 500,
      headers: cors(),
    });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors() });
}

function cors(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Device-Token",
  };
}
