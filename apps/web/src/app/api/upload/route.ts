import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { s3GetPresignedUploadUrl } from '@/lib/s3-storage';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await auth();

    if (!session?.user?.id) {
       return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { filename, contentType } = await request.json();

    if (!filename || !contentType) {
      return NextResponse.json({ error: 'Filename and contentType are required' }, { status: 400 });
    }

    // Prefix user uploads with user ID so we can verify ownership on GET requests
    const clientHost =
      request.headers.get('x-forwarded-host') || request.headers.get('host');
    const presignedData = await s3GetPresignedUploadUrl(
      filename,
      contentType,
      session.user.id,
      900,
      clientHost
    );

    return NextResponse.json(presignedData);
  } catch (error) {
    console.error('Error generating presigned URL:', error);
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}
