import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { notificationQueue } from "@/lib/queue/queue";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const targeting = searchParams.get("targeting") || "";

    const skip = (page - 1) * limit;

    if (targeting === "all") {
      // Group by broadcastId (which is not null)
      const whereClause: any = {
        broadcastId: { not: null },
      };
      if (search) {
        whereClause.OR = [
          { title: { contains: search } },
          { body: { contains: search } },
        ];
      }

      const notifications = await db.notification.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              name: true,
              mobile: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      // Group in memory
      const groupsMap = new Map<string, any>();
      for (const notif of notifications) {
        const bcId = notif.broadcastId!;
        if (!groupsMap.has(bcId)) {
          groupsMap.set(bcId, {
            id: bcId, // row ID for key
            isGroup: true,
            title: notif.title,
            body: notif.body,
            image: notif.image,
            url: notif.url,
            createdAt: notif.createdAt,
            read: notif.read,
            notifications: [],
          });
        }
        groupsMap.get(bcId).notifications.push(notif);
      }

      const groupedData = Array.from(groupsMap.values());
      const totalCount = groupedData.length;
      const paginatedData = groupedData.slice(skip, skip + limit);

      return NextResponse.json({
        notifications: paginatedData,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      });
    }

    // Normal query (individual or all logs)
    const whereClause: any = {};
    if (targeting === "individual") {
      whereClause.broadcastId = null;
    }
    if (search) {
      whereClause.OR = [
        { title: { contains: search } },
        { body: { contains: search } },
      ];
    }

    const notifications = await db.notification.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            name: true,
            mobile: true,
          },
        },
      },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    const totalCount = await db.notification.count({
      where: whereClause,
    });

    return NextResponse.json({
      notifications,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { userId, type, title, body: text, url, image } = body;

    if (!userId || !type || !title || !text) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const broadcastId = userId === "all" ? `bc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}` : null;

    const job = await notificationQueue.add("send-notification", {
      userId,
      type,
      title,
      body: text,
      url,
      image,
      broadcastId,
    });

    return NextResponse.json({ success: true, jobId: job.id });
  } catch (error) {
    console.error("Error enqueuing notification:", error);
    return NextResponse.json({ error: "Failed to trigger notification" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Notification ID is required" }, { status: 400 });
    }

    if (id.startsWith("bc-")) {
      // It's a broadcast ID. Delete all records matching this broadcast ID.
      await db.notification.deleteMany({
        where: { broadcastId: id },
      });
      return NextResponse.json({ message: "Broadcast notifications deleted successfully" });
    }

    await db.notification.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Notification deleted successfully" });
  } catch (error) {
    console.error("Error deleting notification:", error);
    return NextResponse.json({ error: "Failed to delete notification" }, { status: 500 });
  }
}
