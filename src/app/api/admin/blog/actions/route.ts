import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase();
    if (!session || (role !== "ADMIN" && role !== "SUPER_WRITER")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const [actions, total] = await Promise.all([
      db.postAction.findMany({
        where: {
          user: {
             name: { contains: search }
          }
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, mobile: true } },
        },
      }),
      db.postAction.count({
        where: {
          user: {
             name: { contains: search }
          }
        }
      }),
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
