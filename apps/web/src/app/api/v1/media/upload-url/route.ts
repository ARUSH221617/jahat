import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import {
  s3GetPresignedUploadUrl,
  s3CreateMultipartUpload,
  s3GetPresignedPartUrl,
  s3CompleteMultipartUpload,
  s3AbortMultipartUpload,
  s3ListParts,
  getKeyFromUrl,
} from "@/lib/s3-storage";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/media/upload-url
 *
 * Handles video asset registration and generating direct / multipart presigned S3 upload URLs.
 * Actions supported:
 * 1. "single": returns a single PUT presigned URL for direct file upload (<= 100MB)
 * 2. "init-multipart": starts a multipart upload session for large video files
 * 3. "get-part-url": generates a presigned URL for a specific chunk/part
 * 4. "complete-multipart": finalizes the multipart upload and creates or updates MediaAsset
 * 5. "abort-multipart": cancels the multipart upload
 * 6. "register-existing": registers an existing video file from S3 / Media Library for transcoding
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
    const {
      action = "single",
      filename,
      contentType = "video/mp4",
      lessonId,
      title,
      fileSize,
      url,
    } = body;

    // 1. Register Existing Video (from Admin Media Library)
    if (action === "register-existing") {
      const targetUrlOrKey = url || filename;
      if (!targetUrlOrKey) {
        return NextResponse.json({ error: "url or filename is required" }, { status: 400 });
      }

      const realKey = getKeyFromUrl(targetUrlOrKey);
      const parsedFilename = realKey.split("/").pop() || "video.mp4";

      // Check if MediaAsset already exists with this raw key
      let mediaAsset = await db.mediaAsset.findFirst({
        where: { rawS3Key: realKey },
      });

      if (!mediaAsset) {
        mediaAsset = await db.mediaAsset.create({
          data: {
            title: title || parsedFilename,
            originalFilename: parsedFilename,
            rawS3Key: realKey,
            fileSize: fileSize ? BigInt(fileSize) : BigInt(0),
            status: "QUEUED",
            lessonId: lessonId || undefined,
          },
        });
      } else {
        mediaAsset = await db.mediaAsset.update({
          where: { id: mediaAsset.id },
          data: {
            status: "QUEUED",
            errorMessage: null,
            lessonId: lessonId || mediaAsset.lessonId || undefined,
          },
        });
      }

      return NextResponse.json({
        success: true,
        assetId: mediaAsset.id,
        rawS3Key: realKey,
        status: mediaAsset.status,
      });
    }

    const clientHost =
      request.headers.get("x-forwarded-host") || request.headers.get("host");

    // 2. Direct Single File Upload
    if (action === "single") {
      if (!filename) {
        return NextResponse.json({ error: "filename is required" }, { status: 400 });
      }

      const { uploadUrl, fileUrl, pathname } = await s3GetPresignedUploadUrl(
        filename,
        contentType,
        "raw-videos",
        1800, // 30 minutes
        clientHost
      );

      // Create a DRAFT MediaAsset record
      const mediaAsset = await db.mediaAsset.create({
        data: {
          title: title || filename,
          originalFilename: filename,
          rawS3Key: pathname,
          fileSize: fileSize ? BigInt(fileSize) : BigInt(0),
          status: "UPLOADING",
          lessonId: lessonId || undefined,
        },
      });

      return NextResponse.json({
        assetId: mediaAsset.id,
        uploadUrl,
        fileUrl,
        rawS3Key: pathname,
      });
    }

    // 3. Multipart Upload Initialization
    if (action === "init-multipart") {
      if (!filename) {
        return NextResponse.json({ error: "filename is required" }, { status: 400 });
      }

      const { uploadId, key } = await s3CreateMultipartUpload(filename, contentType, "raw-videos");

      // Register or update MediaAsset record
      const mediaAsset = await db.mediaAsset.create({
        data: {
          title: title || filename,
          originalFilename: filename,
          rawS3Key: key,
          fileSize: fileSize ? BigInt(fileSize) : BigInt(0),
          status: "UPLOADING",
          lessonId: lessonId || undefined,
        },
      });

      return NextResponse.json({
        assetId: mediaAsset.id,
        uploadId,
        key,
      });
    }

    // 4. Get Part Presigned URL
    if (action === "get-part-url") {
      const { key, uploadId, partNumber } = body;
      if (!key || !uploadId || !partNumber) {
        return NextResponse.json(
          { error: "key, uploadId and partNumber are required" },
          { status: 400 }
        );
      }

      const partUrl = await s3GetPresignedPartUrl(
        key,
        uploadId,
        Number(partNumber),
        3600,
        clientHost
      );
      return NextResponse.json({ partUrl, partNumber });
    }

    // 5. Complete Multipart Upload
    if (action === "complete-multipart") {
      const { key, uploadId, parts, assetId } = body;
      if (!key || !uploadId || !parts || !Array.isArray(parts)) {
        return NextResponse.json(
          { error: "key, uploadId and parts array are required" },
          { status: 400 }
        );
      }

      const { fileUrl } = await s3CompleteMultipartUpload(key, uploadId, parts);

      if (assetId) {
        await db.mediaAsset.update({
          where: { id: assetId },
          data: {
            status: "QUEUED",
            rawS3Key: key,
          },
        });
      }

      return NextResponse.json({
        success: true,
        fileUrl,
        key,
        assetId,
      });
    }

    // 6. Abort Multipart Upload
    if (action === "abort-multipart") {
      const { key, uploadId, assetId } = body;
      if (key && uploadId) {
        await s3AbortMultipartUpload(key, uploadId);
      }

      if (assetId) {
        await db.mediaAsset.update({
          where: { id: assetId },
          data: { status: "FAILED", errorMessage: "Upload aborted by client" },
        });
      }

      return NextResponse.json({ success: true, message: "Multipart upload aborted" });
    }

    // 7. List Uploaded Parts
    if (action === "list-parts") {
      const { key, uploadId } = body;
      if (!key || !uploadId) {
        return NextResponse.json({ error: "key and uploadId are required" }, { status: 400 });
      }

      const parts = await s3ListParts(key, uploadId);
      return NextResponse.json({ parts });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Error in upload-url route:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process upload request" },
      { status: 500 }
    );
  }
}
