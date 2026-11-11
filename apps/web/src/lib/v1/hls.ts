import { createHmac, randomBytes, createCipheriv } from "crypto";
import { getSetting } from "@/lib/settings";
import { db } from "@/lib/db";

/**
 * V1 delivery — HLS AES-128 secure playback.
 *
 * The plan (docs/v1/web_prd.md) wants videos packaged to HLS AES-128 on S3/R2
 * with a *temporary* key handed out through /api/v1/media/key.
 *
 * This module implements:
 *   - a per-lesson AES-128 key + IV generator
 *   - a short-lived, HMAC-signed grant token (played back -> the actual key)
 *   - an ffmpeg wrapper producing HLS segments + an AES-128 encrypted .m3u8
 *     whose #EXT-X-KEY URI points at our key endpoint with the signed grant.
 */

export const KEY_TTL_SECONDS = 300; // 5 min key window
const IV_ZERO = Buffer.alloc(16, 0); // AES-128-CBC fixed IV (matches ffmpeg AES-128 streaming)

function getKeySecret(): string {
  const secret = process.env.V1_MEDIA_KEY_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Missing media key secret (V1_MEDIA_KEY_SECRET or JWT_SECRET) in environment variables");
  }
  return secret;
}

/** Generate a fresh 16-byte AES-128 key for a lesson. */
export function generateAes128Key(): Buffer {
  return randomBytes(16);
}

/** Signed grant that the HLS key endpoint will exchange for the real key. */
export function signKeyGrant(opts: {
  lessonId: string;
  keyB64: string;
  now?: Date;
}): { grant: string; expiresAt: number } {
  const now = opts.now || new Date();
  const expiresAt = Math.floor(now.getTime() / 1000) + KEY_TTL_SECONDS;
  const payload = [opts.lessonId, opts.keyB64, expiresAt.toString()].join(".");
  const sig = createHmac("sha256", getKeySecret())
    .update(payload)
    .digest("base64url");
  return { grant: `${payload}.${sig}`, expiresAt: expiresAt * 1000 };
}

/** Verify a grant and return the embedded key (or null if expired/tampered). */
export function verifyKeyGrant(grant: string): {
  lessonId: string;
  key: Buffer;
} | null {
  const parts = grant.split(".");
  if (parts.length !== 4) return null;
  const [lessonId, keyB64, expStr, sig] = parts;
  const payload = [lessonId, keyB64, expStr].join(".");
  const expected = createHmac("sha256", getKeySecret())
    .update(payload)
    .digest("base64url");
  const ok =
    expected.length === sig.length &&
    expected === sig;
  if (!ok) return null;
  const exp = parseInt(expStr, 10) * 1000;
  if (isNaN(exp) || Date.now() > exp) return null;
  try {
    return { lessonId, key: Buffer.from(keyB64, "base64url") };
  } catch {
    return null;
  }
}

/**
 * Persist the AES-128 key grant+lesson association so the watch page can
 * mint a fresh grant without revealing the key to the front-end.
 */
export async function storeMediaKey(opts: {
  lessonId: string;
}): Promise<{ keyB64: string; grant: string; expiresAt: number }> {
  const key = generateAes128Key();
  const keyB64 = key.toString("base64url");
  const { grant, expiresAt } = signKeyGrant({ lessonId: opts.lessonId, keyB64 });

  // Persist grant so repeated key requests in the TTL window reuse the same
  // key (segments were encrypted with it).
  await db.setting.upsert({
    where: { key: `v1:hls:key:${opts.lessonId}` },
    update: { value: keyB64 },
    create: { key: `v1:hls:key:${opts.lessonId}`, value: keyB64 },
  });

  return { keyB64, grant, expiresAt };
}

/**
 * Build the AES-128 encrypted HLS playlist that references our key endpoint.
 * `baseHlsPath` is the S3 key prefix where segments live
 * (e.g. `videos/<lessonId>/index`); segments are `index0.ts, index1.ts ...`.
 */
export function buildEncryptedPlaylist(opts: {
  keyEndpoint: string; // absolute or relative URL to /api/v1/media/key
  baseHlsPath: string;
  segmentCount: number;
  targetDuration: number;
}): string {
  const { keyEndpoint, baseHlsPath, segmentCount, targetDuration } = opts;
  const lines = [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    `#EXT-X-TARGETDURATION:${targetDuration}`,
    "#EXT-X-MEDIA-SEQUENCE:0",
    `#EXT-X-KEY:METHOD=AES-128,URI="${keyEndpoint}",IV=0x00000000000000000000000000000000`,
    "#EXT-X-PLAYLIST-TYPE:VOD",
  ];
  for (let i = 0; i < segmentCount; i++) {
    lines.push(`#EXTINF:${targetDuration.toFixed(1)},`);
    lines.push(`${baseHlsPath}${i}.ts`);
  }
  lines.push("#EXT-X-ENDLIST");
  return lines.join("\n");
}

/**
 * ffmpeg command to package a source video into AES-128 encrypted HLS.
 * Returns the command args for execFile.
 */
export function hlsEncryptCommand(opts: {
  input: string;
  outDir: string;
  segmentCountTarget: number;
}) {
  const segPrefix = `${opts.outDir}/index`;
  // hls_key_info_file format: key_uri \n key_file_path \n iv(hex)
  return [
    "-y",
    "-i", opts.input,
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-c:a", "aac",
    "-hls_time", "6",
    "-hls_list_size", "0",
    "-hls_playlist_type", "vod",
    "-hls_segment_filename", `${segPrefix}%d.ts`,
    "-hls_key_info_file", `${opts.outDir}/keyinfo`,
    `${segPrefix}.m3u8`,
  ];
}

/** Create the ffmpeg key info file contents. */
export function keyInfoFile(opts: { keyUri: string; keyPath: string; ivHex?: string }) {
  return [opts.keyUri, opts.keyPath, opts.ivHex || "00000000000000000000000000000000"].join("\n");
}
