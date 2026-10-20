import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  ListPartsCommand,
  type ListObjectsV2CommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { getSettings } from '@/lib/settings';

const verifiedBuckets = new Set<string>();

export async function ensureBucketExists(client: S3Client, bucketName: string): Promise<void> {
  if (!bucketName || verifiedBuckets.has(bucketName)) return;
  if (typeof HeadBucketCommand !== 'function' || typeof CreateBucketCommand !== 'function') {
    return;
  }

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucketName }));
    verifiedBuckets.add(bucketName);
  } catch (err: any) {
    const status = err?.$metadata?.httpStatusCode;
    const code = err?.name || err?.Code;
    if (status === 404 || code === 'NotFound' || code === 'NoSuchBucket') {
      try {
        await client.send(new CreateBucketCommand({ Bucket: bucketName }));
        verifiedBuckets.add(bucketName);
      } catch (createErr: any) {
        const createCode = createErr?.name || createErr?.Code;
        if (createCode === 'BucketAlreadyOwnedByYou' || createCode === 'BucketAlreadyExists') {
          verifiedBuckets.add(bucketName);
        } else {
          console.warn(`Failed to auto-create S3 bucket "${bucketName}":`, createErr);
        }
      }
    }
  }
}

export function resolveClientS3Endpoint(
  endpoint?: string,
  clientHost?: string | null
): string | undefined {
  if (!endpoint || !clientHost) return endpoint;
  try {
    const parsedEndpoint = new URL(endpoint);
    const localHosts = new Set(['localhost', '127.0.0.1', '0.0.0.0', 'minio']);
    if (!localHosts.has(parsedEndpoint.hostname.toLowerCase())) {
      return endpoint;
    }

    const hostHeader = clientHost.split(',')[0].trim();
    const requestHostname = hostHeader.replace(/:\d+$/, '');
    if (requestHostname) {
      parsedEndpoint.hostname = requestHostname;
      return parsedEndpoint.toString().replace(/\/$/, '');
    }
  } catch {
    // Fallback to original endpoint if URL parsing fails
  }
  return endpoint;
}

export interface S3Config {
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  region: string;
  forcePathStyle: boolean;
}

export async function getS3Config(): Promise<S3Config> {
  const settings = await getSettings([
    'S3_ENDPOINT',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
    'S3_BUCKET_NAME',
    'S3_REGION',
    'S3_FORCE_PATH_STYLE',
  ]);

  return {
    endpoint: settings.S3_ENDPOINT || undefined,
    accessKeyId: settings.S3_ACCESS_KEY_ID || '',
    secretAccessKey: settings.S3_SECRET_ACCESS_KEY || '',
    bucketName: settings.S3_BUCKET_NAME || '',
    region: settings.S3_REGION || 'us-east-1',
    forcePathStyle: settings.S3_FORCE_PATH_STYLE === 'true',
  };
}

let cachedS3Client: S3Client | null = null;
let cachedS3Config: S3Config | null = null;
let cachedConfigTimestamp = 0;
const S3_CONFIG_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function invalidateS3ClientCache(): void {
  if (cachedS3Client) {
    try {
      cachedS3Client.destroy();
    } catch {
      // ignore
    }
  }
  cachedS3Client = null;
  cachedS3Config = null;
  cachedConfigTimestamp = 0;
}

export async function getS3Client(config?: S3Config): Promise<{ client: S3Client; bucketName: string; forcePathStyle: boolean }> {
  if (config) {
    const client = new S3Client({
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      region: config.region,
      forcePathStyle: config.forcePathStyle,
    });
    return { client, bucketName: config.bucketName, forcePathStyle: config.forcePathStyle };
  }

  const now = Date.now();
  if (cachedS3Client && cachedS3Config && now - cachedConfigTimestamp < S3_CONFIG_TTL_MS) {
    return { client: cachedS3Client, bucketName: cachedS3Config.bucketName, forcePathStyle: cachedS3Config.forcePathStyle };
  }

  const cfg = await getS3Config();

  // If configuration has changed or expired, instantiate new singleton and destroy previous
  if (
    !cachedS3Client ||
    !cachedS3Config ||
    cachedS3Config.endpoint !== cfg.endpoint ||
    cachedS3Config.accessKeyId !== cfg.accessKeyId ||
    cachedS3Config.secretAccessKey !== cfg.secretAccessKey ||
    cachedS3Config.region !== cfg.region ||
    cachedS3Config.forcePathStyle !== cfg.forcePathStyle
  ) {
    if (cachedS3Client) {
      try {
        cachedS3Client.destroy();
      } catch {
        // ignore
      }
    }

    cachedS3Client = new S3Client({
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      region: cfg.region,
      forcePathStyle: cfg.forcePathStyle,
    });
  }

  cachedS3Config = cfg;
  cachedConfigTimestamp = now;

  return { client: cachedS3Client, bucketName: cfg.bucketName, forcePathStyle: cfg.forcePathStyle };
}

function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_{2,}/g, '_');
}

export function generateS3Key(filename: string): string {
  const sanitized = sanitizeFilename(filename);
  const uniqueId = randomUUID();
  return `${uniqueId}-${sanitized}`;
}

export function getPublicUrl(key: string): string {
  const publicUrlBase = process.env.S3_PUBLIC_URL || process.env.NEXT_PUBLIC_S3_PUBLIC_URL;
  if (publicUrlBase) {
    const base = publicUrlBase.endsWith('/') ? publicUrlBase.slice(0, -1) : publicUrlBase;
    return `${base}/api/media/${key}`;
  }
  return `/api/media/${key}`;
}

export function getKeyFromUrl(url: string, forcePathStyle: boolean = true, s3BucketName: string = ''): string {
  if (url.includes('/api/media/')) {
    const parts = url.split('/api/media/');
    return parts[parts.length - 1];
  }

  try {
    const parsedUrl = new URL(url);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    const publicUrlBase = process.env.S3_PUBLIC_URL || process.env.NEXT_PUBLIC_S3_PUBLIC_URL;
    if (publicUrlBase) {
      const publicBaseUrl = new URL(publicUrlBase);
      if (parsedUrl.origin === publicBaseUrl.origin) {
        let basePrefix = publicBaseUrl.pathname;
        if (!basePrefix.endsWith('/')) basePrefix += '/';
        if (pathname.startsWith(basePrefix)) {
          return pathname.slice(basePrefix.length);
        }
        return pathname.startsWith('/') ? pathname.slice(1) : pathname;
      }
    }

    if (forcePathStyle && s3BucketName && pathname.startsWith(`/${s3BucketName}/`)) {
      return pathname.slice(s3BucketName.length + 2);
    }

    return pathname.startsWith('/') ? pathname.slice(1) : pathname;
  } catch (error) {
    return url.startsWith('/') ? url.slice(1) : url;
  }
}

export async function s3Put(
  filename: string,
  body: Buffer | ArrayBuffer | Blob,
  options?: { contentType?: string; key?: string; prefix?: string }
): Promise<{ url: string; pathname: string; size: number; uploadedAt: string }> {
  const key =
    options?.key ||
    (options?.prefix
      ? `${options.prefix.replace(/\/+$/, '')}/${generateS3Key(filename)}`
      : generateS3Key(filename));
  const { client, bucketName } = await getS3Client();

  let buffer: Buffer;
  if (body instanceof Buffer) {
    buffer = body;
  } else if (body instanceof Blob) {
    buffer = Buffer.from(await body.arrayBuffer());
  } else {
    buffer = Buffer.from(body as ArrayBuffer);
  }

  let cacheControl: string | undefined = undefined;
  const lowerFilename = filename.toLowerCase();
  if (lowerFilename.endsWith('.ts')) {
    cacheControl = 'public, max-age=31536000, s-maxage=31536000, immutable';
  } else if (lowerFilename.endsWith('.m3u8')) {
    cacheControl = 'public, max-age=10, s-maxage=60, stale-while-revalidate=30';
  } else if (
    lowerFilename.endsWith('.jpg') ||
    lowerFilename.endsWith('.jpeg') ||
    lowerFilename.endsWith('.webp') ||
    lowerFilename.endsWith('.png')
  ) {
    cacheControl = 'public, max-age=86400, s-maxage=604800';
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: buffer,
    ContentType: options?.contentType || 'application/octet-stream',
    CacheControl: cacheControl,
  });

  await client.send(command);

  return {
    url: getPublicUrl(key),
    pathname: key,
    size: buffer.byteLength,
    uploadedAt: new Date().toISOString(),
  };
}

export async function s3Get(key: string, range?: string) {
  const { client, bucketName } = await getS3Client();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
    Range: range,
  });
  return client.send(command);
}

export async function s3DeletePrefix(prefix: string): Promise<void> {
  const { client, bucketName } = await getS3Client();
  let continuationToken: string | undefined = undefined;

  do {
    const listCmd = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    });
    const listRes = (await client.send(listCmd)) as ListObjectsV2CommandOutput;
    if (listRes.Contents && listRes.Contents.length > 0) {
      for (const obj of listRes.Contents) {
        if (obj.Key) {
          await client.send(
            new DeleteObjectCommand({
              Bucket: bucketName,
              Key: obj.Key,
            })
          );
        }
      }
    }
    continuationToken = listRes.NextContinuationToken;
  } while (continuationToken);
}

export async function s3Delete(urlOrKey: string): Promise<void> {
  const { client, bucketName, forcePathStyle } = await getS3Client();
  const key = getKeyFromUrl(urlOrKey, forcePathStyle, bucketName);

  // If this is an HLS stream (e.g. hls/{assetId}/master.m3u8 or hls/{assetId}/...), delete entire HLS directory
  const hlsMatch = key.match(/^(?:.*\/)?hls\/([a-zA-Z0-9_-]+)\//);
  if (hlsMatch) {
    const hlsPrefix = key.substring(0, key.indexOf(hlsMatch[1]) + hlsMatch[1].length + 1);
    await s3DeletePrefix(hlsPrefix);
    return;
  }

  const command = new DeleteObjectCommand({
    Bucket: bucketName,
    Key: key,
  });

  await client.send(command);
}

export async function s3List(options: {
  limit?: number;
  cursor?: string;
  prefix?: string;
}): Promise<{
  blobs: Array<{
    url: string;
    pathname: string;
    size: number;
    uploadedAt: string;
  }>;
  hasMore: boolean;
  nextCursor?: string;
}> {
  const limit = options.limit || 50;
  const { client, bucketName } = await getS3Client();

  const command = new ListObjectsV2Command({
    Bucket: bucketName,
    MaxKeys: limit,
    ContinuationToken: options.cursor || undefined,
    Prefix: options.prefix || undefined,
  });

  const response = await client.send(command);

  const blobs = (response.Contents || []).map((item) => ({
    url: getPublicUrl(item.Key || ''),
    pathname: item.Key || '',
    size: item.Size || 0,
    uploadedAt: item.LastModified ? item.LastModified.toISOString() : new Date().toISOString(),
  }));

  return {
    blobs,
    hasMore: !!response.IsTruncated,
    nextCursor: response.NextContinuationToken,
  };
}

export async function s3GetPresignedUploadUrl(
  filename: string,
  contentType: string,
  userPrefix?: string,
  expiresIn: number = 900,
  clientHost?: string | null
): Promise<{ uploadUrl: string; fileUrl: string; pathname: string }> {
  let key = generateS3Key(filename);
  if (userPrefix) {
    key = `${userPrefix}/${key}`;
  }

  const cfg = await getS3Config();
  const { client, bucketName } = await getS3Client(cfg);
  await ensureBucketExists(client, bucketName);

  const clientEndpoint = resolveClientS3Endpoint(cfg.endpoint, clientHost);
  const signingClient =
    clientEndpoint !== cfg.endpoint
      ? (await getS3Client({ ...cfg, endpoint: clientEndpoint })).client
      : client;

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(signingClient, command, { expiresIn });
  const fileUrl = getPublicUrl(key);

  return {
    uploadUrl,
    fileUrl,
    pathname: key,
  };
}

/**
 * Multipart upload initialization for large video files
 */
export async function s3CreateMultipartUpload(
  filename: string,
  contentType: string,
  prefix: string = 'raw-videos'
): Promise<{ uploadId: string; key: string }> {
  const key = `${prefix}/${generateS3Key(filename)}`;
  const { client, bucketName } = await getS3Client();
  await ensureBucketExists(client, bucketName);

  const command = new CreateMultipartUploadCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: contentType,
  });

  const response = await client.send(command);
  return {
    uploadId: response.UploadId || '',
    key,
  };
}

/**
 * Get presigned URL for a specific multipart chunk
 */
export async function s3GetPresignedPartUrl(
  key: string,
  uploadId: string,
  partNumber: number,
  expiresIn: number = 3600,
  clientHost?: string | null
): Promise<string> {
  const cfg = await getS3Config();
  const clientEndpoint = resolveClientS3Endpoint(cfg.endpoint, clientHost);
  const { client, bucketName } = await getS3Client({
    ...cfg,
    endpoint: clientEndpoint,
  });

  const command = new UploadPartCommand({
    Bucket: bucketName,
    Key: key,
    UploadId: uploadId,
    PartNumber: partNumber,
  });

  return getSignedUrl(client, command, { expiresIn });
}

/**
 * Complete a multipart upload after all parts are sent
 */
export async function s3CompleteMultipartUpload(
  key: string,
  uploadId: string,
  parts: Array<{ ETag: string; PartNumber: number }>
): Promise<{ fileUrl: string; key: string }> {
  const { client, bucketName } = await getS3Client();

  const sortedParts = [...parts].sort((a, b) => a.PartNumber - b.PartNumber);

  const command = new CompleteMultipartUploadCommand({
    Bucket: bucketName,
    Key: key,
    UploadId: uploadId,
    MultipartUpload: {
      Parts: sortedParts,
    },
  });

  await client.send(command);

  return {
    fileUrl: getPublicUrl(key),
    key,
  };
}

/**
 * Abort a multipart upload if cancelled or failed
 */
export async function s3AbortMultipartUpload(
  key: string,
  uploadId: string
): Promise<void> {
  const { client, bucketName } = await getS3Client();

  const command = new AbortMultipartUploadCommand({
    Bucket: bucketName,
    Key: key,
    UploadId: uploadId,
  });

  await client.send(command);
}

/**
 * List uploaded parts for an in-progress multipart upload
 */
export async function s3ListParts(
  key: string,
  uploadId: string
): Promise<Array<{ ETag: string; PartNumber: number; Size?: number }>> {
  const { client, bucketName } = await getS3Client();

  const command = new ListPartsCommand({
    Bucket: bucketName,
    Key: key,
    UploadId: uploadId,
  });

  const response = await client.send(command);

  return (response.Parts || []).map((part) => ({
    ETag: part.ETag || '',
    PartNumber: part.PartNumber || 0,
    Size: part.Size,
  }));
}
