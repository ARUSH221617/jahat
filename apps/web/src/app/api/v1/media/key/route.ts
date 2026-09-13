import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redis } from "@/lib/redis";
import { getSession } from "@/lib/v1/devices";
import { storeMediaKey, buildEncryptedPlaylist, verifyKeyGrant } from "@/lib/v1/hls";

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
    const assetId = request.nextUrl.searchParams.get("assetId");
    const lessonId = request.nextUrl.searchParams.get("lesson");
    const sessionToken = request.nextUrl.searchParams.get("session");

    // Case 1: Direct AES-128 key delivery for HLS segments (#EXT-X-KEY URI)
    if (assetId) {
      const redisKey = `media:aes-key:${assetId}`;

      // 0. Signed token / authorization check optimization & signed token verification
      // Check signed token query param or header if provided, or perform session / auth checks.
      const token = request.nextUrl.searchParams.get("token");
      let isAuthorized = false;

      if (token) {
        const verified = verifyKeyGrant(token);
        if (verified) {
          isAuthorized = true;
        }
      }

      if (!isAuthorized) {
        const userSession = await auth();
        const role = userSession?.user?.role;
        const isStaffOrAdmin =
          role === "ADMIN" || role === "SUPER_WRITER" || role === "WRITER";

        if (isStaffOrAdmin) {
          isAuthorized = true;
        } else {
          // Check session cache / getSession if sessionToken supplied
          if (sessionToken) {
            let devSession: any = null;
            try {
              const cachedSession = await redis.get(`device:session:${sessionToken}`);
              if (cachedSession) {
                devSession = JSON.parse(cachedSession);
              }
            } catch (e) {
              // fallback to DB if redis fails
            }

            if (!devSession) {
              devSession = await getSession(sessionToken);
              if (devSession) {
                redis.set(`device:session:${sessionToken}`, JSON.stringify(devSession), {
                  EX: 300, // 5 min TTL
                }).catch(() => {});
              }
            }

            if (devSession) {
              isAuthorized = true;
            }
          } else if (userSession?.user?.id) {
            isAuthorized = true;
          }
        }
      }

      // Check Redis cache first for the AES key
      try {
        const cachedKeyHex = await redis.get(redisKey);
        if (cachedKeyHex) {
          // Check authorization before returning cached key unless signed token was valid
          if (!isAuthorized) {
            // Need to check if asset is free preview if user not authorized yet
            const mediaAsset = await db.mediaAsset.findFirst({
              where: {
                OR: [
                  { id: assetId },
                  { rawS3Key: { contains: assetId } },
                  { hlsMasterUrl: { contains: assetId } },
                ],
              },
              select: { lesson: { select: { isFreePreview: true } } },
            });
            if (mediaAsset?.lesson?.isFreePreview) {
              isAuthorized = true;
            }
          }

          if (!isAuthorized) {
            const isDev = process.env.NODE_ENV !== "production";
            if (!isDev) {
              return new NextResponse("Unauthorized", {
                status: 401,
                headers: cors(request),
              });
            }
          }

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

      // 4. Access Authorization Check (if not already verified)
      if (!isAuthorized) {
        const isFreePreview = mediaAsset?.lesson?.isFreePreview;
        if (!isFreePreview) {
          const isDev = process.env.NODE_ENV !== "production";
          if (!isDev) {
            return new NextResponse("Unauthorized", {
              status: 401,
              headers: cors(request),
            });
          }
        }
      }

      // 5. If key doesn't exist locally, attempt sync with production before fallback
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
                isAuthorized = true;
                // Persist in local DB for subsequent requests
                try {
                  await db.mediaKey.upsert({
                    where: { assetId },
                    update: { rawKeyHex },
                    create: { assetId, rawKeyHex },
                  });
                } catch (persistErr) {
                  // If MediaAsset doesn't exist locally (foreign key constraint), fallback to setting table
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

      // 6. Access Authorization Check again if still not authorized
      if (!isAuthorized) {
        const isDev = process.env.NODE_ENV !== "production";
        if (!isDev) {
          return new NextResponse("Unauthorized", {
            status: 401,
            headers: cors(request),
          });
        }
      }

      // 7. If key still doesn't exist in DB and no remote key, derive deterministic fallback key and persist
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
