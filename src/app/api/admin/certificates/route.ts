import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { auth } from '@/lib/auth';
import { certificateSchema, certificateUpdateSchema } from '@/lib/validations';

export async function GET(request: NextRequest) {
  try {
    // Verify admin session
    const userRole = request.headers.get("x-user-role");

    if (!userRole) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    
    const skip = (page - 1) * limit;
    
    // Get certificates with optional search
    const certificates = await db.certificate.findMany({
      where: {
        OR: [
          { userId: { contains: search } },
          { courseId: { contains: search } },
          { certificateNo: { contains: search } },
        ],
      },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: true,
        course: true,
      },
    });

    // Get total count for pagination
    const totalCount = await db.certificate.count({
      where: {
        OR: [
          { userId: { contains: search } },
          { courseId: { contains: search } },
          { certificateNo: { contains: search } },
        ],
      },
    });
    
    return new Response(
      JSON.stringify({
        certificates,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching certificates:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch certificates' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Verify admin session
    const userRole = request.headers.get("x-user-role");

    if (!userRole) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = await request.json();

    const result = certificateSchema.safeParse(body);
    if (!result.success) {
      return new Response(
        JSON.stringify({ error: "Validation failed", details: result.error.format() }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const { userId, courseId, status } = result.data;

    // Create new certificate
    const newCertificate = await db.certificate.create({
      data: {
        userId,
        courseId,
        status: status || 'valid',
      },
    });

    return new Response(JSON.stringify(newCertificate), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error creating certificate:', error);
    return new Response(JSON.stringify({ error: 'Failed to create certificate' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Verify admin session
    const userRole = request.headers.get("x-user-role");

    if (!userRole) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    const result = certificateUpdateSchema.safeParse(body);
    if (!result.success) {
      return new Response(
        JSON.stringify({ error: "Validation failed", details: result.error.format() }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const { id, status } = result.data;

    // Update certificate
    const updatedCertificate = await db.certificate.update({
      where: { id },
      data: {
        status: status || undefined,
      },
    });

    return new Response(JSON.stringify(updatedCertificate), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error updating certificate:', error);
    return new Response(JSON.stringify({ error: 'Failed to update certificate' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'شناسه مدرک الزامی است' }, { status: 400 });
    }

    await db.certificate.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'مدرک با موفقیت حذف شد' }, { status: 200 });
  } catch (error: any) {
    console.error('Error deleting certificate:', error);
    return NextResponse.json(
      { error: error?.message || 'خطا در حذف مدرک' },
      { status: 500 }
    );
  }
}


