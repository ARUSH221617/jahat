import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { hasPermission } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  try {
    const userRole = request.headers.get("x-user-role") || "";
    const userId = request.headers.get("x-user-id") || "";

    if (!userRole || !userId) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const canApprove = await hasPermission(userRole, "blog.approveActions");

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const where: any = {};
    if (!canApprove) {
      where.userId = userId;
    }

    if (search) {
      where.user = {
        name: { contains: search },
      };
    }

    const [actions, total] = await Promise.all([
      db.postAction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, mobile: true } },
        },
      }),
      db.postAction.count({ where }),
    ]);

    return NextResponse.json({
      actions,
      pagination: {
        totalCount: total,
        totalPages: Math.ceil(total / limit),
        page,
        limit,
      },
    });
  } catch (error) {
    console.error("[BLOG_ACTION_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
