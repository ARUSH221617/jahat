import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { getKeyFromUrl } from "@/lib/s3-storage";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role?.toUpperCase() || "";
    const canApprove = userRole === "ADMIN" || (await hasPermission(userRole, "media.approveActions"));

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status") || "PENDING";
    const action = searchParams.get("action") || undefined;
    const myOnly = searchParams.get("myOnly") === "true";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const skip = (page - 1) * limit;

    const where: any = {};

    // If user is not allowed to approve, or requested myOnly, scope to user's own requests
    if (!canApprove || myOnly) {
      where.userId = session.user.id;
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (action && action !== "ALL") {
      where.action = action;
    }

    const [requests, total, pendingCount, approvedCount, rejectedCount] = await Promise.all([
      db.mediaAction.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              mobile: true,
              avatar: true,
              role: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              name: true,
              mobile: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      db.mediaAction.count({ where }),
      db.mediaAction.count({
        where: !canApprove || myOnly ? { userId: session.user.id, status: "PENDING" } : { status: "PENDING" },
      }),
      db.mediaAction.count({
        where: !canApprove || myOnly ? { userId: session.user.id, status: "APPROVED" } : { status: "APPROVED" },
      }),
      db.mediaAction.count({
        where: !canApprove || myOnly ? { userId: session.user.id, status: "REJECTED" } : { status: "REJECTED" },
      }),
    ]);

    return NextResponse.json({
      requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      counts: {
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        total: pendingCount + approvedCount + rejectedCount,
      },
      canApprove,
    });
  } catch (error: any) {
    console.error("Error fetching media requests:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role?.toUpperCase() || "";
    const canRequest =
      userRole === "ADMIN" ||
      (await hasPermission(userRole, "media.requestApproval")) ||
      (await hasPermission(userRole, "media.access"));

    if (!canRequest) {
      return NextResponse.json({ error: "دسترسی ثبت درخواست رسانه ندارید" }, { status: 403 });
    }

    const body = await request.json();
    const { mediaUrl, action, reason, data } = body;

    if (!mediaUrl || !action) {
      return NextResponse.json(
        { error: "آدرس رسانه و نوع عملیات الزامی است" },
        { status: 400 }
      );
    }

    if (!["DELETE", "EDIT", "RENAME"].includes(action)) {
      return NextResponse.json({ error: "نوع عملیات نامعتبر است" }, { status: 400 });
    }

    const mediaKey = getKeyFromUrl(mediaUrl);

    const mediaAction = await db.mediaAction.create({
      data: {
        mediaUrl,
        mediaKey,
        action,
        reason: reason?.trim() || null,
        data: data || null,
        userId: session.user.id,
        status: "PENDING",
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            mobile: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      request: mediaAction,
      message: "درخواست شما با موفقیت ثبت شد و به صف بازبینی مدیران ارسال گردید.",
    });
  } catch (error: any) {
    console.error("Error creating media request:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
