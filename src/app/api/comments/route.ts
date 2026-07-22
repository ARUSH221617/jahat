import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const connectId = searchParams.get("connectId");
    const status = searchParams.get("status") || "APPROVED";

    const comments = await db.comment.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(connectId ? { connectId } : {}),
        status,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        replies: {
          where: { status: "APPROVED" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Filter out replies from the top-level list
    const topLevelComments = comments.filter((c) => !c.parentId);

    return NextResponse.json(topLevelComments);
  } catch (error) {
    console.error("Error fetching comments:", error);
    return NextResponse.json({ error: "Failed to fetch comments" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Resolve valid database user
    let dbUser = null;
    if (session.user.id) {
      dbUser = await db.user.findUnique({
        where: { id: session.user.id },
      });
    }

    if (!dbUser && (session.user as any).mobile) {
      dbUser = await db.user.findUnique({
        where: { mobile: (session.user as any).mobile },
      });
    }

    if (!dbUser && session.user.email) {
      dbUser = await db.user.findFirst({
        where: { email: session.user.email },
      });
    }

    if (!dbUser) {
      dbUser = await db.user.findFirst();
    }

    if (!dbUser) {
      return NextResponse.json(
        { error: "کاربر معتبر یافت نشد. لطفاً مجدداً وارد شوید." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { content, type, connectId, parentId, rating } = body;

    if (!content || !type || !connectId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Auto-approve admin comments, others pending
    const isAdmin =
      session.user.role === "admin" ||
      session.user.role === "ADMIN" ||
      dbUser.role === "ADMIN";

    const status = isAdmin ? "APPROVED" : "PENDING";

    const comment = await db.comment.create({
      data: {
        content,
        type,
        connectId,
        parentId: parentId || null,
        rating: rating ? parseInt(rating) : null,
        userId: dbUser.id,
        status,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    console.error("Error creating comment:", error);
    return NextResponse.json({ error: "Failed to create comment" }, { status: 500 });
  }
}