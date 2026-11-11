/**
 * Client-side utility for direct S3 upload via presigned PUT URLs.
 * Bypasses Next.js server limits to support large file uploads (images, audio, video, pdf, zip).
 */
export async function uploadFile(
  file: File
): Promise<{ url: string; pathname: string }> {
  const contentType = file.type || 'application/octet-stream';

  // 1. Request presigned upload URL from the server
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      filename: file.name,
      contentType,
      fileSize: file.size,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to generate upload signature');
  }

  const { uploadUrl, fileUrl, pathname } = await res.json();

  // 2. Upload file directly to S3 via PUT request
  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': contentType,
    },
  });

  if (!uploadRes.ok) {
    throw new Error('Failed to upload file directly to storage');
  }

  return {
    url: fileUrl,
    pathname,
  };
}
