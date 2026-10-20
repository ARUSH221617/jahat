import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { s3GetPresignedUploadUrl } from '@/lib/s3-storage';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

export async function POST(request: Request): Promise<NextResponse> {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
  };

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
    }

    const { filename, contentType, fileSize } = await request.json();

    if (!filename || !contentType) {
      return NextResponse.json(
        { error: 'Filename and contentType are required' },
        { status: 400, headers }
      );
    }

    const normalizedMime = contentType.toLowerCase().trim();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        { error: 'فرمت فایل مجاز نیست. تنها فرمت‌های تصویر (JPEG, PNG, WebP) مجاز هستند.' },
        { status: 400, headers }
      );
    }

    const ext = filename.split('.').pop()?.toLowerCase();
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: 'پسوند فایل نامعتبر است.' },
        { status: 400, headers }
      );
    }

    // Maximum file size boundary: 10MB (mandatory)
    const MAX_FILE_SIZE = 10 * 1024 * 1024;
    if (!fileSize || typeof fileSize !== 'number' || fileSize > MAX_FILE_SIZE || fileSize <= 0) {
      return NextResponse.json(
        { error: 'حجم فایل الزامی بوده و حداکثر سقف مجاز ۱۰ مگابایت است.' },
        { status: 400, headers }
      );
    }

    // Prefix user uploads with user ID so we can verify ownership on GET requests
    const clientHost =
      request.headers.get('x-forwarded-host') || request.headers.get('host');
    const presignedData = await s3GetPresignedUploadUrl(
      filename,
      normalizedMime,
      session.user.id,
      900,
      clientHost
    );

    return NextResponse.json(presignedData, { status: 200, headers });
  } catch (error) {
    console.error('Error generating presigned URL:', error);
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500, headers }
    );
  }
}
