import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const testimonials = await db.testimonial.findMany({
      orderBy: {
        createdAt: 'desc'
      },
      take: 6
    });

    const comments = await db.comment.findMany({
      where: {
        status: 'APPROVED',
        showOnLanding: true,
      },
      include: {
        user: {
          select: {
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 6,
    });

    const formattedComments = comments.map((c) => ({
      id: `comment-${c.id}`,
      name: c.user?.name || 'کاربر سایت',
      role: 'دانش‌آموز دوره',
      content: c.content,
      avatar: c.user?.avatar || '',
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    return NextResponse.json([...formattedComments, ...testimonials].slice(0, 6));
  } catch (error) {
    console.error('Error fetching testimonials:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const isAdmin = session?.user?.role === "admin" || session?.user?.role === "ADMIN";
    if (!session || !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { name, role, content, avatar } = await request.json();

    // Validate required fields
    if (!name || !role || !content) {
      return NextResponse.json(
        { error: 'Name, role, and content are required' },
        { status: 400 }
      );
    }

    // Create new testimonial
    const testimonial = await db.testimonial.create({
      data: {
        name,
        role,
        content,
        avatar: avatar || null,
      },
    });

    return NextResponse.json(
      { 
        success: true, 
        message: 'Testimonial created successfully',
        testimonial 
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Error creating testimonial:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}