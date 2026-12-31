import "dotenv/config";
import { Worker } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Redis } from "ioredis";
import { randomBytes } from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import os from "os";
import http from "http";
const execFileAsync = promisify(execFile);
export const VIDEO_TRANSCODE_QUEUE_NAME = "video-transcoding-queue";
const isTestEnv = Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.env.NODE_ENV === "test" ||
    process.execArgv.includes("--test") ||
    process.argv.some((a) => a.endsWith(".test.ts"));
const prisma = new PrismaClient();
const redisClient = new Redis(process.env.REDIS_URL || "redis://127.0.0.1:6379", {
    maxRetriesPerRequest: null,
    lazyConnect: true,
});
redisClient.on("error", (err) => {
    console.warn("Redis client socket error in transcoder worker:", err instanceof Error ? err.message : String(err));
});
if (!isTestEnv) {
    redisClient.connect().catch((err) => {
        console.warn("Redis client connection warning in transcoder worker:", err instanceof Error ? err.message : String(err));
    });
}
function getRedisConnection() {
    const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";
    try {
        const parsed = new URL(redisUrl);
        return {
            host: parsed.hostname || "127.0.0.1",
            port: parseInt(parsed.port || "6379", 10),
            username: parsed.username || undefined,
            password: parsed.password || undefined,
            tls: parsed.protocol === "rediss:" ? {} : undefined,
        };
    }
    catch (error) {
        console.error("Error parsing REDIS_URL, falling back:", error);
        return { host: "127.0.0.1", port: 6379 };
    }
}
function getS3Client() {
    const endpoint = process.env.S3_ENDPOINT;
    const accessKeyId = process.env.S3_ACCESS_KEY_ID || "";
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || "";
    const bucketName = process.env.S3_BUCKET_NAME || "jahatedu";
    const region = process.env.S3_REGION || "us-east-1";
    const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === "true";
    const client = new S3Client({
        endpoint: endpoint || undefined,
        credentials: {
            accessKeyId,
            secretAccessKey,
        },
        region,
        forcePathStyle,
    });
    return { client, bucketName };
}
export function getPublicUrl(key) {
    const publicUrlBase = process.env.S3_PUBLIC_URL || process.env.NEXT_PUBLIC_S3_PUBLIC_URL;
    if (publicUrlBase) {
        const base = publicUrlBase.endsWith("/") ? publicUrlBase.slice(0, -1) : publicUrlBase;
        return `${base}/api/media/${key}`;
    }
    return `/api/media/${key}`;
}
export function resolveMediaKeyOrigin() {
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
export function getKeyFromUrl(url) {
    if (url.includes("/api/media/")) {
        const parts = url.split("/api/media/");
        return parts[parts.length - 1];
    }
    try {
        const parsedUrl = new URL(url);
        const pathname = decodeURIComponent(parsedUrl.pathname);
        return pathname.startsWith("/") ? pathname.slice(1) : pathname;
    }
    catch {
        return url.startsWith("/") ? url.slice(1) : url;
    }
}
export function getContentTypeAndCache(fileName) {
    if (fileName.endsWith(".m3u8")) {
        return {
            contentType: "application/vnd.apple.mpegurl",
            cacheControl: "public, max-age=10, s-maxage=60, stale-while-revalidate=30",
        };
    }
    else if (fileName.endsWith(".ts")) {
        return {
            contentType: "video/MP2T",
            cacheControl: "public, max-age=31536000, s-maxage=31536000, immutable",
        };
    }
    else if (fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) {
        return {
            contentType: "image/jpeg",
            cacheControl: "public, max-age=86400, s-maxage=604800",
        };
    }
    else if (fileName.endsWith(".png")) {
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
function getAllFiles(dir, prefix) {
    const files = [];
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const s3Key = `${prefix}/${entry.name}`;
        if (entry.isDirectory()) {
            files.push(...getAllFiles(fullPath, s3Key));
        }
        else {
            files.push({ fullPath, s3Key });
        }
    }
    return files;
}
async function uploadSingleFileWithRetry(s3Client, bucketName, file, maxRetries = 3) {
    const { contentType, cacheControl } = getContentTypeAndCache(file.fullPath);
    const stat = fs.statSync(file.fullPath);
    let attempt = 0;
    while (attempt < maxRetries) {
        try {
            const readStream = fs.createReadStream(file.fullPath);
            await s3Client.send(new PutObjectCommand({
                Bucket: bucketName,
                Key: file.s3Key,
                Body: readStream,
                ContentLength: stat.size,
                ContentType: contentType,
                CacheControl: cacheControl,
            }));
            return;
        }
        catch (err) {
            attempt++;
            if (attempt >= maxRetries) {
                throw new Error(`Failed to upload ${file.s3Key} after ${maxRetries} attempts: ${err instanceof Error ? err.message : String(err)}`);
            }
            await new Promise((resolve) => setTimeout(resolve, 500 * Math.pow(2, attempt - 1)));
        }
    }
}
async function uploadDirectoryToS3Concurrent(s3Client, bucketName, dir, prefix, concurrency = 10) {
    const files = getAllFiles(dir, prefix);
    if (files.length === 0)
        return;
    let index = 0;
    let firstError = null;
    async function worker() {
        while (index < files.length && !firstError) {
            const fileIndex = index++;
            const file = files[fileIndex];
            try {
                await uploadSingleFileWithRetry(s3Client, bucketName, file);
            }
            catch (err) {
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
export function generateAes128Key() {
    return randomBytes(16);
}
export const ALL_PROFILES = {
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
let cachedEncoderConfig = null;
export async function detectVideoEncoder() {
    if (cachedEncoderConfig) {
        return cachedEncoderConfig;
    }
    const candidates = [
        {
            encoder: "h264_nvenc",
            preset: "fast",
            testArgs: [
                "-f",
                "lavfi",
                "-i",
                "testsrc=duration=1:size=128x128:rate=1",
                "-c:v",
                "h264_nvenc",
                "-preset",
                "fast",
                "-f",
                "null",
                "-",
            ],
        },
        {
            encoder: "h264_vaapi",
            testArgs: [
                "-f",
                "lavfi",
                "-i",
                "testsrc=duration=1:size=128x128:rate=1",
                "-c:v",
                "h264_vaapi",
                "-f",
                "null",
                "-",
            ],
        },
        {
            encoder: "libx264",
            preset: "fast",
            testArgs: [
                "-f",
                "lavfi",
                "-i",
                "testsrc=duration=1:size=128x128:rate=1",
                "-c:v",
                "libx264",
                "-preset",
                "fast",
                "-f",
                "null",
                "-",
            ],
        },
    ];
    for (const candidate of candidates) {
        try {
            await execFileAsync("ffmpeg", candidate.testArgs, { timeout: 5000 });
            console.log(`🎥 Detected hardware / video encoder: ${candidate.encoder}${candidate.preset ? ` (preset: ${candidate.preset})` : ""}`);
            cachedEncoderConfig = { encoder: candidate.encoder, preset: candidate.preset };
            return cachedEncoderConfig;
        }
        catch {
            // Candidate unavailable or unsupported, continue to next candidate
        }
    }
    console.warn("⚠️ No hardware encoder supported, falling back to libx264");
    cachedEncoderConfig = { encoder: "libx264", preset: "fast" };
    return cachedEncoderConfig;
}
export function getTranscodeBaseDir() {
    if (process.env.TRANSCODE_TEMP_DIR) {
        return path.resolve(process.env.TRANSCODE_TEMP_DIR);
    }
    // On Windows, writing HLS segments and temp files to os.tmpdir() (AppData\Local\Temp)
    // often triggers EACCES (-13 Permission denied) from OS Controlled Folder Access or file locks.
    // Using a dedicated project directory avoids this.
    return path.join(process.cwd(), ".temp-transcode");
}
export function cleanupOrphanedTempDirs(maxAgeMs = 60 * 60 * 1000) {
    const dirsToScan = [getTranscodeBaseDir(), os.tmpdir()];
    const now = Date.now();
    for (const tmpDir of dirsToScan) {
        try {
            if (!fs.existsSync(tmpDir))
                continue;
            const entries = fs.readdirSync(tmpDir, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.isDirectory() && entry.name.startsWith("jahat-transcode-")) {
                    const fullPath = path.join(tmpDir, entry.name);
                    try {
                        const stats = fs.statSync(fullPath);
                        const age = now - stats.mtimeMs;
                        if (age > maxAgeMs) {
                            console.log(`🧹 Cleaning up orphaned transcode folder (${Math.round(age / 60000)} min old): ${fullPath}`);
                            fs.rmSync(fullPath, { recursive: true, force: true });
                        }
                    }
                    catch (statErr) {
                        console.warn(`Could not check/clean temp folder ${fullPath}:`, statErr);
                    }
                }
            }
        }
        catch (err) {
            console.warn("Garbage collection failed to scan tmpdir:", err);
        }
    }
}
async function getPresignedInputUrl(s3Client, bucketName, key) {
    const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
    });
    return getSignedUrl(s3Client, command, { expiresIn: 7200 });
}
async function probeVideo(inputTarget) {
    try {
        const { stdout } = await execFileAsync("ffprobe", [
            "-v",
            "error",
            "-show_entries",
            "format=duration,bit_rate:stream=width,height",
            "-of",
            "json",
            inputTarget,
        ]);
        const info = JSON.parse(stdout);
        const videoStream = info.streams?.find((s) => s.width && s.height) || info.streams?.[0];
        const duration = Math.round(parseFloat(info.format?.duration || "0"));
        const width = parseInt(videoStream?.width || "1280", 10);
        const height = parseInt(videoStream?.height || "720", 10);
        const bitrate = parseInt(info.format?.bit_rate || "0", 10);
        return { durationSec: duration, width, height, bitrate };
    }
    catch (error) {
        console.warn("ffprobe failed or not in PATH, falling back to default estimates:", error);
        return { durationSec: 0, width: 1280, height: 720, bitrate: 2500000 };
    }
}
export async function executeTranscodePipeline(data, onProgress) {
    const { assetId, rawS3Key } = data;
    const cleanS3Key = getKeyFromUrl(rawS3Key);
    const baseDir = getTranscodeBaseDir();
    fs.mkdirSync(baseDir, { recursive: true });
    const tempDir = path.join(baseDir, `jahat-transcode-${assetId}-${process.pid}`);
    fs.mkdirSync(tempDir, { recursive: true });
    const updateProgress = async (pct) => {
        await prisma.mediaAsset.update({
            where: { id: assetId },
            data: { encodingProgress: pct },
        });
        if (onProgress)
            await onProgress(pct);
    };
    try {
        await prisma.mediaAsset.update({
            where: { id: assetId },
            data: {
                status: "PROCESSING",
                encodingProgress: 5,
                errorMessage: null,
            },
        });
        await updateProgress(5);
        const { client: s3Client, bucketName } = getS3Client();
        const rawLocalPath = path.join(tempDir, "input_raw.mp4");
        let videoInputTarget;
        try {
            videoInputTarget = await getPresignedInputUrl(s3Client, bucketName, cleanS3Key);
            await probeVideo(videoInputTarget);
        }
        catch (streamErr) {
            console.warn("S3 presigned stream input probe failed, falling back to local download:", streamErr);
            const getCmd = new GetObjectCommand({
                Bucket: bucketName,
                Key: cleanS3Key,
            });
            const s3Object = await s3Client.send(getCmd);
            const writeStream = fs.createWriteStream(rawLocalPath);
            if (s3Object.Body && "pipe" in s3Object.Body) {
                await new Promise((resolve, reject) => {
                    s3Object.Body.pipe(writeStream);
                    writeStream.on("finish", () => resolve(true));
                    writeStream.on("error", reject);
                });
            }
            else if (s3Object.Body) {
                const bytes = await s3Object.Body.transformToByteArray();
                fs.writeFileSync(rawLocalPath, Buffer.from(bytes));
            }
            videoInputTarget = rawLocalPath;
        }
        await updateProgress(15);
        let probe = await probeVideo(videoInputTarget);
        if (videoInputTarget !== rawLocalPath && probe.durationSec === 0) {
            console.warn("Direct stream probing returned default estimates; falling back to local download.");
            try {
                const getCmd = new GetObjectCommand({
                    Bucket: bucketName,
                    Key: cleanS3Key,
                });
                const s3Object = await s3Client.send(getCmd);
                const writeStream = fs.createWriteStream(rawLocalPath);
                if (s3Object.Body && "pipe" in s3Object.Body) {
                    await new Promise((resolve, reject) => {
                        s3Object.Body.pipe(writeStream);
                        writeStream.on("finish", () => resolve(true));
                        writeStream.on("error", reject);
                    });
                }
                else if (s3Object.Body) {
                    const bytes = await s3Object.Body.transformToByteArray();
                    fs.writeFileSync(rawLocalPath, Buffer.from(bytes));
                }
                videoInputTarget = rawLocalPath;
                probe = await probeVideo(rawLocalPath);
            }
            catch (dlErr) {
                console.warn("Fallback local download failed, continuing with stream input:", dlErr);
            }
        }
        const existingMediaKey = await prisma.mediaKey.findUnique({
            where: { assetId },
        });
        const aesKey = existingMediaKey?.rawKeyHex && existingMediaKey.rawKeyHex.length === 32
            ? Buffer.from(existingMediaKey.rawKeyHex, "hex")
            : generateAes128Key();
        const keyHex = aesKey.toString("hex");
        const keyFilePath = path.join(tempDir, "enc.key");
        fs.writeFileSync(keyFilePath, aesKey);
        const appOrigin = resolveMediaKeyOrigin();
        const keyUri = `${appOrigin}/api/v1/media/key?assetId=${assetId}`;
        const keyInfoPath = path.join(tempDir, "enc.keyinfo");
        const normalizedKeyFilePath = keyFilePath.replace(/\\/g, "/");
        fs.writeFileSync(keyInfoPath, `${keyUri}\n${normalizedKeyFilePath}\n00000000000000000000000000000000`);
        await prisma.mediaKey.upsert({
            where: { assetId },
            update: { rawKeyHex: keyHex },
            create: { assetId, rawKeyHex: keyHex },
        });
        try {
            await redisClient.set(`media:aes-key:${assetId}`, keyHex, "EX", 86400);
        }
        catch (e) {
            console.warn("Could not cache media key in Redis from transcoder-worker:", e);
        }
        const availableHeights = Object.entries(ALL_PROFILES)
            .filter(([_, profile]) => profile.height <= Math.max(probe.height, 480))
            .map(([_, profile]) => profile);
        const activeProfiles = availableHeights.length > 0 ? availableHeights : [ALL_PROFILES["480p"]];
        await prisma.mediaAsset.update({
            where: { id: assetId },
            data: {
                durationSec: probe.durationSec,
                resolutions: activeProfiles.map((p) => p.name),
                encodingProgress: 25,
            },
        });
        if (onProgress)
            await onProgress(25);
        // Transcode to multi-bitrate encrypted HLS streams in a single pass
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
                videoInputTarget,
            ]);
            const probeData = JSON.parse(probeAudioOut);
            hasAudio = Array.isArray(probeData.streams) && probeData.streams.some((s) => s.codec_type === "audio");
        }
        catch (e) {
            console.warn("ffprobe stream check failed, assuming no audio:", e);
        }
        // Generate thumbnail (Poster)
        const thumbnailPath = path.join(tempDir, "thumbnail.jpg");
        try {
            await execFileAsync("ffmpeg", [
                "-y",
                "-ss",
                `${Math.min(5, Math.floor(probe.durationSec / 2))}`,
                "-i",
                videoInputTarget,
                "-vframes",
                "1",
                "-q:v",
                "2",
                thumbnailPath,
            ]);
        }
        catch (e) {
            console.warn("FFmpeg thumbnail generation failed:", e?.stderr || e?.message || e);
        }
        const encoderConfig = await detectVideoEncoder();
        // Single-pass multi-bitrate FFmpeg command setup
        const splitOutputs = activeProfiles.map((_, i) => `[v${i}]`).join("");
        const scaleFilters = activeProfiles
            .map((p, i) => `[v${i}]scale=w=${p.width}:h=${p.height}:force_original_aspect_ratio=decrease:force_divisible_by=2[v${i}out]`)
            .join("; ");
        const filterComplex = `[0:v]split=${activeProfiles.length}${splitOutputs}; ${scaleFilters}`;
        const ffmpegArgs = ["-y", "-i", videoInputTarget, "-filter_complex", filterComplex];
        const streamMapEntries = [];
        activeProfiles.forEach((profile, i) => {
            ffmpegArgs.push("-map", `[v${i}out]`);
            ffmpegArgs.push(`-c:v:${i}`, encoderConfig.encoder);
            if (encoderConfig.preset) {
                ffmpegArgs.push(`-preset:v:${i}`, encoderConfig.preset);
            }
            ffmpegArgs.push(`-b:v:${i}`, profile.bitrate, `-maxrate:v:${i}`, profile.maxrate, `-bufsize:v:${i}`, profile.bufsize);
            if (hasAudio) {
                ffmpegArgs.push("-map", "0:a:0?");
                ffmpegArgs.push(`-c:a:${i}`, "aac", `-b:a:${i}`, profile.audioBitrate);
                streamMapEntries.push(`v:${i},a:${i},name:${profile.name}`);
            }
            else {
                streamMapEntries.push(`v:${i},name:${profile.name}`);
            }
        });
        const varStreamMap = streamMapEntries.join(" ");
        const normalizedHlsOutDir = hlsOutDir.replace(/\\/g, "/");
        const normalizedKeyInfoPath = keyInfoPath.replace(/\\/g, "/");
        ffmpegArgs.push("-hls_time", "6", "-hls_list_size", "0", "-hls_playlist_type", "vod", "-hls_key_info_file", normalizedKeyInfoPath, "-var_stream_map", varStreamMap, "-master_pl_name", "master.m3u8", "-hls_segment_filename", `${normalizedHlsOutDir}/%v/segment_%03d.ts`, `${normalizedHlsOutDir}/%v/index.m3u8`);
        try {
            await execFileAsync("ffmpeg", ffmpegArgs, { maxBuffer: 50 * 1024 * 1024 });
        }
        catch (err) {
            const fullStderr = err?.stderr?.toString()?.trim() || "";
            const errorMsg = fullStderr
                ? `FFmpeg transcoding failed:\n${fullStderr}`
                : `FFmpeg transcoding failed: ${err.message || String(err)}`;
            console.error("FFmpeg single-pass transcoding failed:", errorMsg);
            const transcodeError = new Error(errorMsg);
            transcodeError.stderr = fullStderr;
            throw transcodeError;
        }
        await updateProgress(75);
        const destinationPrefix = `hls/${assetId}`;
        let s3ThumbnailUrl = null;
        if (fs.existsSync(thumbnailPath)) {
            const thumbKey = `${destinationPrefix}/thumbnail.jpg`;
            await uploadSingleFileWithRetry(s3Client, bucketName, {
                fullPath: thumbnailPath,
                s3Key: thumbKey,
            });
            s3ThumbnailUrl = getPublicUrl(thumbKey);
        }
        await uploadDirectoryToS3Concurrent(s3Client, bucketName, hlsOutDir, destinationPrefix, 10);
        await prisma.mediaKey.upsert({
            where: { assetId },
            update: { rawKeyHex: keyHex },
            create: { assetId, rawKeyHex: keyHex },
        });
        try {
            await redisClient.set(`media:aes-key:${assetId}`, keyHex, "EX", 86400);
        }
        catch (e) {
            // Ignore Redis cache error
        }
        const masterS3Key = `${destinationPrefix}/master.m3u8`;
        const masterHlsUrl = getPublicUrl(masterS3Key);
        const updatedAsset = await prisma.mediaAsset.update({
            where: { id: assetId },
            data: {
                status: "READY",
                encodingProgress: 100,
                hlsMasterUrl: masterHlsUrl,
                thumbnailUrl: s3ThumbnailUrl,
                errorMessage: null,
            },
        });
        if (updatedAsset.lessonId) {
            await prisma.courseLesson.update({
                where: { id: updatedAsset.lessonId },
                data: {
                    videoUrl: masterHlsUrl,
                    thumbnailImage: s3ThumbnailUrl || undefined,
                    duration: Math.ceil(probe.durationSec / 60) || undefined,
                },
            });
        }
        await updateProgress(100);
    }
    catch (error) {
        console.error(`Transcoding job error for asset ${assetId}:`, error);
        let readableError;
        if (error?.Code === "NoSuchKey" || error?.message?.includes("NoSuchKey")) {
            readableError = `فایل خام ویدیو در باکت S3 یافت نشد (${cleanS3Key}). لطفاً ویدیو را مجدداً بارگذاری کنید.`;
        }
        else if (error?.stderr) {
            // Capture full FFmpeg stderr diagnostics
            const lines = error.stderr.split("\n");
            const tail = lines.slice(-20).join("\n").trim();
            readableError = `خطای تبدیل ویدیو (FFmpeg):\n${tail || error.stderr}`;
        }
        else {
            readableError = error?.message || "Unknown transcoding error";
        }
        await prisma.mediaAsset.update({
            where: { id: assetId },
            data: {
                status: "FAILED",
                errorMessage: readableError,
            },
        });
        throw error;
    }
    finally {
        try {
            if (fs.existsSync(tempDir)) {
                fs.rmSync(tempDir, { recursive: true, force: true });
            }
        }
        catch (e) {
            console.warn(`Failed to clean up temp directory ${tempDir}:`, e);
        }
    }
}
export function startWorker() {
    // 1. Initial Garbage Collection & interval
    cleanupOrphanedTempDirs();
    const gcInterval = setInterval(() => {
        cleanupOrphanedTempDirs();
    }, 30 * 60 * 1000);
    if (gcInterval.unref) {
        gcInterval.unref();
    }
    // Pre-detect encoder support at startup
    detectVideoEncoder().catch((err) => {
        console.warn("Encoder detection on startup failed:", err);
    });
    const connection = getRedisConnection();
    console.log(`🎬 Transcoder Worker connecting to Redis at ${connection.host}:${connection.port}...`);
    const worker = new Worker(VIDEO_TRANSCODE_QUEUE_NAME, async (job) => {
        console.log(`[Worker] Started transcoding job ${job.id} for asset ${job.data.assetId}`);
        await executeTranscodePipeline(job.data, async (progress) => {
            await job.updateProgress(progress);
        });
        console.log(`[Worker] Completed transcoding job ${job.id} for asset ${job.data.assetId}`);
    }, {
        connection,
        concurrency: parseInt(process.env.TRANSCODER_CONCURRENCY || "2", 10),
    });
    worker.on("completed", (job) => {
        console.log(`✅ Transcode Job ${job.id} completed successfully`);
    });
    worker.on("failed", (job, err) => {
        console.error(`❌ Transcode Job ${job?.id} failed:`, err);
    });
    worker.on("error", (err) => {
        console.error("Transcoder worker unexpected error:", err);
    });
    const port = parseInt(process.env.PORT || "3005", 10);
    const server = http.createServer((req, res) => {
        const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
        if (url.pathname === "/health") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
                status: "ok",
                worker: "transcoder-worker",
                queue: VIDEO_TRANSCODE_QUEUE_NAME,
            }));
        }
        else if (url.pathname === "/" || url.pathname === "") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
                service: "Jahat Transcoder Worker",
                status: "running",
            }));
        }
        else {
            res.writeHead(404, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Not Found" }));
        }
    });
    server.listen(port, "0.0.0.0", () => {
        console.log(`📡 Transcoder HTTP server listening on port ${port}`);
    });
    const shutdown = async () => {
        console.log("Shutting down Transcoder Worker gracefully...");
        server.close();
        clearInterval(gcInterval);
        await worker.close();
        await redisClient.quit().catch(() => { });
        await prisma.$disconnect();
        process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    console.log("🚀 Transcoder Worker running and waiting for jobs.");
}
if (process.env.TRANSCODER_MODE !== "cli" && !isTestEnv) {
    startWorker();
}
