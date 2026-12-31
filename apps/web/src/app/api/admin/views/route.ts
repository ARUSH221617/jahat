import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { VIEW_ENTITY_TYPES, type ViewEntityType } from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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
    const entityTypeRaw = searchParams.get("entityType") as ViewEntityType | null;
    const entityId = searchParams.get("entityId")?.trim() || undefined;
    const routePath = searchParams.get("routePath")?.trim() || undefined;
    const source = searchParams.get("source")?.trim() || undefined;
    const deviceType = searchParams.get("deviceType")?.trim() || undefined;
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10) || 25));

    const where: Record<string, unknown> = {};
    if (entityTypeRaw && VIEW_ENTITY_TYPES.includes(entityTypeRaw)) {
      where.entityType = entityTypeRaw;
    }
    if (entityId) where.entityId = entityId;
    if (routePath) where.routePath = { contains: routePath };
    if (source) where.source = source;
    if (deviceType) where.deviceType = deviceType;

    if (fromParam || toParam) {
      const viewedAtFilter: Record<string, Date> = {};
      if (fromParam) {
        const fromDate = new Date(fromParam);
        if (!Number.isNaN(fromDate.getTime())) viewedAtFilter.gte = fromDate;
      }
      if (toParam) {
        const toDate = new Date(toParam);
        if (!Number.isNaN(toDate.getTime())) viewedAtFilter.lte = toDate;
      }
      if (Object.keys(viewedAtFilter).length > 0) {
        where.viewedAt = viewedAtFilter;
      }
    }

    const [events, totalCount, topEntities] = await Promise.all([
      (db as any).viewEvent.findMany({
        where,
        orderBy: { viewedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      (db as any).viewEvent.count({ where }),
      (db as any).entityViewStat.findMany({
        where:
          entityTypeRaw && VIEW_ENTITY_TYPES.includes(entityTypeRaw)
            ? { entityType: entityTypeRaw }
            : undefined,
        orderBy: { totalViews: "desc" },
        take: 20,
      }),
    ]);

    return NextResponse.json({
      events,
      topEntities,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("[ADMIN_VIEWS_GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch view analytics" },
      { status: 500 }
    );
  }
}
