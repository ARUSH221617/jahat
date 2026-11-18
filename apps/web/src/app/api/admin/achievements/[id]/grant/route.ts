import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

const grantSchema = z.object({
  userId: z.string().min(1, "شناسه کاربر الزامی است"),
});

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;

  try {
    const session = await auth();
    const role = (session?.user as any)?.role || "";

    if (!role) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const allowed = await hasPermission(role, "achievements.access");
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { userId } = grantSchema.parse(await request.json());

    const [achievement, user] = await Promise.all([
      db.achievement.findUnique({ where: { id } }),
      db.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, mobile: true },
      }),
    ]);

    if (!achievement) {
      return NextResponse.json(
        { error: "Achievement not found" },
        { status: 404 }
      );
    }

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const existing = await db.userAchievement.findUnique({
      where: {
        userId_achievementId: { userId, achievementId: achievement.id },
      },
    });

    if (existing) {
      return NextResponse.json({
        success: true,
        alreadyUnlocked: true,
        achievement,
        user,
      });
    }

    await db.$transaction(async (tx) => {
      await tx.userAchievement.create({
        data: { userId, achievementId: achievement.id },
      });

      if (achievement.xpReward > 0 || achievement.gemsReward > 0) {
        await tx.petState.upsert({
          where: { userId },
          create: {
            userId,
            currentXp: achievement.xpReward,
            gems: achievement.gemsReward,
            level: Math.floor(achievement.xpReward / 200) + 1,
            lastActiveDate: new Date(),
          },
          update: {
            currentXp: { increment: achievement.xpReward },
            gems: { increment: achievement.gemsReward },
            lastActiveDate: new Date(),
          },
        });
      }
    });

    return NextResponse.json({
      success: true,
      alreadyUnlocked: false,
      achievement,
      user,
      totalXpAwarded: achievement.xpReward,
      totalGemsAwarded: achievement.gemsReward,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 422 }
      );
    }
    console.error("[ADMIN_ACHIEVEMENT_GRANT]", error);
    return NextResponse.json(
      { error: "Failed to grant achievement" },
      { status: 500 }
    );
  }
}
