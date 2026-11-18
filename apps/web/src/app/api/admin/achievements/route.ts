import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { achievementSchema } from "@/lib/achievements";

async function requireAchievementsAccess() {
  let role = "";
  let userId = "";

  const session = await auth();
  role = (session?.user as any)?.role || "";
  userId = (session?.user as any)?.id || "";

  if (!role) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const allowed = await hasPermission(role, "achievements.access");
  if (!allowed) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { role, userId };
}

export async function GET(request: NextRequest) {
  try {
    const access = await requireAchievementsAccess();
    if (access.error) return access.error;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10", 10)));
    const search = (searchParams.get("search") || "").trim();
    const isActive = searchParams.get("isActive");
    const conditionType = searchParams.get("conditionType");
    const skip = (page - 1) * limit;

    const where: any = {};

    if (search) {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (isActive === "true" || isActive === "false") {
      where.isActive = isActive === "true";
    }

    if (conditionType) {
      where.conditionType = conditionType;
    }

    const [achievements, totalCount] = await Promise.all([
      db.achievement.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ order: "asc" }, { createdAt: "desc" }],
        include: {
          _count: { select: { userAchievements: true } },
        },
      }),
      db.achievement.count({ where }),
    ]);

    return NextResponse.json({
      achievements,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
    });
  } catch (error) {
    console.error("[ADMIN_ACHIEVEMENTS_GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch achievements" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireAchievementsAccess();
    if (access.error) return access.error;

    const json = await request.json();
    const body = achievementSchema.parse(json);

    const existing = await db.achievement.findUnique({
      where: { code: body.code },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "کد دستاورد تکراری است. لطفاً کد دیگری انتخاب کنید." },
        { status: 409 }
      );
    }

    const achievement = await db.achievement.create({
      data: {
        code: body.code,
        title: body.title,
        description: body.description,
        icon: body.icon,
        color: body.color,
        xpReward: body.xpReward,
        gemsReward: body.gemsReward,
        conditionType: body.conditionType,
        conditionValue: body.conditionValue,
        isActive: body.isActive,
        order: body.order,
      },
    });

    return NextResponse.json(achievement, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 422 }
      );
    }
    console.error("[ADMIN_ACHIEVEMENTS_POST]", error);
    return NextResponse.json(
      { error: "Failed to create achievement" },
      { status: 500 }
    );
  }
}
