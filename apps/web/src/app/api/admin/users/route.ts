import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { auth } from '@/lib/auth';
import { userSchema, userUpdateSchema } from '@/lib/validations';

export async function GET(request: NextRequest) {
  try {
    // Verify admin session
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole || userRole.toUpperCase() === "USER") {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (id) {
      const user = await db.user.findUnique({
        where: { id },
      });
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      return NextResponse.json(user);
    }

    const isAll = searchParams.get('all') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    
    const skip = (page - 1) * limit;

    const whereClause = search ? {
      OR: [
        { name: { contains: search } },
        { mobile: { contains: search } },
      ],
    } : undefined;
    
    // Get users with optional search
    const users = await db.user.findMany({
      where: whereClause,
      ...(isAll ? {} : { skip, take: limit }),
      orderBy: { createdAt: 'desc' },
    });

    // Get total count for pagination
    const totalCount = await db.user.count({
      where: whereClause,
    });
    
    return new Response(
      JSON.stringify({
        users,
        pagination: {
          page: isAll ? 1 : page,
          limit: isAll ? totalCount : limit,
          totalCount,
          totalPages: isAll ? 1 : Math.ceil(totalCount / limit),
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching users:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch users' }), {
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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    const result = userSchema.safeParse(body);
    if (!result.success) {
      return new Response(
        JSON.stringify({ error: "Validation failed", details: result.error.format() }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const { name, mobile, role } = result.data;

    // Create new user
    const newUser = await db.user.create({
      data: {
        name: name || null,
        mobile,
        role: (role as any) || "USER",
      },
    });

    return new Response(JSON.stringify(newUser), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error creating user:', error);
    return new Response(JSON.stringify({ error: 'Failed to create user' }), {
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
    const result = userUpdateSchema.safeParse(body);

    if (!result.success) {
      return new Response(
        JSON.stringify({ error: "Validation failed", details: result.error.format() }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const { id, name, mobile, role } = result.data;

    const updateData: any = {};
    if (name !== undefined) updateData.name = name || null;
    if (mobile !== undefined) updateData.mobile = mobile;
    if (role) updateData.role = role;

    // Update user
    const updatedUser = await db.user.update({
      where: { id },
      data: updateData,
    });

    return new Response(JSON.stringify(updatedUser), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return new Response(JSON.stringify({ error: 'Failed to update user' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Verify admin session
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
      return NextResponse.json({ error: 'شناسه کاربر الزامی است' }, { status: 400 });
    }

    // Clean up dependent user records in transaction before deleting user
    await db.$transaction(async (tx) => {
      await tx.pushSubscription.deleteMany({ where: { userId: id } });
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.device.deleteMany({ where: { userId: id } });
      await tx.lessonProgress.deleteMany({ where: { userId: id } });
      await tx.chat.deleteMany({ where: { userId: id } });
      await tx.document.deleteMany({ where: { userId: id } });
      await tx.suggestion.deleteMany({ where: { userId: id } });
      await tx.comment.deleteMany({ where: { userId: id } });
      await tx.certificate.deleteMany({ where: { userId: id } });
      await tx.mediaAction.deleteMany({ where: { userId: id } });
      await tx.postAction.deleteMany({ where: { userId: id } });

      const userOrders = await tx.order.findMany({
        where: { userId: id },
        select: { id: true },
      });
      if (userOrders.length > 0) {
        const orderIds = userOrders.map((o) => o.id);
        await tx.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.order.deleteMany({ where: { id: { in: orderIds } } });
      }

      await tx.user.delete({
        where: { id },
      });
    });

    return NextResponse.json({ message: 'کاربر با موفقیت حذف شد' }, { status: 200 });
  } catch (error: any) {
    console.error('Error deleting user:', error);
    return NextResponse.json(
      { error: error?.message || 'خطا در حذف کاربر' },
      { status: 500 }
    );
  }
}



