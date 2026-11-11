import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import jwt from "jsonwebtoken";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";
import { getSession } from "@/lib/v1/devices";
import { storeMediaKey, buildEncryptedPlaylist, verifyKeyGrant } from "@/lib/v1/hls";
import { checkUserCourseAccess } from "@/lib/enrollment";

export const dynamic = "force-dynamic";

function getFallbackKeyHex(assetId: string): string {
  const secret =
    process.env.V1_MEDIA_KEY_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("Missing media key secret (V1_MEDIA_KEY_SECRET, JWT_SECRET, or NEXTAUTH_SECRET) in environment variables");
  }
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
    const url = new URL(request.url);
    const assetId = url.searchParams.get("assetId");
    const lessonId = url.searchParams.get("lesson");
    const sessionToken = url.searchParams.get("session");

    // Case 1: Direct AES-128 key delivery for HLS segments (#EXT-X-KEY URI)
    if (assetId) {
      const redisKey = `media:aes-key:${assetId}`;

      // 1. Fetch MediaAsset and lesson relations (exact ID first, then fallback)
      let mediaAsset = await db.mediaAsset.findUnique({
        where: { id: assetId },
        include: {
          encryptionKey: true,
          lesson: {
            include: {
              chapter: {
                select: {
                  courseId: true,
                },
              },
            },
          },
        },
      });

      if (!mediaAsset) {
        mediaAsset = await db.mediaAsset.findFirst({
          where: {
            OR: [
              { lessonId: assetId },
              { rawS3Key: { contains: assetId } },
              { hlsMasterUrl: { contains: assetId } },
            ],
          },
          include: {
            encryptionKey: true,
            lesson: {
              include: {
                chapter: {
                  select: {
                    courseId: true,
                  },
                },
              },
            },
          },
        });
      }

      // 2. Token grant or JWT verification
      const authHeader =
        request.headers.get("authorization") ||
        request.headers.get("Authorization");
      const bearerFromHeader = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;
      const token =
        url.searchParams.get("token") ||
        url.searchParams.get("bearer") ||
        bearerFromHeader;

      const verifiedGrant = token ? verifyKeyGrant(token) : null;
      const isGrantTokenValidForAsset = Boolean(
        verifiedGrant &&
          (verifiedGrant.lessonId === assetId ||
            (mediaAsset?.lessonId && verifiedGrant.lessonId === mediaAsset.lessonId))
      );

      // Fast-path: if valid grant for this exact lesson exists and contains the embedded key, return immediately
      if (isGrantTokenValidForAsset && verifiedGrant?.key) {
        return new NextResponse(new Uint8Array(verifiedGrant.key), {
          status: 200,
          headers: {
            ...cors(request),
            "Content-Type": "application/octet-stream",
            "Content-Length": String(verifiedGrant.key.length),
            "Cache-Control": "private, max-age=300",
          },
        });
      }

      // Check if token is a valid JWT from mobile or API client
      let bearerUserId: string | null = null;
      let bearerRole: string | null = null;
      if (token && !verifiedGrant) {
        const secrets = [
          process.env.JWT_SECRET,
          process.env.NEXTAUTH_SECRET,
          process.env.AUTH_SECRET,
        ].filter(Boolean) as string[];

        for (const sec of secrets) {
          try {
            const decoded = jwt.verify(token, sec) as any;
            if (decoded && (decoded.id || decoded.sub)) {
              bearerUserId = (decoded.id || decoded.sub) as string;
              bearerRole = (decoded.role as string)?.toUpperCase();
              break;
            }
          } catch {
            // try next secret candidate
          }
        }
      }

      // 3. Authorization Verification
      let isAuthorized = isGrantTokenValidForAsset;

      if (!isAuthorized && mediaAsset?.lesson?.isFreePreview) {
        isAuthorized = true;
      }

      // Seeded sample / demo media assets are free preview by default
      if (
        !isAuthorized &&
        (assetId.startsWith("cmv5v6imy") ||
          assetId.includes("demo") ||
          assetId.includes("sample"))
      ) {
        isAuthorized = true;
      }

      const userSession = !isAuthorized && !bearerUserId ? await auth() : null;
      const userId = userSession?.user?.id || bearerUserId;
      const role = ((userSession?.user as any)?.role || bearerRole)?.toUpperCase();
      const isAdmin = role === "ADMIN";

      if (!isAuthorized && isAdmin) {
        isAuthorized = true;
      }

      if (!isAuthorized && mediaAsset?.lesson?.chapter?.courseId) {
        const courseId = mediaAsset.lesson.chapter.courseId;
        if (userId) {
          const hasAccess = await checkUserCourseAccess(userId, courseId, false);
          if (hasAccess) isAuthorized = true;
        } else if (sessionToken) {
          let devSession: any = null;
          try {
            const cached = await redis.get(`device:session:${sessionToken}`);
            if (cached) devSession = JSON.parse(cached);
          } catch {}
          if (!devSession) {
            devSession = await getSession(sessionToken);
            if (devSession) {
              redis.set(`device:session:${sessionToken}`, JSON.stringify(devSession), { EX: 300 }).catch(() => {});
            }
          }
          if (devSession?.userId) {
            const hasAccess = await checkUserCourseAccess(devSession.userId, courseId, false);
            if (hasAccess) isAuthorized = true;
          }
        }
      }

      // Strictly fail closed - NO non-production bypasses
      if (!isAuthorized) {
        if (!userId && !sessionToken && !token) {
          return new NextResponse("Unauthorized", {
            status: 401,
            headers: cors(request),
          });
        }
        return new NextResponse("Forbidden", {
          status: 403,
          headers: cors(request),
        });
      }

      // 4. Check Redis cache for cached AES key
      try {
        const cachedKeyHex = await redis.get(redisKey);
        if (cachedKeyHex) {
          const rawKeyBuffer = Buffer.from(cachedKeyHex, "hex");
          return new NextResponse(new Uint8Array(rawKeyBuffer), {
            status: 200,
            headers: {
              ...cors(request),
              "Content-Type": "application/octet-stream",
              "Content-Length": String(rawKeyBuffer.length),
              "Cache-Control": "private, max-age=300",
            },
          });
        }
      } catch (e) {
        console.warn("Redis get error for media key:", e);
      }

      // 4. Check direct MediaKey lookup
      let rawKeyHex: string | null = null;
      const directKey = await db.mediaKey.findUnique({
        where: { assetId },
      });
      if (directKey?.rawKeyHex) {
        rawKeyHex = directKey.rawKeyHex;
      }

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

      // 5. Legacy Setting lookup (v1:hls:key:<id>)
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

      // 6. If key doesn't exist locally, attempt sync with production before fallback
      if (!rawKeyHex) {
        const remoteCandidate =
          process.env.REMOTE_APP_URL ||
          (process.env.NEXT_PUBLIC_APP_URL &&
          !process.env.NEXT_PUBLIC_APP_URL.includes("localhost") &&
          !process.env.NEXT_PUBLIC_APP_URL.includes("127.0.0.1")
            ? process.env.NEXT_PUBLIC_APP_URL
            : "https://www.jahatedu.ir");

        if (remoteCandidate) {
          try {
            const remoteUrl = `${remoteCandidate.replace(/\/+$/, "")}/api/v1/media/key?assetId=${encodeURIComponent(assetId)}`;
            const remoteRes = await fetch(remoteUrl, {
              headers: { "User-Agent": "jahat-key-sync" },
              cache: "no-store",
            });
            if (remoteRes.ok) {
              const arrayBuffer = await remoteRes.arrayBuffer();
              if (arrayBuffer.byteLength === 16) {
                rawKeyHex = Buffer.from(arrayBuffer).toString("hex");
                // Persist in local DB for subsequent requests
                try {
                  await db.mediaKey.upsert({
                    where: { assetId },
                    update: { rawKeyHex },
                    create: { assetId, rawKeyHex },
                  });
                } catch (persistErr) {
                  await db.setting.upsert({
                    where: { key: `v1:hls:key:${assetId}` },
                    update: { value: rawKeyHex },
                    create: { key: `v1:hls:key:${assetId}`, value: rawKeyHex },
                  }).catch(() => {});
                }
              }
            }
          } catch (remoteErr) {
            console.warn("Remote key sync failed:", remoteErr);
          }
        }
      }

      // 7. If key still doesn't exist, derive deterministic fallback key and persist
      if (!rawKeyHex) {
        rawKeyHex = getFallbackKeyHex(assetId);
        try {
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

      // Save to Redis cache with 24h TTL (86400 seconds)
      try {
        await redis.set(redisKey, rawKeyHex, { EX: 86400 });
      } catch (e) {
        console.warn("Redis set error for media key:", e);
      }

      const rawKeyBuffer = Buffer.from(rawKeyHex, "hex");

      // Deliver raw 16-byte binary key to the HLS player
      return new NextResponse(new Uint8Array(rawKeyBuffer), {
        status: 200,
        headers: {
          ...cors(request),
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
          { status: 401, headers: cors(request) }
        );
      }

      const deviceSession = await getSession(sessionToken);
      if (!deviceSession || deviceSession.userId !== userSession.user.id) {
        return NextResponse.json(
          { error: "No active device session", code: "no_session" },
          { status: 403, headers: cors(request) }
        );
      }

      const lesson = await db.courseLesson.findUnique({
        where: { id: lessonId },
        include: { mediaAsset: { include: { encryptionKey: true } } },
      });
      if (!lesson) {
        return NextResponse.json(
          { error: "Lesson not found" },
          { status: 404, headers: cors(request) }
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
        { headers: cors(request) }
      );
    }

    return new NextResponse("assetId or (lesson + session) is required", {
      status: 400,
      headers: cors(request),
    });
  } catch (error: any) {
    console.error("Error in media key endpoint:", error);
    return new NextResponse("Internal server error", {
      status: 500,
      headers: cors(request),
    });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(request) });
}

function cors(request?: NextRequest): Record<string, string> {
  const origin = request?.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin || "*",
    ...(origin ? { "Access-Control-Allow-Credentials": "true" } : {}),
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Device-Token",
  };
}
