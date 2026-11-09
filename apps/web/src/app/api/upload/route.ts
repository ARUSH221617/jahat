import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { s3GetPresignedUploadUrl } from '@/lib/s3-storage';
import { hasPermission } from '@/lib/permissions';

// Restricted whitelist for students / regular users (avatars, profile pictures)
const STUDENT_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const STUDENT_ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
const STUDENT_MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// Whitelist for staff/instructors/admins (curriculum videos, podcasts/audio, PDFs, course documents, images)
const STAFF_ALLOWED_MIME_TYPES = new Set([
  // Images
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/bmp',
  'image/ico',
  'image/x-icon',
  'image/avif',
  // Videos
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/ogg',
  'video/x-msvideo',
  'video/x-m4v',
  'video/3gpp',
  'video/mp2t',
  // Audios
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
  'audio/x-m4a',
  'audio/mp4',
  'audio/m4a',
  // Documents & Archives
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/vnd.rar',
  'text/plain',
  'text/csv',
  'application/json',
  // Binary stream fallback (validated by extension)
  'application/octet-stream',
]);

const STAFF_ALLOWED_EXTENSIONS = new Set([
  // Images
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'bmp', 'ico', 'avif',
  // Videos
  'mp4', 'webm', 'mov', 'mkv', 'ogg', 'avi', 'm4v', '3gp', 'ts', 'm3u8',
  // Audios
  'mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a', 'wma',
  // Documents & Archives
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'txt', 'csv', 'json',
]);

const STAFF_MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB

export async function POST(request: Request): Promise<NextResponse> {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
  };

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
    }

    const headerRole = request.headers.get('x-user-role');
    const userRole = (headerRole || (session.user as any)?.role || '').toUpperCase();
    const isStaff =
      userRole === 'ADMIN' ||
      (await hasPermission(userRole, 'media.access')) ||
      (await hasPermission(userRole, 'courses.access'));

    const { filename, contentType, fileSize } = await request.json();

    if (!filename || !contentType) {
      return NextResponse.json(
        { error: 'Filename and contentType are required' },
        { status: 400, headers }
      );
    }

    const normalizedMime = contentType.toLowerCase().trim();
    const ext = filename.split('.').pop()?.toLowerCase();

    if (!isStaff) {
      // Strict guardrail for students: only image/jpeg, image/png, image/webp up to 10MB
      if (!STUDENT_ALLOWED_MIME_TYPES.has(normalizedMime)) {
        return NextResponse.json(
          { error: 'فرمت فایل مجاز نیست. تنها فرمت‌های تصویر (JPEG, PNG, WebP) مجاز هستند.' },
          { status: 400, headers }
        );
      }

      if (!ext || !STUDENT_ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json(
          { error: 'پسوند فایل نامعتبر است.' },
          { status: 400, headers }
        );
      }

      if (fileSize && (typeof fileSize !== 'number' || fileSize > STUDENT_MAX_FILE_SIZE || fileSize <= 0)) {
        return NextResponse.json(
          { error: 'حجم فایل الزامی بوده و حداکثر سقف مجاز ۱۰ مگابایت است.' },
          { status: 400, headers }
        );
      }
    } else {
      // Staff validation: allow media (images, videos, audios, documents), block dangerous executables/scripts
      if (!ext || !STAFF_ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json(
          { error: 'پسوند فایل نامعتبر است. فایل‌های اجرایی یا پسوندهای ناشناخته مجاز نیستند.' },
          { status: 400, headers }
        );
      }

      const isDisallowedMime =
        normalizedMime.includes('executable') ||
        normalizedMime.includes('msdownload') ||
        normalizedMime.includes('javascript') ||
        normalizedMime.includes('php');

      if (isDisallowedMime || (!STAFF_ALLOWED_MIME_TYPES.has(normalizedMime) && normalizedMime !== 'application/octet-stream')) {
        return NextResponse.json(
          { error: 'فرمت فایل مجاز نیست.' },
          { status: 400, headers }
        );
      }

      if (fileSize && (typeof fileSize !== 'number' || fileSize > STAFF_MAX_FILE_SIZE || fileSize <= 0)) {
        return NextResponse.json(
          { error: 'حجم فایل خارج از محدوده مجاز (حداکثر ۵ گیگابایت) است.' },
          { status: 400, headers }
        );
      }
    }

    // Prefix user uploads with user ID so we can verify ownership on GET requests
    const clientHost =
      request.headers.get('x-forwarded-host') || request.headers.get('host');
    const presignedData = clientHost
      ? await s3GetPresignedUploadUrl(
          filename,
          normalizedMime,
          session.user.id,
          900,
          clientHost
        )
      : await s3GetPresignedUploadUrl(
          filename,
          normalizedMime,
          session.user.id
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
