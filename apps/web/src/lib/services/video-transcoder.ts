import { Queue, Worker, Job } from "bullmq";
import { bullMqConnection } from "@/lib/redis";
import { db } from "@/lib/db";
import { getS3Client, getPublicUrl, getKeyFromUrl } from "@/lib/s3-storage";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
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
 * Dispatch transcode job to GitHub Actions via repository_dispatch
 */
export async function dispatchGitHubTranscodeJob(data: VideoTranscodeJobData): Promise<boolean> {
  const token = process.env.GITHUB_TRANSCODE_TOKEN || process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_TRANSCODE_REPO || process.env.GITHUB_REPO; // format: "owner/repo"

  if (!token || !repo) {
    console.warn("GitHub Actions credentials missing (GITHUB_TOKEN or GITHUB_REPO)");
    return false;
  }

  const res = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github.v3+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "jahat-video-transcoder",
    },
    body: JSON.stringify({
      event_type: "transcode_video",
      client_payload: {
        assetId: data.assetId,
        rawS3Key: data.rawS3Key,
      },
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error(`Failed to dispatch GitHub Actions transcode (${res.status}): ${errorText}`);
    return false;
  }

  return true;
}

/**
 * Enqueue a video for transcoding
 */
export async function enqueueVideoTranscoding(data: VideoTranscodeJobData) {
  await db.mediaAsset.update({
    where: { id: data.assetId },
    data: {
      status: "QUEUED",
      encodingProgress: 0,
      errorMessage: null,
    },
  });

  if (process.env.TRANSCODER_BACKEND === "github-actions") {
    const dispatched = await dispatchGitHubTranscodeJob(data);
    if (dispatched) {
      return { id: `gha-${data.assetId}` };
    }
  }

  const queue = getVideoTranscodeQueue();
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

function resolveMediaKeyOrigin(): string {
  if (process.env.MEDIA_KEY_BASE_URL) {
    return process.env.MEDIA_KEY_BASE_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  const candidate = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL;
  if (candidate && !candidate.includes("localhost") && !candidate.includes("127.0.0.1")) {
    return candidate.replace(/\/+$/, "");
  }
  const authUrl = process.env.NEXTAUTH_URL;
  if (authUrl && !authUrl.includes("localhost") && !authUrl.includes("127.0.0.1")) {
    return authUrl.replace(/\/+$/, "");
  }
  return "https://jahatedu.ir";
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

interface FileToUpload {
  fullPath: string;
  s3Key: string;
}

function getContentTypeAndCache(fileName: string): { contentType: string; cacheControl: string } {
  if (fileName.endsWith(".m3u8")) {
    return {
      contentType: "application/vnd.apple.mpegurl",
      cacheControl: "public, max-age=10, s-maxage=60, stale-while-revalidate=30",
    };
  } else if (fileName.endsWith(".ts")) {
    return {
      contentType: "video/MP2T",
      cacheControl: "public, max-age=31536000, s-maxage=31536000, immutable",
    };
  } else if (fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) {
    return {
      contentType: "image/jpeg",
      cacheControl: "public, max-age=86400, s-maxage=604800",
    };
  } else if (fileName.endsWith(".png")) {
    return {
      contentType: "image/png",
      cacheControl: "public, max-age=86400, s-maxage=604800",
    };
  }
  return {
    contentType: "application/octet-stream",
    cacheControl: "public, max-age=31536000, immutable",
  };
}

function getAllFiles(dir: string, prefix: string): FileToUpload[] {
  const files: FileToUpload[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const s3Key = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      files.push(...getAllFiles(fullPath, s3Key));
    } else {
      files.push({ fullPath, s3Key });
    }
  }
  return files;
}

async function uploadSingleFileWithRetry(
  s3Client: S3Client,
  bucketName: string,
  file: FileToUpload,
  maxRetries = 3
): Promise<void> {
  const { contentType, cacheControl } = getContentTypeAndCache(file.fullPath);
  const stat = fs.statSync(file.fullPath);

  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      const readStream = fs.createReadStream(file.fullPath);
      await s3Client.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: file.s3Key,
          Body: readStream,
          ContentLength: stat.size,
          ContentType: contentType,
          CacheControl: cacheControl,
        })
      );
      return;
    } catch (err) {
      attempt++;
      if (attempt >= maxRetries) {
        throw new Error(
          `Failed to upload ${file.s3Key} after ${maxRetries} attempts: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * Math.pow(2, attempt - 1)));
    }
  }
}

async function uploadDirectoryToS3Concurrent(
  s3Client: S3Client,
  bucketName: string,
  dir: string,
  prefix: string,
  concurrency = 10
): Promise<void> {
  const files = getAllFiles(dir, prefix);
  if (files.length === 0) return;

  let index = 0;
  let firstError: Error | null = null;

  async function worker() {
    while (index < files.length && !firstError) {
      const fileIndex = index++;
      const file = files[fileIndex];
      try {
        await uploadSingleFileWithRetry(s3Client, bucketName, file);
      } catch (err) {
        if (!firstError) {
          firstError = err instanceof Error ? err : new Error(String(err));
        }
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, files.length) }, () => worker());
  await Promise.all(workers);

  if (firstError) {
    throw firstError;
  }
}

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

export function getTranscodeBaseDir(): string {
  if (process.env.TRANSCODE_TEMP_DIR) {
    return path.resolve(process.env.TRANSCODE_TEMP_DIR);
  }
  return path.join(process.cwd(), ".temp-transcode");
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
  const baseDir = getTranscodeBaseDir();
  fs.mkdirSync(baseDir, { recursive: true });
  const tempDir = path.join(baseDir, `jahat-transcode-${assetId}-${process.pid}`);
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

    // 4. Obtain or Generate 16-byte AES-128 Encryption Key & Key Info file
    const existingMediaKey = await db.mediaKey.findUnique({
      where: { assetId },
    });
    const aesKey =
      existingMediaKey?.rawKeyHex && existingMediaKey.rawKeyHex.length === 32
        ? Buffer.from(existingMediaKey.rawKeyHex, "hex")
        : generateAes128Key();
    const keyHex = aesKey.toString("hex");
    const keyFilePath = path.join(tempDir, "enc.key");
    fs.writeFileSync(keyFilePath, aesKey);

    // Key URL serving endpoint
    const appOrigin = resolveMediaKeyOrigin();
    const keyUri = `${appOrigin}/api/v1/media/key?assetId=${assetId}`;
    const keyInfoPath = path.join(tempDir, "enc.keyinfo");
    const normalizedKeyFilePath = keyFilePath.replace(/\\/g, "/");
    // Format: Key URI \n Key file path \n IV
    fs.writeFileSync(keyInfoPath, `${keyUri}\n${normalizedKeyFilePath}\n00000000000000000000000000000000`);

    // Store key securely in DB
    await db.mediaKey.upsert({
      where: { assetId },
      update: { rawKeyHex: keyHex },
      create: { assetId, rawKeyHex: keyHex },
    });

    // Cache key in Redis with key media:aes-key:${assetId} with 24h TTL
    try {
      const { redis } = await import("@/lib/redis");
      await redis.set(`media:aes-key:${assetId}`, keyHex, { EX: 86400 });
    } catch (e) {
      console.warn("Could not cache media key to Redis:", e);
    }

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

    // 6. Transcode to multi-bitrate encrypted HLS streams in a single pass
    const hlsOutDir = path.join(tempDir, "hls");
    fs.mkdirSync(hlsOutDir, { recursive: true });

    // Pre-create all variant subdirectories so FFmpeg never gets Permission denied / ENOENT
    activeProfiles.forEach((profile, i) => {
      fs.mkdirSync(path.join(hlsOutDir, profile.name), { recursive: true });
      fs.mkdirSync(path.join(hlsOutDir, String(i)), { recursive: true });
    });

    // Check if input file has audio stream
    let hasAudio = false;
    try {
      const { stdout: probeAudioOut } = await execFileAsync("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "stream=codec_type",
        "-of",
        "json",
        rawLocalPath,
      ]);
      const probeData = JSON.parse(probeAudioOut);
      hasAudio = Array.isArray(probeData.streams) && probeData.streams.some((s: any) => s.codec_type === "audio");
    } catch (e) {
      console.warn("ffprobe stream check failed, assuming no audio:", e);
    }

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

    // Single-pass multi-bitrate FFmpeg command setup
    const splitOutputs = activeProfiles.map((_, i) => `[v${i}]`).join("");
    const scaleFilters = activeProfiles
      .map(
        (p, i) =>
          `[v${i}]scale=w=${p.width}:h=${p.height}:force_original_aspect_ratio=decrease:force_divisible_by=2[v${i}out]`
      )
      .join("; ");
    const filterComplex = `[0:v]split=${activeProfiles.length}${splitOutputs}; ${scaleFilters}`;

    const ffmpegArgs: string[] = ["-y", "-i", rawLocalPath, "-filter_complex", filterComplex];

    const streamMapEntries: string[] = [];

    activeProfiles.forEach((profile, i) => {
      ffmpegArgs.push("-map", `[v${i}out]`);
      ffmpegArgs.push(
        `-c:v:${i}`,
        "libx264",
        `-preset:v:${i}`,
        "fast",
        `-b:v:${i}`,
        profile.bitrate,
        `-maxrate:v:${i}`,
        profile.maxrate,
        `-bufsize:v:${i}`,
        profile.bufsize
      );

      if (hasAudio) {
        ffmpegArgs.push("-map", "0:a:0?");
        ffmpegArgs.push(`-c:a:${i}`, "aac", `-b:a:${i}`, profile.audioBitrate);
        streamMapEntries.push(`v:${i},a:${i},name:${profile.name}`);
      } else {
        streamMapEntries.push(`v:${i},name:${profile.name}`);
      }
    });

    const varStreamMap = streamMapEntries.join(" ");
    const normalizedHlsOutDir = hlsOutDir.replace(/\\/g, "/");
    const normalizedKeyInfoPath = keyInfoPath.replace(/\\/g, "/");

    ffmpegArgs.push(
      "-hls_time",
      "6",
      "-hls_list_size",
      "0",
      "-hls_playlist_type",
      "vod",
      "-hls_key_info_file",
      normalizedKeyInfoPath,
      "-var_stream_map",
      varStreamMap,
      "-master_pl_name",
      "master.m3u8",
      "-hls_segment_filename",
      `${normalizedHlsOutDir}/%v/segment_%03d.ts`,
      `${normalizedHlsOutDir}/%v/index.m3u8`
    );

    try {
      await execFileAsync("ffmpeg", ffmpegArgs);
    } catch (err: any) {
      console.error("FFmpeg single-pass transcoding failed:", err);
      throw new Error(`Single-pass transcoding failed: ${err.message}`);
    }

    await updateProgress(75);

    await updateProgress(80);

    // 7. Upload HLS files, thumbnails to S3 Storage under destination prefix
    const destinationPrefix = `hls/${assetId}`;

    // Upload Thumbnail
    let s3ThumbnailUrl: string | null = null;
    if (fs.existsSync(thumbnailPath)) {
      const thumbKey = `${destinationPrefix}/thumbnail.jpg`;
      await uploadSingleFileWithRetry(s3Client, bucketName, {
        fullPath: thumbnailPath,
        s3Key: thumbKey,
      });
      s3ThumbnailUrl = getPublicUrl(thumbKey);
    }

    // Recursively upload HLS Directory concurrently
    await uploadDirectoryToS3Concurrent(s3Client, bucketName, hlsOutDir, destinationPrefix, 10);

    // Ensure DB and Redis key match the uploaded segments
    await db.mediaKey.upsert({
      where: { assetId },
      update: { rawKeyHex: keyHex },
      create: { assetId, rawKeyHex: keyHex },
    });
    try {
      const { redis } = await import("@/lib/redis");
      await redis.set(`media:aes-key:${assetId}`, keyHex, { EX: 86400 });
    } catch (e) {
      // Ignore Redis cache error
    }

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
