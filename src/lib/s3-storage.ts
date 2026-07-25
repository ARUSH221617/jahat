import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';

const s3Endpoint = process.env.S3_ENDPOINT;
const s3AccessKeyId = process.env.S3_ACCESS_KEY_ID;
const s3SecretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
const s3BucketName = process.env.S3_BUCKET_NAME || '';
const s3Region = process.env.S3_REGION || 'us-east-1';
const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === 'true';

export const s3Client = new S3Client({
  endpoint: s3Endpoint,
  credentials: {
    accessKeyId: s3AccessKeyId || '',
    secretAccessKey: s3SecretAccessKey || '',
  },
  region: s3Region,
  forcePathStyle,
});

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

export function getKeyFromUrl(url: string): string {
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

    if (forcePathStyle && pathname.startsWith(`/${s3BucketName}/`)) {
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
  options?: { contentType?: string }
): Promise<{ url: string; pathname: string; size: number; uploadedAt: string }> {
  const key = generateS3Key(filename);
  
  let buffer: Buffer;
  if (body instanceof Buffer) {
    buffer = body;
  } else if (body instanceof Blob) {
    buffer = Buffer.from(await body.arrayBuffer());
  } else {
    buffer = Buffer.from(body as ArrayBuffer);
  }

  const command = new PutObjectCommand({
    Bucket: s3BucketName,
    Key: key,
    Body: buffer,
    ContentType: options?.contentType || 'application/octet-stream',
  });

  await s3Client.send(command);

  return {
    url: getPublicUrl(key),
    pathname: key,
    size: buffer.byteLength,
    uploadedAt: new Date().toISOString(),
  };
}

export async function s3Get(key: string) {
  const command = new GetObjectCommand({
    Bucket: s3BucketName,
    Key: key,
  });
  return s3Client.send(command);
}

export async function s3Delete(urlOrKey: string): Promise<void> {
  const key = getKeyFromUrl(urlOrKey);
  const command = new DeleteObjectCommand({
    Bucket: s3BucketName,
    Key: key,
  });

  await s3Client.send(command);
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
  
  const command = new ListObjectsV2Command({
    Bucket: s3BucketName,
    MaxKeys: limit,
    ContinuationToken: options.cursor || undefined,
    Prefix: options.prefix || undefined,
  });

  const response = await s3Client.send(command);
  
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
  userPrefix?: string
): Promise<{ uploadUrl: string; fileUrl: string; pathname: string }> {
  let key = generateS3Key(filename);
  if (userPrefix) {
    key = `${userPrefix}/${key}`;
  }
  const command = new PutObjectCommand({
    Bucket: s3BucketName,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
  const fileUrl = getPublicUrl(key);

  return {
    uploadUrl,
    fileUrl,
    pathname: key,
  };
}