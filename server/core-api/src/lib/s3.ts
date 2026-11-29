import fs from 'node:fs';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { prisma } from '../database/index.js';

export interface S3Config {
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  region: string;
  forcePathStyle: boolean;
}

const verifiedBuckets = new Set<string>();
let cachedClient: S3Client | null = null;
let cachedConfig: S3Config | null = null;
let cachedAt = 0;
const CONFIG_TTL_MS = 60 * 1000;

export async function getS3Config(): Promise<S3Config> {
  const keys = [
    'S3_ENDPOINT',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
    'S3_BUCKET_NAME',
    'S3_BUCKET',
    'S3_REGION',
    'S3_FORCE_PATH_STYLE',
  ];

  const map = new Map<string, string>();
  try {
    const rows = await prisma.setting.findMany({
      where: { key: { in: keys } },
    });
    for (const row of rows) {
      if (row.value !== undefined && row.value !== null && row.value !== '') {
        map.set(row.key, row.value);
      }
    }
  } catch {
    // Fallback strictly to environment variables if Setting table is unreachable
  }

  const getVal = (k: string) => map.get(k) || process.env[k] || undefined;

  const endpoint = getVal('S3_ENDPOINT');
  const accessKeyId = getVal('S3_ACCESS_KEY_ID') || '';
  const secretAccessKey = getVal('S3_SECRET_ACCESS_KEY') || '';
  const bucketName = getVal('S3_BUCKET_NAME') || getVal('S3_BUCKET') || 'jahatedu';
  const region = getVal('S3_REGION') || 'us-east-1';
  const forcePathStyleRaw = getVal('S3_FORCE_PATH_STYLE');
  const forcePathStyle =
    forcePathStyleRaw !== undefined
      ? forcePathStyleRaw === 'true'
      : Boolean(endpoint && !endpoint.includes('amazonaws.com'));

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucketName,
    region,
    forcePathStyle,
  };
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
    // Keep original endpoint if URL parsing fails
  }
  return endpoint;
}

export async function getS3Client(customConfig?: S3Config): Promise<{
  client: S3Client;
  config: S3Config;
}> {
  if (customConfig) {
    const client = new S3Client({
      endpoint: customConfig.endpoint,
      credentials: {
        accessKeyId: customConfig.accessKeyId,
        secretAccessKey: customConfig.secretAccessKey,
      },
      region: customConfig.region,
      forcePathStyle: customConfig.forcePathStyle,
    });
    return { client, config: customConfig };
  }

  const now = Date.now();
  const cfg = await getS3Config();

  if (
    cachedClient &&
    cachedConfig &&
    now - cachedAt < CONFIG_TTL_MS &&
    cachedConfig.endpoint === cfg.endpoint &&
    cachedConfig.accessKeyId === cfg.accessKeyId &&
    cachedConfig.secretAccessKey === cfg.secretAccessKey &&
    cachedConfig.bucketName === cfg.bucketName &&
    cachedConfig.region === cfg.region &&
    cachedConfig.forcePathStyle === cfg.forcePathStyle
  ) {
    return { client: cachedClient, config: cachedConfig };
  }

  if (cachedClient) {
    try {
      cachedClient.destroy();
    } catch {
      // ignore
    }
  }

  cachedClient = new S3Client({
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
    region: cfg.region,
    forcePathStyle: cfg.forcePathStyle,
  });
  cachedConfig = cfg;
  cachedAt = now;

  return { client: cachedClient, config: cfg };
}

export async function ensureBucketExists(client: S3Client, bucketName: string): Promise<void> {
  if (!bucketName || verifiedBuckets.has(bucketName)) return;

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
          throw createErr;
        }
      }
    } else {
      throw err;
    }
  }
}

export async function checkS3Writable(): Promise<boolean> {
  try {
    const { client, config } = await getS3Client();
    if (!config.accessKeyId || !config.secretAccessKey || !config.bucketName) {
      return false;
    }
    await ensureBucketExists(client, config.bucketName);
    await client.send(new HeadBucketCommand({ Bucket: config.bucketName }));
    return true;
  } catch {
    return false;
  }
}

const MULTIPART_THRESHOLD_BYTES = 50 * 1024 * 1024; // 50 MB
const PART_SIZE_BYTES = 16 * 1024 * 1024; // 16 MB

async function closeReadStreamSafely(stream: fs.ReadStream): Promise<void> {
  if (stream.closed) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      stream.off('close', finish);
      resolve();
    };

    stream.once('close', finish);
    if (!stream.destroyed) {
      stream.destroy();
    }
    if (stream.closed) {
      finish();
    }
  });
}

export async function uploadBackupFileToS3(
  s3Key: string,
  filePath: string,
  contentType: string = 'application/gzip',
  metadata?: Record<string, string>,
  onProgress?: (uploadedBytes: number, totalBytes: number) => void
): Promise<{ bucket: string; key: string; sizeBytes: number; etag?: string }> {
  const { client, config } = await getS3Client();
  if (!config.accessKeyId || !config.secretAccessKey || !config.bucketName) {
    throw new Error('S3 credentials or bucket name are not configured');
  }

  await ensureBucketExists(client, config.bucketName);

  const stat = await fs.promises.stat(filePath);
  const totalBytes = stat.size;

  if (totalBytes <= MULTIPART_THRESHOLD_BYTES) {
    const bodyStream = fs.createReadStream(filePath);
    const ignoreBodyStreamError = () => {};
    bodyStream.on('error', ignoreBodyStreamError);
    try {
      const res = await client.send(
        new PutObjectCommand({
          Bucket: config.bucketName,
          Key: s3Key,
          Body: bodyStream,
          ContentLength: totalBytes,
          ContentType: contentType,
          Metadata: metadata,
        })
      );
      onProgress?.(totalBytes, totalBytes);
      return {
        bucket: config.bucketName,
        key: s3Key,
        sizeBytes: totalBytes,
        etag: res.ETag,
      };
    } finally {
      await closeReadStreamSafely(bodyStream);
      bodyStream.off('error', ignoreBodyStreamError);
    }
  }

  // Multipart upload for large archives (> 50 MB)
  const createRes = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: config.bucketName,
      Key: s3Key,
      ContentType: contentType,
      Metadata: metadata,
    })
  );

  const uploadId = createRes.UploadId;
  if (!uploadId) {
    throw new Error('Failed to initialize S3 multipart upload');
  }

  const completedParts: Array<{ ETag: string; PartNumber: number }> = [];
  let uploadedBytes = 0;

  try {
    const totalParts = Math.ceil(totalBytes / PART_SIZE_BYTES);
    for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
      const start = (partNumber - 1) * PART_SIZE_BYTES;
      const end = Math.min(start + PART_SIZE_BYTES, totalBytes) - 1;
      const partLength = end - start + 1;

      const partStream = fs.createReadStream(filePath, { start, end });
      const ignorePartStreamError = () => {};
      partStream.on('error', ignorePartStreamError);
      let uploadRes;
      try {
        uploadRes = await client.send(
          new UploadPartCommand({
            Bucket: config.bucketName,
            Key: s3Key,
            UploadId: uploadId,
            PartNumber: partNumber,
            Body: partStream,
            ContentLength: partLength,
          })
        );
      } finally {
        await closeReadStreamSafely(partStream);
        partStream.off('error', ignorePartStreamError);
      }

      if (!uploadRes.ETag) {
        throw new Error(`Missing ETag for multipart upload part ${partNumber}`);
      }

      completedParts.push({
        ETag: uploadRes.ETag,
        PartNumber: partNumber,
      });

      uploadedBytes += partLength;
      onProgress?.(uploadedBytes, totalBytes);
    }

    const completeRes = await client.send(
      new CompleteMultipartUploadCommand({
        Bucket: config.bucketName,
        Key: s3Key,
        UploadId: uploadId,
        MultipartUpload: { Parts: completedParts },
      })
    );

    return {
      bucket: config.bucketName,
      key: s3Key,
      sizeBytes: totalBytes,
      etag: completeRes.ETag,
    };
  } catch (err) {
    await client
      .send(
        new AbortMultipartUploadCommand({
          Bucket: config.bucketName,
          Key: s3Key,
          UploadId: uploadId,
        })
      )
      .catch(() => {});
    throw err;
  }
}

export async function headBackupObject(s3Key: string): Promise<{
  exists: boolean;
  contentLength?: number;
  contentType?: string;
  etag?: string;
}> {
  const { client, config } = await getS3Client();
  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: config.bucketName,
        Key: s3Key,
      })
    );
    return {
      exists: true,
      contentLength: res.ContentLength,
      contentType: res.ContentType,
      etag: res.ETag,
    };
  } catch (err: any) {
    const status = err?.$metadata?.httpStatusCode;
    const code = err?.name || err?.Code;
    if (status === 404 || code === 'NotFound' || code === 'NoSuchKey') {
      return { exists: false };
    }
    throw err;
  }
}

export async function getBackupObjectStream(s3Key: string) {
  const { client, config } = await getS3Client();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: config.bucketName,
      Key: s3Key,
    })
  );
  return {
    body: res.Body,
    contentLength: res.ContentLength,
    contentType: res.ContentType,
    etag: res.ETag,
  };
}

export async function getBackupPresignedDownloadUrl(
  s3Key: string,
  filename: string,
  expiresInSeconds: number = 300,
  clientHost?: string | null
): Promise<string> {
  const cfg = await getS3Config();
  const clientEndpoint = resolveClientS3Endpoint(cfg.endpoint, clientHost);
  const { client } = await getS3Client({
    ...cfg,
    endpoint: clientEndpoint,
  });

  const command = new GetObjectCommand({
    Bucket: cfg.bucketName,
    Key: s3Key,
    ResponseContentDisposition: `attachment; filename="${filename}"`,
  });

  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}
