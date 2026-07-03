import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3Endpoint = process.env.S3_ENDPOINT;
const s3AccessKeyId = process.env.S3_ACCESS_KEY_ID;
const s3SecretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
const s3BucketName = process.env.S3_BUCKET_NAME || '';
const s3Region = process.env.S3_REGION || 'us-east-1';
const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === 'true';

// Initialize the S3 Client
export const s3Client = new S3Client({
  endpoint: s3Endpoint,
  credentials: {
    accessKeyId: s3AccessKeyId || '',
    secretAccessKey: s3SecretAccessKey || '',
  },
  region: s3Region,
  forcePathStyle,
});

/**
 * Sanitizes a filename to make it safe for URLs and S3 keys.
 */
function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_{2,}/g, '_');
}

/**
 * Generates a unique key for an S3 object to prevent collisions.
 */
export function generateS3Key(filename: string): string {
  const sanitized = sanitizeFilename(filename);
  const uniqueId = Math.random().toString(36).substring(2, 10);
  return `${Date.now()}-${uniqueId}-${sanitized}`;
}

/**
 * Computes the public URL for an S3 key.
 */
export function getPublicUrl(key: string): string {
  const publicUrlBase = process.env.S3_PUBLIC_URL || process.env.NEXT_PUBLIC_S3_PUBLIC_URL;
  if (publicUrlBase) {
    const base = publicUrlBase.endsWith('/') ? publicUrlBase.slice(0, -1) : publicUrlBase;
    return `${base}/${key}`;
  }

  if (!s3Endpoint) {
    // Default AWS S3 URL
    return `https://${s3BucketName}.s3.${s3Region}.amazonaws.com/${key}`;
  }

  // Remove protocol for hostname construction if needed, but endpoint might have protocol
  const cleanEndpoint = s3Endpoint.replace(/^https?:\/\//, '');
  const protocol = s3Endpoint.startsWith('http://') ? 'http://' : 'https://';

  if (forcePathStyle) {
    return `${protocol}${cleanEndpoint}/${s3BucketName}/${key}`;
  } else {
    return `${protocol}${s3BucketName}.${cleanEndpoint}/${key}`;
  }
}

/**
 * Extracts the S3 Key from a public URL.
 */
export function getKeyFromUrl(url: string): string {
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
      return pathname.slice(s3BucketName.length + 2); // slice "/bucket/"
    }

    return pathname.startsWith('/') ? pathname.slice(1) : pathname;
  } catch (error) {
    // Fallback if URL is invalid or already a key
    return url.startsWith('/') ? url.slice(1) : url;
  }
}

/**
 * Uploads a file (Buffer, ArrayBuffer, or Blob) to S3.
 */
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
    buffer = Buffer.from(body);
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

/**
 * Deletes a file from S3 by its public URL or S3 key.
 */
export async function s3Delete(urlOrKey: string): Promise<void> {
  const key = getKeyFromUrl(urlOrKey);
  const command = new DeleteObjectCommand({
    Bucket: s3BucketName,
    Key: key,
  });

  await s3Client.send(command);
}

/**
 * Lists S3 objects matching the Vercel Blob list interface.
 */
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

/**
 * Generates a presigned PUT upload URL for client-side uploads.
 */
export async function s3GetPresignedUploadUrl(
  filename: string,
  contentType: string
): Promise<{ uploadUrl: string; fileUrl: string; pathname: string }> {
  const key = generateS3Key(filename);
  
  const command = new PutObjectCommand({
    Bucket: s3BucketName,
    Key: key,
    ContentType: contentType,
  });

  // Presigned URL expires in 15 minutes
  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
  const fileUrl = getPublicUrl(key);

  return {
    uploadUrl,
    fileUrl,
    pathname: key,
  };
}
