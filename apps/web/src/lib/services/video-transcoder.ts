import { Queue, Worker, Job } from "bullmq";
import { bullMqConnection } from "@/lib/redis";
import { db } from "@/lib/db";
import { getS3Client, getPublicUrl, getKeyFromUrl } from "@/lib/s3-storage";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { generateAes128Key } from "@/lib/v1/hls";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import os from "os";

const execFileAsync = promisify(execFile);

export interface VideoTranscodeJobData {
  assetId: string;
  rawS3Key: string;
  resolutions?: string[]; // e.g. ["360p", "480p", "720p", "1080p"]
}

export const VIDEO_TRANSCODE_QUEUE_NAME = "video-transcoding-queue";

// Create queue instance
let transcodeQueue: Queue<VideoTranscodeJobData> | null = null;

export function getVideoTranscodeQueue(): Queue<VideoTranscodeJobData> {
  if (!transcodeQueue) {
    transcodeQueue = new Queue<VideoTranscodeJobData>(VIDEO_TRANSCODE_QUEUE_NAME, {
      connection: bullMqConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }
  return transcodeQueue;
}

/**
 * Enqueue a video for transcoding
 */
export async function enqueueVideoTranscoding(data: VideoTranscodeJobData) {
  const queue = getVideoTranscodeQueue();
  await db.mediaAsset.update({
    where: { id: data.assetId },
    data: {
      status: "QUEUED",
      encodingProgress: 0,
      errorMessage: null,
    },
  });

  const job = await queue.add(`transcode-${data.assetId}`, data);
  return job;
}

interface StreamProfile {
  name: string;
  width: number;
  height: number;
  bitrate: string;
  maxrate: string;
  bufsize: string;
  audioBitrate: string;
}

const ALL_PROFILES: Record<string, StreamProfile> = {
  "1080p": {
    name: "1080p",
    width: 1920,
    height: 1080,
    bitrate: "4500k",
    maxrate: "5000k",
    bufsize: "7500k",
    audioBitrate: "192k",
  },
  "720p": {
    name: "720p",
    width: 1280,
    height: 720,
    bitrate: "2500k",
    maxrate: "3000k",
    bufsize: "4500k",
    audioBitrate: "128k",
  },
  "480p": {
    name: "480p",
    width: 854,
    height: 480,
    bitrate: "1200k",
    maxrate: "1500k",
    bufsize: "2400k",
    audioBitrate: "96k",
  },
  "360p": {
    name: "360p",
    width: 640,
    height: 360,
    bitrate: "600k",
    maxrate: "800k",
    bufsize: "1200k",
    audioBitrate: "64k",
  },
};

/**
 * Probes video using ffprobe to get duration, width, height, and bitrate
 */
export async function probeVideo(filePath: string): Promise<{
  durationSec: number;
  width: number;
  height: number;
  bitrate: number;
}> {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error",
      "-show_entries", "format=duration,bit_rate:stream=width,height",
      "-of", "json",
      filePath,
    ]);

    const info = JSON.parse(stdout);
    const videoStream = info.streams?.find((s: any) => s.width && s.height) || info.streams?.[0];
    const duration = Math.round(parseFloat(info.format?.duration || "0"));
    const width = parseInt(videoStream?.width || "1280", 10);
    const height = parseInt(videoStream?.height || "720", 10);
    const bitrate = parseInt(info.format?.bit_rate || "0", 10);

    return { durationSec: duration, width, height, bitrate };
  } catch (error) {
    console.warn("ffprobe failed or not in PATH, falling back to default estimates:", error);
    return { durationSec: 0, width: 1280, height: 720, bitrate: 2500000 };
  }
}

/**
 * Core Transcoding Logic executing probe, AES encryption, multi-bitrate HLS, thumbnail generation & upload
 */
export async function executeTranscodePipeline(
  data: VideoTranscodeJobData,
  onProgress?: (pct: number) => Promise<void> | void
): Promise<void> {
  const { assetId, rawS3Key } = data;
  const cleanS3Key = getKeyFromUrl(rawS3Key);
  const tempDir = path.join(os.tmpdir(), `jahat-transcode-${assetId}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const updateProgress = async (pct: number) => {
    await db.mediaAsset.update({
      where: { id: assetId },
      data: { encodingProgress: pct },
    });
    if (onProgress) await onProgress(pct);
  };

  try {
    // 1. Mark as PROCESSING in DB
    await db.mediaAsset.update({
      where: { id: assetId },
      data: {
        status: "PROCESSING",
        encodingProgress: 5,
        errorMessage: null,
      },
    });
    await updateProgress(5);

    // 2. Download raw video from S3/MinIO
    const { client: s3Client, bucketName } = await getS3Client();
    const rawLocalPath = path.join(tempDir, "input_raw.mp4");

    const getCmd = new GetObjectCommand({
      Bucket: bucketName,
      Key: cleanS3Key,
    });
    const s3Object = await s3Client.send(getCmd);
    const writeStream = fs.createWriteStream(rawLocalPath);

    if (s3Object.Body && "pipe" in (s3Object.Body as any)) {
      await new Promise((resolve, reject) => {
        (s3Object.Body as any).pipe(writeStream);
        writeStream.on("finish", () => resolve(true));
        writeStream.on("error", reject);
      });
    } else if (s3Object.Body) {
      const bytes = await s3Object.Body.transformToByteArray();
      fs.writeFileSync(rawLocalPath, Buffer.from(bytes));
    }

    await updateProgress(15);

    // 3. Probe video metadata
    const probe = await probeVideo(rawLocalPath);

    // 4. Generate 16-byte AES-128 Encryption Key & Key Info file
    const aesKey = generateAes128Key();
    const keyHex = aesKey.toString("hex");
    const keyFilePath = path.join(tempDir, "enc.key");
    fs.writeFileSync(keyFilePath, aesKey);

    // Key URL serving endpoint
    const appOrigin = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://jahatedu.ir";
    const keyUri = `${appOrigin}/api/v1/media/key?assetId=${assetId}`;
    const keyInfoPath = path.join(tempDir, "enc.keyinfo");
    // Format: Key URI \n Key file path \n IV
    fs.writeFileSync(keyInfoPath, `${keyUri}\n${keyFilePath}\n00000000000000000000000000000000`);

    // Store key securely in DB
    await db.mediaKey.upsert({
      where: { assetId },
      update: { rawKeyHex: keyHex },
      create: { assetId, rawKeyHex: keyHex },
    });

    // 5. Determine applicable profiles based on probe height
    const availableHeights = Object.entries(ALL_PROFILES)
      .filter(([_, profile]) => profile.height <= Math.max(probe.height, 480))
      .map(([name, profile]) => profile);

    const activeProfiles = availableHeights.length > 0 ? availableHeights : [ALL_PROFILES["480p"]];

    await db.mediaAsset.update({
      where: { id: assetId },
      data: {
        durationSec: probe.durationSec,
        resolutions: activeProfiles.map((p) => p.name),
        encodingProgress: 25,
      },
    });
    if (onProgress) await onProgress(25);

    // 6. Transcode to multi-bitrate encrypted HLS streams
    const hlsOutDir = path.join(tempDir, "hls");
    fs.mkdirSync(hlsOutDir, { recursive: true });

    // Generate thumbnails (Poster)
    const thumbnailPath = path.join(tempDir, "thumbnail.jpg");
    try {
      await execFileAsync("ffmpeg", [
        "-y",
        "-ss", `${Math.min(5, Math.floor(probe.durationSec / 2))}`,
        "-i", rawLocalPath,
        "-vframes", "1",
        "-q:v", "2",
        thumbnailPath,
      ]);
    } catch (e) {
      console.warn("FFmpeg thumbnail generation failed:", e);
    }

    // Transcode each profile
    const masterPlaylistEntries: string[] = ["#EXTM3U", "#EXT-X-VERSION:3"];

    let profileIndex = 0;
    for (const profile of activeProfiles) {
      const streamDir = path.join(hlsOutDir, profile.name);
      fs.mkdirSync(streamDir, { recursive: true });

      const ffmpegArgs = [
        "-y",
        "-i", rawLocalPath,
        "-vf", `scale=w=${profile.width}:h=${profile.height}:force_original_aspect_ratio=decrease:force_divisible_by=2`,
        "-c:v", "libx264",
        "-preset", "fast",
        "-b:v", profile.bitrate,
        "-maxrate", profile.maxrate,
        "-bufsize", profile.bufsize,
        "-c:a", "aac",
        "-b:a", profile.audioBitrate,
        "-hls_time", "6",
        "-hls_list_size", "0",
        "-hls_playlist_type", "vod",
        "-hls_key_info_file", keyInfoPath,
        "-hls_segment_filename", path.join(streamDir, "segment_%03d.ts"),
        path.join(streamDir, "index.m3u8"),
      ];

      try {
        await execFileAsync("ffmpeg", ffmpegArgs);
      } catch (err: any) {
        console.error(`FFmpeg failed for profile ${profile.name}:`, err);
        throw new Error(`Transcoding failed for profile ${profile.name}: ${err.message}`);
      }

      const bandwidth = parseInt(profile.bitrate.replace("k", "")) * 1000 + parseInt(profile.audioBitrate.replace("k", "")) * 1000;
      masterPlaylistEntries.push(
        `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},RESOLUTION=${profile.width}x${profile.height}`,
        `${profile.name}/index.m3u8`
      );

      profileIndex++;
      const progress = 25 + Math.round((profileIndex / activeProfiles.length) * 50);
      await updateProgress(progress);
    }

    // Write master.m3u8
    const masterPlaylistPath = path.join(hlsOutDir, "master.m3u8");
    fs.writeFileSync(masterPlaylistPath, masterPlaylistEntries.join("\n"));

    await updateProgress(80);

    // 7. Upload HLS files, thumbnails to S3 Storage under destination prefix
    const destinationPrefix = `hls/${assetId}`;

    // Upload Thumbnail
    let s3ThumbnailUrl: string | null = null;
    if (fs.existsSync(thumbnailPath)) {
      const thumbKey = `${destinationPrefix}/thumbnail.jpg`;
      const thumbBuffer = fs.readFileSync(thumbnailPath);
      await s3Client.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: thumbKey,
          Body: thumbBuffer,
          ContentType: "image/jpeg",
        })
      );
      s3ThumbnailUrl = getPublicUrl(thumbKey);
    }

    // Recursively upload HLS Directory
    async function uploadDirectoryToS3(dir: string, prefix: string) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const s3Key = `${prefix}/${entry.name}`;
        if (entry.isDirectory()) {
          await uploadDirectoryToS3(fullPath, s3Key);
        } else {
          const fileData = fs.readFileSync(fullPath);
          const contentType = entry.name.endsWith(".m3u8")
            ? "application/vnd.apple.mpegurl"
            : entry.name.endsWith(".ts")
            ? "video/MP2T"
            : "application/octet-stream";

          await s3Client.send(
            new PutObjectCommand({
              Bucket: bucketName,
              Key: s3Key,
              Body: fileData,
              ContentType: contentType,
            })
          );
        }
      }
    }

    await uploadDirectoryToS3(hlsOutDir, destinationPrefix);

    const masterS3Key = `${destinationPrefix}/master.m3u8`;
    const masterHlsUrl = getPublicUrl(masterS3Key);

    // 8. Update DB to READY
    const updatedAsset = await db.mediaAsset.update({
      where: { id: assetId },
      data: {
        status: "READY",
        encodingProgress: 100,
        hlsMasterUrl: masterHlsUrl,
        thumbnailUrl: s3ThumbnailUrl,
        errorMessage: null,
      },
    });

    // If linked to a lesson, synchronize video URL and thumbnail
    if (updatedAsset.lessonId) {
      await db.courseLesson.update({
        where: { id: updatedAsset.lessonId },
        data: {
          videoUrl: masterHlsUrl,
          thumbnailImage: s3ThumbnailUrl || undefined,
          duration: Math.ceil(probe.durationSec / 60) || undefined,
        },
      });
    }

    await updateProgress(100);
  } catch (error: any) {
    console.error(`Transcoding job error for asset ${assetId}:`, error);
    const readableError =
      error?.Code === "NoSuchKey" || error?.message?.includes("NoSuchKey")
        ? `فایل خام ویدیو در باکت S3 یافت نشد (${cleanS3Key}). لطفاً ویدیو را مجدداً بارگذاری کنید.`
        : error.message || "Unknown transcoding error";

    await db.mediaAsset.update({
      where: { id: assetId },
      data: {
        status: "FAILED",
        errorMessage: readableError,
      },
    });
    throw error;
  } finally {
    // Cleanup temporary files
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    } catch (e) {
      console.warn(`Failed to clean up temp directory ${tempDir}:`, e);
    }
  }
}

/**
 * Helper to trigger transcoding directly (synchronously or as an async task without BullMQ queue if needed)
 */
export async function processVideoTranscodingDirectly(data: VideoTranscodeJobData) {
  return executeTranscodePipeline(data);
}
