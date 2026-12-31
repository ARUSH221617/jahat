import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  VIEW_DEDUP_WINDOW_MS,
  VIEW_ENTITY_TYPES,
  VIEW_SESSION_COOKIE,
  detectDeviceType,
  hashIpAddress,
  isBotUserAgent,
  trackViewSchema,
  type ViewEntityType,
} from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get("entityType") as ViewEntityType | null;
    const entityId = searchParams.get("entityId")?.trim();

    if (!entityType || !VIEW_ENTITY_TYPES.includes(entityType) || !entityId) {
      return NextResponse.json(
        { error: "entityType and entityId are required" },
        { status: 400 }
      );
    }

    const stat = await (db as any).entityViewStat.findUnique({
      where: {
        entityType_entityId: {
          entityType,
          entityId,
        },
      },
      select: {
        totalViews: true,
        uniqueViews: true,
        lastViewedAt: true,
      },
    });

    return NextResponse.json({
      entityType,
      entityId,
      totalViews: stat?.totalViews ?? 0,
      uniqueViews: stat?.uniqueViews ?? 0,
      lastViewedAt: stat?.lastViewedAt ?? null,
    });
  } catch (error) {
    console.error("[VIEWS_GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch view stats" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = trackViewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid view payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { entityType, entityId, routePath, queryString, source, metadata } =
      parsed.data;

    const userAgent = request.headers.get("user-agent") || null;
    if (isBotUserAgent(userAgent)) {
      return NextResponse.json({ recorded: false, reason: "bot" }, { status: 200 });
    }

    const session = await auth();
    const userId = session?.user?.id || null;

    let sessionId = request.cookies.get(VIEW_SESSION_COOKIE)?.value || null;
    let shouldSetCookie = false;
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      shouldSetCookie = true;
    }

    const ipRaw =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      null;
    const ipHash = hashIpAddress(ipRaw);
    const referrer = request.headers.get("referer") || null;
    const country =
      request.headers.get("cf-ipcountry") ||
      request.headers.get("x-vercel-ip-country") ||
      null;
    const deviceType = detectDeviceType(userAgent);
    const now = new Date();
    const windowStart = new Date(now.getTime() - VIEW_DEDUP_WINDOW_MS);

    const recentWhere = userId
      ? {
          entityType,
          entityId,
          userId,
          viewedAt: { gte: windowStart },
        }
      : {
          entityType,
          entityId,
          sessionId,
          viewedAt: { gte: windowStart },
        };

    const result = await db.$transaction(async (tx) => {
      const recentEvent = await (tx as any).viewEvent.findFirst({
        where: recentWhere,
        select: { id: true },
      });

      const isUnique = !recentEvent;

      await (tx as any).viewEvent.create({
        data: {
          entityType,
          entityId,
          routePath,
          queryString: queryString || null,
          source: source || null,
          referrer,
          userId,
          sessionId,
          ipHash,
          userAgent,
          deviceType,
          country,
          metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : undefined,
          viewedAt: now,
        },
      });

      const stat = await (tx as any).entityViewStat.upsert({
        where: {
          entityType_entityId: {
            entityType,
            entityId,
          },
        },
        create: {
          entityType,
          entityId,
          totalViews: 1,
          uniqueViews: isUnique ? 1 : 0,
          lastViewedAt: now,
        },
        update: {
          totalViews: { increment: 1 },
          ...(isUnique ? { uniqueViews: { increment: 1 } } : {}),
          lastViewedAt: now,
        },
        select: {
          totalViews: true,
          uniqueViews: true,
        },
      });

      return {
        totalViews: stat.totalViews as number,
        uniqueViews: stat.uniqueViews as number,
        deduplicated: !isUnique,
      };
    });

    const response = NextResponse.json(
      {
        recorded: true,
        ...result,
      },
      { status: 201 }
    );

    if (shouldSetCookie && sessionId) {
      response.cookies.set(VIEW_SESSION_COOKIE, sessionId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch (error) {
    console.error("[VIEWS_POST]", error);
    return NextResponse.json(
      { error: "Failed to record view" },
      { status: 500 }
    );
  }
}
