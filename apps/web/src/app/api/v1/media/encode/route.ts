import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import {
  enqueueVideoTranscoding,
  getVideoTranscodeQueue,
  processVideoTranscodingDirectly,
} from "@/lib/services/video-transcoder";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/media/encode
 * Trigger background HLS transcoding job for a previously uploaded MediaAsset
 * Actions:
 * - "start" (default): Start/Retry video transcoding
 * - "stop" / "reset": Stop/Reset stuck queued or processing state
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any)?.role?.toUpperCase() || "";
    const isStaff =
      userRole === "ADMIN" ||
      (await hasPermission(userRole, "media.access")) ||
      (await hasPermission(userRole, "courses.access"));

    if (!isStaff) {
      return NextResponse.json(
        { error: "Forbidden: Staff permission required (media.access or courses.access)" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { assetId, resolutions, action = "start" } = body;

    if (!assetId) {
      return NextResponse.json({ error: "assetId is required" }, { status: 400 });
    }

    const asset = await db.mediaAsset.findUnique({
      where: { id: assetId },
    });

    if (!asset) {
      return NextResponse.json({ error: "Media asset not found" }, { status: 404 });
    }

    // Stop / Reset Action for stuck or queued states
    if (action === "stop" || action === "reset") {
      await db.mediaAsset.update({
        where: { id: assetId },
        data: {
          status: "FAILED",
          encodingProgress: 0,
          errorMessage: "عملیات انکودینگ توسط کاربر لغو و متوقف شد.",
        },
      });

      return NextResponse.json({
        success: true,
        message: "Transcoding stopped successfully",
        assetId: asset.id,
        status: "FAILED",
      });
    }

    if (!asset.rawS3Key) {
      return NextResponse.json(
        { error: "Media asset does not have a raw uploaded file key" },
        { status: 400 }
      );
    }

    // Update status to PROCESSING immediately in DB
    await db.mediaAsset.update({
      where: { id: assetId },
      data: {
        status: "PROCESSING",
        encodingProgress: 5,
        errorMessage: null,
      },
    });

    // Prefer dedicated BullMQ transcoder-worker (or GitHub Actions) when available;
    // fall back to direct in-process transcoding only when no worker is connected.
    // Running both simultaneously causes a race condition where two FFmpeg processes
    // generate different AES-128 keys and overwrite each other's HLS segments in S3.
    let handledByQueue = false;
    try {
      const queue = getVideoTranscodeQueue();
      const workers = await queue.getWorkers();
      if (
        workers.length > 0 ||
        process.env.TRANSCODER_BACKEND === "github-actions"
      ) {
        await enqueueVideoTranscoding({
          assetId: asset.id,
          rawS3Key: asset.rawS3Key,
          resolutions: resolutions || ["360p", "480p", "720p", "1080p"],
        });
        handledByQueue = true;
      }
    } catch (e) {
      // Ignore BullMQ error and fall back to direct processing
    }

    if (!handledByQueue) {
      processVideoTranscodingDirectly({
        assetId: asset.id,
        rawS3Key: asset.rawS3Key,
        resolutions: resolutions || ["360p", "480p", "720p", "1080p"],
      }).catch((directErr) => {
        console.error(`Background transcoding failed for asset ${asset.id}:`, directErr);
      });
    }

    return NextResponse.json({
      success: true,
      message: "Transcoding process started in background",
      assetId: asset.id,
      status: "PROCESSING",
    });
  } catch (error: any) {
    console.error("Error handling encoding job:", error);
    return NextResponse.json(
      { error: error.message || "Failed to handle transcoding job" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/v1/media/encode?assetId=<id>
 * Poll encoding progress and status for a media asset
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any)?.role?.toUpperCase() || "";
    const isStaff =
      userRole === "ADMIN" ||
      (await hasPermission(userRole, "media.access")) ||
      (await hasPermission(userRole, "courses.access"));

    if (!isStaff) {
      return NextResponse.json(
        { error: "Forbidden: Staff permission required" },
        { status: 403 }
      );
    }

    const assetId = request.nextUrl.searchParams.get("assetId");

    if (!assetId) {
      return NextResponse.json({ error: "assetId is required" }, { status: 400 });
    }

    const asset = await db.mediaAsset.findUnique({
      where: { id: assetId },
      select: {
        id: true,
        title: true,
        originalFilename: true,
        status: true,
        encodingProgress: true,
        hlsMasterUrl: true,
        thumbnailUrl: true,
        durationSec: true,
        resolutions: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!asset) {
      return NextResponse.json({ error: "Media asset not found" }, { status: 404 });
    }

    return NextResponse.json({
      asset,
    });
  } catch (error: any) {
    console.error("Error fetching encoding status:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch encoding status" },
      { status: 500 }
    );
  }
}
