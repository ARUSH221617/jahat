import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { achievementUpdateSchema } from "@/lib/achievements";

async function requireAchievementsAccess() {
  const session = await auth();
  const role = (session?.user as any)?.role || "";

  if (!role) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const allowed = await hasPermission(role, "achievements.access");
  if (!allowed) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { role };
}

export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;

  try {
    const access = await requireAchievementsAccess();
    if (access.error) return access.error;

    const achievement = await db.achievement.findUnique({
      where: { id },
      include: {
        _count: { select: { userAchievements: true } },
        userAchievements: {
          orderBy: { unlockedAt: "desc" },
          take: 20,
          include: {
            user: {
              select: { id: true, name: true, mobile: true, avatar: true },
            },
          },
        },
      },
    });

    if (!achievement) {
      return NextResponse.json(
        { error: "Achievement not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(achievement);
  } catch (error) {
    console.error("[ADMIN_ACHIEVEMENT_GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch achievement" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;

  try {
    const access = await requireAchievementsAccess();
    if (access.error) return access.error;

    const json = await request.json();
    const body = achievementUpdateSchema.parse(json);

    const current = await db.achievement.findUnique({ where: { id } });
    if (!current) {
      return NextResponse.json(
        { error: "Achievement not found" },
        { status: 404 }
      );
    }

    if (body.code && body.code !== current.code) {
      const duplicate = await db.achievement.findFirst({
        where: { code: body.code, NOT: { id } },
        select: { id: true },
      });

      if (duplicate) {
        return NextResponse.json(
          { error: "کد دستاورد تکراری است. لطفاً کد دیگری انتخاب کنید." },
          { status: 409 }
        );
      }
    }

    const achievement = await db.achievement.update({
      where: { id },
      data: {
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined
          ? { description: body.description }
          : {}),
        ...(body.icon !== undefined ? { icon: body.icon } : {}),
        ...(body.color !== undefined ? { color: body.color } : {}),
        ...(body.xpReward !== undefined ? { xpReward: body.xpReward } : {}),
        ...(body.gemsReward !== undefined
          ? { gemsReward: body.gemsReward }
          : {}),
        ...(body.conditionType !== undefined
          ? { conditionType: body.conditionType }
          : {}),
        ...(body.conditionValue !== undefined
          ? { conditionValue: body.conditionValue }
          : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.order !== undefined ? { order: body.order } : {}),
      },
    });

    return NextResponse.json(achievement);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 422 }
      );
    }
    console.error("[ADMIN_ACHIEVEMENT_PATCH]", error);
    return NextResponse.json(
      { error: "Failed to update achievement" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;

  try {
    const access = await requireAchievementsAccess();
    if (access.error) return access.error;

    const achievement = await db.achievement.findUnique({
      where: { id },
      include: { _count: { select: { userAchievements: true } } },
    });

    if (!achievement) {
      return NextResponse.json(
        { error: "Achievement not found" },
        { status: 404 }
      );
    }

    const force = new URL(request.url).searchParams.get("force") === "true";
    const unlockedCount = achievement._count.userAchievements;

    if (unlockedCount > 0 && !force) {
      return NextResponse.json(
        {
          error: `این دستاورد توسط ${unlockedCount} دانش‌آموز آزاد شده است. برای حذف، دوباره با force=true تایید کنید.`,
          requiresConfirmation: true,
          unlockedCount,
        },
        { status: 409 }
      );
    }

    await db.achievement.delete({ where: { id } });

    return NextResponse.json({
      message: "دستاورد با موفقیت حذف شد",
      deletedUnlocks: unlockedCount,
    });
  } catch (error) {
    console.error("[ADMIN_ACHIEVEMENT_DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete achievement" },
      { status: 500 }
    );
  }
}
