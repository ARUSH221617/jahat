import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role") || "";
    if (!userRole || !["ADMIN", "SUPER_WRITER"].includes(userRole)) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "15");
    const status = searchParams.get("status") || "";
    const type = searchParams.get("type") || "";
    const search = searchParams.get("search") || "";
    const scheduledPostId = searchParams.get("scheduledPostId") || "";
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (scheduledPostId) where.scheduledPostId = scheduledPostId;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { topic: { contains: search, mode: "insensitive" } },
        { id: { contains: search } },
      ];
    }

    const [runs, total] = await Promise.all([
      db.generationRun.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          steps: {
            select: {
              id: true,
              key: true,
              name: true,
              status: true,
              order: true,
              progressPercent: true,
              progressMessage: true,
              model: true,
              cost: true,
              startedAt: true,
              completedAt: true,
            },
            orderBy: { order: "asc" },
          },
        },
      }),
      db.generationRun.count({ where }),
    ]);

    return NextResponse.json({
      runs,
      pagination: {
        page,
        limit,
        totalCount: total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("[API: runs] Error listing runs:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
