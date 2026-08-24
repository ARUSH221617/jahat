import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const comments = await db.comment.findMany({
      where: {
        OR: [
          { content: { contains: search } },
          { user: { name: { contains: search } } }
        ]
      },
      skip,
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            role: true,
            mobile: true,
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const totalCount = await db.comment.count({
      where: {
        OR: [
          { content: { contains: search } },
          { user: { name: { contains: search } } }
        ]
      }
    });

    return NextResponse.json({
      comments,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      }
    });
  } catch (error) {
    console.error("Error fetching admin comments:", error);
    return NextResponse.json({ error: "Failed to fetch comments" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role");
    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, status, content, showOnLanding } = body;

    if (!id) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const updateData: any = {};
    if (status !== undefined) updateData.status = status;
    if (content !== undefined) updateData.content = content;
    if (showOnLanding !== undefined) updateData.showOnLanding = showOnLanding;

    const comment = await db.comment.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            role: true,
            mobile: true,
          }
        }
      }
    });

    return NextResponse.json(comment);
  } catch (error) {
    console.error("Error updating comment status:", error);
    return NextResponse.json({ error: "Failed to update comment" }, { status: 500 });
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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "شناسه دیدگاه الزامی است" }, { status: 400 });
    }

    await db.comment.delete({
      where: { id },
    });

    return NextResponse.json({ message: "دیدگاه با موفقیت حذف شد" });
  } catch (error: any) {
    console.error("Error deleting comment:", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف دیدگاه" },
      { status: 500 }
    );
  }
}



