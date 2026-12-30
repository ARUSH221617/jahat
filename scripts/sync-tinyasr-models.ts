import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { HeadObjectCommand, S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

/**
 * Syncs pinned TinyASR INT4 language packs and optional `tinylid.bin` to Jahat S3/CDN
 * and generates the versioned manifest consumed by `GET /api/v1/ai/stt/models`.
 *
 * Digest & size convention:
 * - `sha256` and `sizeBytes` in the generated manifest are computed over the
 *   **uploaded `.bin.gz` compressed archive** so clients can verify integrity
 *   immediately after download before decompressing into `<cacheDir>/tinyasr/`.
 *
 * Usage:
 *   tsx scripts/sync-tinyasr-models.ts \
 *     --input-dir=./artifacts/tinyasr \
 *     --upstream-version=<git-sha> \
 *     --prefix=tinyasr/v1 \
 *     --manifest-out=./artifacts/manifest.json \
 *     [--cdn-base-url=https://cdn.jahatedu.ir] \
 *     [--manifest-version=2026.12.1] \
 *     [--allow-missing-lid] \
 *     [--public-read] \
 *     [--resume] \
 *     [--dry-run]
 */

interface LanguageMeta {
  nameEn: string;
  nameNative: string;
  script: string;
  isRtl: boolean;
}

const KNOWN_LANGUAGES: Record<string, LanguageMeta> = {
  fa: { nameEn: "Persian", nameNative: "فارسی", script: "Arabic", isRtl: true },
  en: { nameEn: "English", nameNative: "English", script: "Latin", isRtl: false },
  ar: { nameEn: "Arabic", nameNative: "العربية", script: "Arabic", isRtl: true },
  tr: { nameEn: "Turkish", nameNative: "Türkçe", script: "Latin", isRtl: false },
  fr: { nameEn: "French", nameNative: "Français", script: "Latin", isRtl: false },
  de: { nameEn: "German", nameNative: "Deutsch", script: "Latin", isRtl: false },
  es: { nameEn: "Spanish", nameNative: "Español", script: "Latin", isRtl: false },
  ru: { nameEn: "Russian", nameNative: "Русский", script: "Cyrillic", isRtl: false },
  uk: { nameEn: "Ukrainian", nameNative: "Українська", script: "Cyrillic", isRtl: false },
  zh: { nameEn: "Chinese", nameNative: "中文", script: "Han", isRtl: false },
  "zh-Hans": { nameEn: "Chinese (Simplified)", nameNative: "简体中文", script: "Han", isRtl: false },
  "zh-Hant": { nameEn: "Chinese (Traditional)", nameNative: "繁體中文", script: "Han", isRtl: false },
  ja: { nameEn: "Japanese", nameNative: "日本語", script: "Japanese", isRtl: false },
  ko: { nameEn: "Korean", nameNative: "한국어", script: "Hangul", isRtl: false },
  hi: { nameEn: "Hindi", nameNative: "हिन्दी", script: "Devanagari", isRtl: false },
  mr: { nameEn: "Marathi", nameNative: "मराठी", script: "Devanagari", isRtl: false },
  ur: { nameEn: "Urdu", nameNative: "اردو", script: "Arabic", isRtl: true },
  ku: { nameEn: "Kurdish", nameNative: "کوردی", script: "Arabic", isRtl: true },
  "ku-Kurmanji": { nameEn: "Kurdish (Kurmanji)", nameNative: "Kurmancî", script: "Latin", isRtl: false },
  "ku-Sorani": { nameEn: "Kurdish (Sorani)", nameNative: "سۆرانی", script: "Arabic", isRtl: true },
  ps: { nameEn: "Pashto", nameNative: "پښتو", script: "Arabic", isRtl: true },
  az: { nameEn: "Azerbaijani", nameNative: "Azərbaycan", script: "Latin", isRtl: false },
  it: { nameEn: "Italian", nameNative: "Italiano", script: "Latin", isRtl: false },
  pt: { nameEn: "Portuguese", nameNative: "Português", script: "Latin", isRtl: false },
};

interface CliArgs {
  inputDir?: string;
  manifestOut?: string;
  upstreamVersion: string;
  prefix: string;
  cdnBaseUrl: string;
  manifestVersion: string;
  allowMissingLid: boolean;
  publicRead: boolean;
  resume: boolean;
  dryRun: boolean;
}

function getFlagValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

const DEFAULT_UPSTREAM_VERSION = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84";

const KNOWN_PACK_LANGS: Record<string, string[]> = {
  fa: ["fa"],
  "en-ru-uk": ["en", "ru", "uk"],
  ar: ["ar"],
  "en-es-it-pt": ["es", "it", "pt"],
  "fr-de": ["fr", "de"],
  "tr-az": ["tr", "az"],
  "hi-mr-ur": ["hi", "mr", "ur"],
  zh: ["zh-Hans", "zh-Hant"],
  ja: ["ja"],
  ko: ["ko"],
  ku: ["ku-Kurmanji", "ku-Sorani"],
};

function parseArgs(): CliArgs {
  const now = new Date();
  const defaultManifestVersion = `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, "0")}.1`;
  const rawPrefix = getFlagValue("prefix") || "tinyasr/v1";
  const prefix = rawPrefix.replace(/^\/+|\/+$/g, "");
  const rawCdnBase =
    getFlagValue("cdn-base-url") ||
    process.env.TINYASR_CDN_BASE_URL ||
    "https://cdn.jahatedu.ir";

  return {
    inputDir: getFlagValue("input-dir"),
    manifestOut: getFlagValue("manifest-out"),
    upstreamVersion:
      getFlagValue("upstream-version") ||
      process.env.TINYASR_ENGINE_VERSION ||
      DEFAULT_UPSTREAM_VERSION,
    prefix,
    cdnBaseUrl: rawCdnBase.replace(/\/+$/, ""),
    manifestVersion: getFlagValue("manifest-version") || defaultManifestVersion,
    allowMissingLid: process.argv.includes("--allow-missing-lid"),
    publicRead: process.argv.includes("--public-read"),
    resume: process.argv.includes("--resume"),
    dryRun: process.argv.includes("--dry-run"),
  };
}

function sha256Hex(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function ensureGzipped(filePath: string): Buffer {
  const raw = fs.readFileSync(filePath);
  if (filePath.endsWith(".gz")) {
    return raw;
  }
  return zlib.gzipSync(raw, { level: zlib.constants.Z_BEST_COMPRESSION });
}

interface UploadItem {
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl: string;
  sha256: string;
  sizeBytes: number;
}

interface AuxModelEntry {
  id: string;
  version: string;
  sizeBytes: number;
  sha256: string;
  url: string;
  compression: "gzip";
}

async function main() {
  const args = parseArgs();

  const endpoint = process.env.S3_ENDPOINT;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const bucketName = process.env.S3_BUCKET_NAME || process.env.S3_BUCKET;
  const region = process.env.S3_REGION || "us-east-1";
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE !== "false";

  if (!args.dryRun && (!accessKeyId || !secretAccessKey || !bucketName)) {
    console.error(
      "Missing S3 credentials in environment variables (S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET_NAME). Use --dry-run to generate a manifest without uploading."
    );
    process.exit(1);
  }

  const s3 = !args.dryRun
    ? new S3Client({
        endpoint,
        credentials: {
          accessKeyId: accessKeyId!,
          secretAccessKey: secretAccessKey!,
        },
        region,
        forcePathStyle,
      })
    : null;

  const uploads: UploadItem[] = [];
  const models: Array<{
    code: string;
    packId: string;
    nameEn: string;
    nameNative: string;
    script: string;
    isRtl: boolean;
    version: string;
    sizeBytes: number;
    sha256: string;
    url: string;
    compression: "gzip";
  }> = [];

  let lidModel: AuxModelEntry = {
    id: "tinylid",
    version: "1",
    sizeBytes: 3878012,
    sha256: "0".repeat(64),
    url: `${args.cdnBaseUrl}/${args.prefix}/tinylid.bin.gz`,
    compression: "gzip",
  };
  let vadModel: AuxModelEntry | undefined;
  let paraModel: AuxModelEntry | undefined;

  if (args.inputDir) {
    const resolvedInputDir = path.resolve(process.cwd(), args.inputDir);
    if (!fs.existsSync(resolvedInputDir)) {
      console.error(`Input directory does not exist: ${resolvedInputDir}`);
      process.exit(1);
    }

    const collectAux = (id: string, baseNames: string[], targetFileName: string): AuxModelEntry | undefined => {
      const candidates = baseNames.flatMap((name) => [
        path.join(resolvedInputDir, name),
        path.join(resolvedInputDir, "models", name),
      ]);
      const found = candidates.find((p) => fs.existsSync(p));
      if (!found) return undefined;

      const gzBody = ensureGzipped(found);
      const digest = sha256Hex(gzBody);
      const key = `${args.prefix}/${targetFileName}`;
      uploads.push({
        key,
        body: gzBody,
        contentType: "application/gzip",
        cacheControl: "public, max-age=31536000, immutable",
        sha256: digest,
        sizeBytes: gzBody.byteLength,
      });
      return {
        id,
        version: "1",
        sizeBytes: gzBody.byteLength,
        sha256: digest,
        url: `${args.cdnBaseUrl}/${key}`,
        compression: "gzip",
      };
    };

    // 1. Auxiliary models: tinylid (required unless --allow-missing-lid), silero_vad (required at runtime), tinypar (optional)
    const foundLid = collectAux(
      "tinylid",
      ["tinylid.bin.gz", "tinylid.bin"],
      "tinylid.bin.gz"
    );
    if (!foundLid) {
      if (!args.allowMissingLid) {
        console.error(
          `Missing tinylid.bin or tinylid.bin.gz in ${resolvedInputDir} (or models/). Pass --allow-missing-lid to emit a placeholder entry.`
        );
        process.exit(1);
      }
      console.warn(
        "[warn] tinylid.bin(.gz) not found; emitting placeholder SHA-256 because --allow-missing-lid was passed."
      );
    } else {
      lidModel = foundLid;
    }
    vadModel = collectAux(
      "silero_vad",
      ["silero_vad.onnx.gz", "silero_vad.onnx"],
      "silero_vad.onnx.gz"
    );
    paraModel = collectAux(
      "tinypar",
      ["tinypar.tpar.gz", "tinypar.tpar"],
      "tinypar.tpar.gz"
    );

    // 2. Language packs under <inputDir>/models or <inputDir>
    const modelsDir = fs.existsSync(path.join(resolvedInputDir, "models"))
      ? path.join(resolvedInputDir, "models")
      : resolvedInputDir;

    const auxNames = new Set([
      "tinylid.bin",
      "tinylid.bin.gz",
      "silero_vad.onnx",
      "silero_vad.onnx.gz",
      "tinypar.tpar",
      "tinypar.tpar.gz",
    ]);

    const entries = fs
      .readdirSync(modelsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => /\.(tzf|bin)(\.gz)?$/.test(name))
      .filter((name) => !auxNames.has(name));

    const selectedByPackId = new Map<
      string,
      { fileName: string; packId: string; baseExt: string; isGz: boolean }
    >();

    for (const fileName of entries.sort()) {
      const extMatch = fileName.match(/\.(tzf|bin)(\.gz)?$/);
      const baseExt = extMatch?.[1] || "tzf";
      const isGz = Boolean(extMatch?.[2]);
      const packId = fileName.replace(/\.(tzf|bin)(\.gz)?$/, "");
      const existing = selectedByPackId.get(packId);

      if (!existing) {
        selectedByPackId.set(packId, { fileName, packId, baseExt, isGz });
      } else if (isGz && !existing.isGz) {
        console.warn(
          `[warn] Both ${existing.fileName} and ${fileName} found for pack "${packId}"; preferring ${fileName}.`
        );
        selectedByPackId.set(packId, { fileName, packId, baseExt, isGz });
      } else if (!isGz && existing.isGz) {
        console.warn(
          `[warn] Both ${existing.fileName} and ${fileName} found for pack "${packId}"; keeping ${existing.fileName}.`
        );
      } else {
        console.warn(
          `[warn] Duplicate files ${existing.fileName} and ${fileName} found for pack "${packId}"; keeping ${existing.fileName}.`
        );
      }
    }

    for (const { fileName, packId, baseExt } of Array.from(selectedByPackId.values()).sort((a, b) =>
      a.packId.localeCompare(b.packId)
    )) {
      const fullPath = path.join(modelsDir, fileName);
      const gzBody = ensureGzipped(fullPath);
      const digest = sha256Hex(gzBody);
      const key = `${args.prefix}/models/${packId}.${baseExt}.gz`;

      uploads.push({
        key,
        body: gzBody,
        contentType: "application/gzip",
        cacheControl: "public, max-age=31536000, immutable",
        sha256: digest,
        sizeBytes: gzBody.byteLength,
      });

      const codes = KNOWN_PACK_LANGS[packId] ?? [packId.split("-")[0].toLowerCase()];
      for (const code of codes) {
        const lookupKey = code.split("-")[0].toLowerCase();
        const meta = KNOWN_LANGUAGES[code] ??
          KNOWN_LANGUAGES[lookupKey] ?? {
            nameEn: code.toUpperCase(),
            nameNative: code.toUpperCase(),
            script: "Latin",
            isRtl: false,
          };
        models.push({
          code,
          packId,
          nameEn: meta.nameEn,
          nameNative: meta.nameNative,
          script: meta.script,
          isRtl: meta.isRtl,
          version: packId === "fa" ? "2" : "1",
          sizeBytes: gzBody.byteLength,
          sha256: digest,
          url: `${args.cdnBaseUrl}/${key}`,
          compression: "gzip",
        });
      }
    }
  } else {
    console.log("No --input-dir provided; generating manifest skeleton only.");
  }

  const manifest: Record<string, unknown> = {
    manifestVersion: args.manifestVersion,
    engineVersion: args.upstreamVersion,
    updatedAt: new Date().toISOString(),
    lidModel,
    ...(vadModel ? { vadModel } : {}),
    ...(paraModel ? { paraModel } : {}),
    models,
  };

  const manifestJson = JSON.stringify(manifest, null, 2);

  if (args.manifestOut) {
    const resolvedOut = path.resolve(process.cwd(), args.manifestOut);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, `${manifestJson}\n`, "utf-8");
    console.log(`Wrote manifest to ${resolvedOut}`);
  }

  if (args.dryRun) {
    console.log(
      `[dry-run] Would upload ${uploads.length} gzipped artifact(s) + ${args.prefix}/manifest.json to ${args.cdnBaseUrl}/${args.prefix}/`
    );
    return;
  }

  for (const item of uploads) {
    const metadata = { sha256: item.sha256, visibility: args.publicRead ? "public" : "default" };
    if (args.resume) {
      const existing = await s3!.send(new HeadObjectCommand({ Bucket: bucketName!, Key: item.key }))
        .catch((error) => {
          if (error.$metadata?.httpStatusCode === 404) return undefined;
          throw error;
        });
      if (
        existing?.ContentLength === item.sizeBytes &&
        existing.Metadata?.sha256 === metadata.sha256 &&
        existing.Metadata?.visibility === metadata.visibility
      ) {
        console.log(`Already synced ${item.key}.`);
        continue;
      }
    }
    console.log(`Uploading ${item.key} (${item.sizeBytes} bytes, sha256=${item.sha256})...`);
    await s3!.send(
      new PutObjectCommand({
        Bucket: bucketName!,
        Key: item.key,
        Body: item.body,
        ContentType: item.contentType,
        CacheControl: item.cacheControl,
        Metadata: metadata,
        ...(args.publicRead ? { ACL: "public-read" } : {}),
      })
    );
  }

  const manifestKey = `${args.prefix}/manifest.json`;
  console.log(`Uploading ${manifestKey}...`);
  await s3!.send(
    new PutObjectCommand({
      Bucket: bucketName!,
      Key: manifestKey,
      Body: Buffer.from(manifestJson, "utf-8"),
      ContentType: "application/json; charset=utf-8",
      CacheControl: "public, max-age=300",
      ...(args.publicRead ? { ACL: "public-read" } : {}),
    })
  );

  console.log(`Synced ${uploads.length} artifact(s) and published ${manifestKey}.`);
}

main().catch((err) => {
  console.error("Failed to sync TinyASR models:", err);
  process.exit(1);
});
