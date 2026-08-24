import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { lessonId, completed, progress, currentTime } = body;

    if (!lessonId || typeof lessonId !== "string") {
      return NextResponse.json(
        { error: "lessonId is required" },
        { status: 400 }
      );
    }

    // Verify lesson exists and get course details for enrollment check
    const lesson = await db.courseLesson.findUnique({
      where: { id: lessonId },
      include: {
        chapter: {
          select: {
            courseId: true,
          },
        },
      },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const role = (session.user as any)?.role?.toUpperCase();
    const isAdmin = role === "ADMIN";

    if (!isAdmin) {
      const courseId = lesson.chapter.courseId;
      const hasOrder = await db.order.findFirst({
        where: {
          userId,
          status: "SUCCESS",
          items: {
            some: {
              OR: [
                {
                  product: {
                    courses: { some: { id: courseId } },
                  },
                },
                {
                  product: {
                    bundleItems: {
                      some: {
                        courses: { some: { id: courseId } },
                      },
                    },
                  },
                },
              ],
            },
          },
        },
        select: { id: true },
      });

      if (!hasOrder) {
        return NextResponse.json(
          { error: "Forbidden: You are not enrolled in this course" },
          { status: 403 }
        );
      }
    }

    const updateData: {
      completed?: boolean;
      progress?: number;
      currentTime?: number;
    } = {};

    if (typeof progress === "number") {
      updateData.progress = Math.min(100, Math.max(0, Math.round(progress)));
    }

    if (typeof currentTime === "number") {
      updateData.currentTime = Math.max(0, Math.round(currentTime));
    }

    if (typeof completed === "boolean") {
      updateData.completed = completed;
      if (completed) {
        updateData.progress = 100;
      } else if (updateData.progress === undefined) {
        updateData.progress = 0;
      }
    }

    const progressRecord = await db.lessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId,
          lessonId,
        },
      },
      create: {
        userId,
        lessonId,
        completed: updateData.completed ?? false,
        progress: updateData.progress ?? (updateData.completed ? 100 : 0),
        currentTime: updateData.currentTime ?? 0,
      },
      update: updateData,
    });

    return NextResponse.json({
      success: true,
      progress: progressRecord,
    });
  } catch (error) {
    console.error("Error updating lesson progress:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
