import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { s3Delete, s3Put, s3Get, getKeyFromUrl } from '@/lib/s3-storage';
import { db } from '@/lib/db';
import { hasPermission } from '@/lib/permissions';
import sharp from 'sharp';

async function downloadFile(url: string): Promise<{ buffer: Buffer; contentType: string }> {
  // If it's a media URL, try reading directly from S3 first to avoid self-requests
  if (url.includes('/api/media/') || !url.startsWith('http')) {
    try {
      const key = getKeyFromUrl(url);
      const s3Response = await s3Get(key);
      if (s3Response.Body) {
        let buffer: Buffer;
        if (typeof s3Response.Body === 'string') {
          buffer = Buffer.from(s3Response.Body);
        } else if (Buffer.isBuffer(s3Response.Body)) {
          buffer = s3Response.Body;
        } else if (typeof (s3Response.Body as any).transformToByteArray === 'function') {
          buffer = Buffer.from(await (s3Response.Body as any).transformToByteArray());
        } else {
          const chunks: any[] = [];
          for await (const chunk of s3Response.Body as any) {
            chunks.push(chunk);
          }
          buffer = Buffer.concat(chunks);
        }
        const contentType = s3Response.ContentType || 'application/octet-stream';
        return { buffer, contentType };
      }
    } catch (s3Error) {
      console.warn('Failed to fetch direct from S3, falling back to fetch HTTP:', s3Error);
    }
  }

  // Fallback to fetch HTTP request
  let targetUrl = url;
  if (url.startsWith('/')) {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
    targetUrl = new URL(url, baseUrl).toString();
  }

  const response = await fetch(targetUrl);
  if (!response.ok) throw new Error(`Failed to fetch: ${response.statusText}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  return { buffer, contentType };
}

export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user.role?.toUpperCase() || "";
    const canDeleteDirect =
      userRole === "ADMIN" || (await hasPermission(userRole, "media.deleteDirect"));

    if (!canDeleteDirect) {
      return NextResponse.json(
        {
          error: "شما دسترسی حذف مستقیم رسانه را ندارید. لطفاً درخواست حذف ثبت کنید.",
          requiresApproval: true,
        },
        { status: 403 }
      );
    }

    const { url, urls } = await request.json();

    if (Array.isArray(urls) && urls.length > 0) {
      for (const u of urls) {
        try {
          await s3Delete(u);
        } catch (delErr) {
          console.warn(`Failed to delete blob: ${u}`, delErr);
        }
      }
      return NextResponse.json({ success: true, count: urls.length });
    }

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    await s3Delete(url);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting media:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = session.user.role?.toUpperCase() || "";
    const canEditDirect =
      userRole === "ADMIN" || (await hasPermission(userRole, "media.editDirect"));

    if (!canEditDirect) {
      return NextResponse.json(
        {
          error: "شما دسترسی ویرایش مستقیم رسانه را ندارید. لطفاً درخواست تغییر ثبت کنید.",
          requiresApproval: true,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action } = body;

    if (action === 'replace_confirm') {
      const { oldUrl, newUrl } = body;
      if (!oldUrl || !newUrl) {
        return NextResponse.json({ error: 'Missing URLs' }, { status: 400 });
      }

      // Update DB references
      await updateDatabaseReferences(oldUrl, newUrl);

      // Delete old blob
      await s3Delete(oldUrl);

      return NextResponse.json({ success: true });

    } else if (action === 'optimize') {
      const { url } = body;
      if (!url) {
        return NextResponse.json({ error: 'URL is required' }, { status: 400 });
      }

      // 1. Download image
      const { buffer } = await downloadFile(url);

      // 2. Convert to WebP
      const optimizedBuffer = await sharp(buffer)
        .webp({ quality: 80 })
        .toBuffer();

      // 3. Upload new blob
      // Preserve filename but change extension
      const filename = url.split('/').pop()?.split('.')[0] + '.webp' || 'optimized.webp';
      const { url: newUrl } = await s3Put(filename, optimizedBuffer, {
        contentType: 'image/webp',
      });

      // 4. Update DB references
      await updateDatabaseReferences(url, newUrl);

      // 5. Delete old blob
      await s3Delete(url);

      return NextResponse.json({ success: true, newUrl });
    } else if (action === 'rename') {
      const { url, newFilename } = body;
      if (!url || !newFilename) {
        return NextResponse.json({ error: 'URL and new filename are required' }, { status: 400 });
      }

      // 1. Download file
      const { buffer, contentType } = await downloadFile(url);

      // 2. Upload with new name
      const { url: newUrl } = await s3Put(newFilename, buffer, {
        contentType,
      });

      // 3. Update DB references
      await updateDatabaseReferences(url, newUrl);

      // 4. Delete old blob
      await s3Delete(url);

      return NextResponse.json({ success: true, newUrl });
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

  } catch (error) {
    console.error('Error processing media action:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

async function updateDatabaseReferences(oldUrl: string, newUrl: string) {
  // Update single-field direct matches concurrently
  await Promise.all([
    db.product.updateMany({
      where: { thumbnail: oldUrl },
      data: { thumbnail: newUrl },
    }),
    db.book.updateMany({
      where: { pdfUrl: oldUrl },
      data: { pdfUrl: newUrl },
    }),
    db.course.updateMany({
      where: { videoUrl: oldUrl },
      data: { videoUrl: newUrl },
    }),
    db.post.updateMany({
      where: { featuredImage: oldUrl },
      data: { featuredImage: newUrl },
    }),
    db.podcast.updateMany({
      where: { audioUrl: oldUrl },
      data: { audioUrl: newUrl },
    }),
    db.user.updateMany({
      where: { avatar: oldUrl },
      data: { avatar: newUrl },
    }),
    db.notification.updateMany({
      where: { image: oldUrl },
      data: { image: newUrl },
    }),
    db.courseLesson.updateMany({
      where: { thumbnailImage: oldUrl },
      data: { thumbnailImage: newUrl },
    }),
    db.courseLesson.updateMany({
      where: { videoUrl: oldUrl },
      data: { videoUrl: newUrl },
    }),
    db.testimonial.updateMany({
      where: { avatar: oldUrl },
      data: { avatar: newUrl },
    }),
  ]);

  // Concurrently find records containing oldUrl in array or rich-text fields
  const [
    coursesWithGallery,
    productsWithDesc,
    postsWithContent,
    testimonialsWithContent,
    contactsWithMessage,
  ] = await Promise.all([
    db.course.findMany({
      where: { gallery: { path: [], array_contains: oldUrl } },
    }),
    db.product.findMany({
      where: { description: { contains: oldUrl } },
    }),
    db.post.findMany({
      where: { content: { contains: oldUrl } },
    }),
    db.testimonial.findMany({
      where: { content: { contains: oldUrl } },
    }),
    db.contact.findMany({
      where: { message: { contains: oldUrl } },
    }),
  ]);

  // Concurrently update all matched records across entities
  const updatePromises: Promise<any>[] = [];

  for (const course of coursesWithGallery) {
    if (Array.isArray(course.gallery)) {
      const updatedGallery = (course.gallery as string[]).map((url) =>
        url === oldUrl ? newUrl : url,
      );
      updatePromises.push(
        db.course.update({
          where: { id: course.id },
          data: { gallery: updatedGallery },
        }),
      );
    }
  }

  for (const product of productsWithDesc) {
    const newDesc = product.description.replaceAll(oldUrl, newUrl);
    updatePromises.push(
      db.product.update({
        where: { id: product.id },
        data: { description: newDesc },
      }),
    );
  }

  for (const post of postsWithContent) {
    const newContent = post.content.replaceAll(oldUrl, newUrl);
    updatePromises.push(
      db.post.update({
        where: { id: post.id },
        data: { content: newContent },
      }),
    );
  }

  for (const testimonial of testimonialsWithContent) {
    const newContent = testimonial.content.replaceAll(oldUrl, newUrl);
    updatePromises.push(
      db.testimonial.update({
        where: { id: testimonial.id },
        data: { content: newContent },
      }),
    );
  }

  for (const contact of contactsWithMessage) {
    const newMessage = contact.message.replaceAll(oldUrl, newUrl);
    updatePromises.push(
      db.contact.update({
        where: { id: contact.id },
        data: { message: newMessage },
      }),
    );
  }

  if (updatePromises.length > 0) {
    await Promise.all(updatePromises);
  }
}
