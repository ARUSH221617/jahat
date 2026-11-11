import { db } from '@/lib/db';
import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { testimonialSchema, testimonialUpdateSchema } from '@/lib/validations';

export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");

    if (!userRole) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (id) {
      if (id.startsWith("comment_") || id.startsWith("comment-")) {
        const commentId = id.replace(/^(comment_|comment-)/, "");
        const comment = await db.comment.findUnique({
          where: { id: commentId },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
                role: true,
                mobile: true,
              },
            },
          },
        });
        if (!comment) {
          return NextResponse.json({ error: "Comment not found" }, { status: 404 });
        }
        return NextResponse.json({
          id: comment.id,
          name: comment.user?.name || "کاربر سایت",
          role: comment.type === "course" ? "دانش‌آموز دوره" : "کاربر سایت",
          content: comment.content,
          avatar: comment.user?.avatar || "",
          status: comment.status,
          showOnLanding: comment.showOnLanding,
          rating: comment.rating,
          type: comment.type,
          connectId: comment.connectId,
          isComment: true,
          createdAt: comment.createdAt,
          updatedAt: comment.updatedAt,
        });
      }

      const testimonial = await db.testimonial.findUnique({
        where: { id },
      });
      if (testimonial) {
        return NextResponse.json(testimonial);
      }

      // Fallback check in comment
      const commentFallback = await db.comment.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
              role: true,
              mobile: true,
            },
          },
        },
      });

      if (!commentFallback) {
        return NextResponse.json({ error: "Testimonial not found" }, { status: 404 });
      }

      return NextResponse.json({
        id: commentFallback.id,
        name: commentFallback.user?.name || "کاربر سایت",
        role: commentFallback.type === "course" ? "دانش‌آموز دوره" : "کاربر سایت",
        content: commentFallback.content,
        avatar: commentFallback.user?.avatar || "",
        status: commentFallback.status,
        showOnLanding: commentFallback.showOnLanding,
        rating: commentFallback.rating,
        type: commentFallback.type,
        connectId: commentFallback.connectId,
        isComment: true,
        createdAt: commentFallback.createdAt,
        updatedAt: commentFallback.updatedAt,
      });
    }

    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    const statusFilter = searchParams.get('status') || '';

    const skip = (page - 1) * limit;

    const testimonialWhere = search ? {
      OR: [
        { name: { contains: search } },
        { role: { contains: search } },
        { content: { contains: search } },
      ],
    } : {};

    const commentWhere: any = {
      parentId: null, // Only top-level comments
    };
    if (search) {
      commentWhere.OR = [
        { content: { contains: search } },
        { user: { name: { contains: search } } },
      ];
    }
    if (statusFilter) {
      commentWhere.status = statusFilter;
    }

    const [rawTestimonials, rawComments, commentCount, testimonialCount] = await Promise.all([
      statusFilter && statusFilter !== "APPROVED"
        ? Promise.resolve([])
        : db.testimonial.findMany({
            where: testimonialWhere,
            orderBy: { createdAt: 'desc' },
          }),
      db.comment.findMany({
        where: commentWhere,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
              role: true,
              mobile: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.comment.count({ where: commentWhere }),
      statusFilter && statusFilter !== "APPROVED"
        ? Promise.resolve(0)
        : db.testimonial.count({ where: testimonialWhere }),
    ]);

    const formattedTestimonials = rawTestimonials.map((t) => ({
      id: t.id,
      name: t.name,
      role: t.role,
      content: t.content,
      avatar: t.avatar || "",
      status: "APPROVED" as const,
      showOnLanding: true,
      rating: 5,
      type: "testimonial",
      isComment: false,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));

    const formattedComments = rawComments.map((c) => ({
      id: c.id,
      name: c.user?.name || "کاربر سایت",
      role: c.type === "course" ? "دانش‌آموز دوره" : "کاربر سایت",
      content: c.content,
      avatar: c.user?.avatar || "",
      status: (c.status || "PENDING") as "PENDING" | "APPROVED" | "REJECTED",
      showOnLanding: c.showOnLanding,
      rating: c.rating || 5,
      type: c.type,
      connectId: c.connectId,
      isComment: true,
      user: c.user,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    const combined = [...formattedComments, ...formattedTestimonials].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const totalCount = combined.length;
    const paginated = combined.slice(skip, skip + limit);

    return NextResponse.json({
      testimonials: paginated,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching testimonials:', error);
    return NextResponse.json({ error: 'Failed to fetch testimonials' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");

    if (!userRole) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    const result = testimonialSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const { name, role, content, avatar } = result.data;

    const newTestimonial = await db.testimonial.create({
      data: {
        name,
        role,
        content,
        avatar: avatar || "",
      },
    });

    return NextResponse.json(newTestimonial, { status: 201 });
  } catch (error) {
    console.error('Error creating testimonial:', error);
    return NextResponse.json({ error: 'Failed to create testimonial' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");

    if (!userRole) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    const result = testimonialUpdateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const { id, name, role, content, avatar, status, showOnLanding } = result.data;

    // Check if ID belongs to Comment first or Testimonial
    const commentRecord = await db.comment.findUnique({
      where: { id },
    });

    if (commentRecord) {
      const updatedComment = await db.comment.update({
        where: { id },
        data: {
          ...(content !== undefined ? { content } : {}),
          ...(status !== undefined ? { status } : {}),
          ...(showOnLanding !== undefined ? { showOnLanding } : {}),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
              role: true,
              mobile: true,
            },
          },
        },
      });

      return NextResponse.json({
        id: updatedComment.id,
        name: updatedComment.user?.name || "کاربر سایت",
        role: updatedComment.type === "course" ? "دانش‌آموز دوره" : "کاربر سایت",
        content: updatedComment.content,
        avatar: updatedComment.user?.avatar || "",
        status: updatedComment.status,
        showOnLanding: updatedComment.showOnLanding,
        rating: updatedComment.rating,
        type: updatedComment.type,
        connectId: updatedComment.connectId,
        isComment: true,
        createdAt: updatedComment.createdAt,
        updatedAt: updatedComment.updatedAt,
      });
    }

    const updatedTestimonial = await db.testimonial.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(content !== undefined ? { content } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
      },
    });

    return NextResponse.json(updatedTestimonial);
  } catch (error) {
    console.error('Error updating testimonial:', error);
    return NextResponse.json({ error: 'Failed to update testimonial' }, { status: 500 });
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
      return NextResponse.json({ error: 'شناسه نظر الزامی است' }, { status: 400 });
    }

    // Check if it's comment or testimonial
    const commentRecord = await db.comment.findUnique({
      where: { id },
    });

    if (commentRecord) {
      await db.comment.delete({
        where: { id },
      });
      return NextResponse.json({ message: 'دیدگاه کاربر با موفقیت حذف شد' });
    }

    await db.testimonial.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'نظر کاربر با موفقیت حذف شد' });
  } catch (error: any) {
    console.error('Error deleting testimonial:', error);
    return NextResponse.json(
      { error: error?.message || 'خطا در حذف نظر کاربر' },
      { status: 500 }
    );
  }
}



