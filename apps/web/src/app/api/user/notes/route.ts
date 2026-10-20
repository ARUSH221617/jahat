import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/user/notes?lessonId=:lessonId
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId");
    const courseId = searchParams.get("courseId");

    const whereClause: any = { userId };
    if (lessonId) whereClause.lessonId = lessonId;
    if (courseId) whereClause.courseId = courseId;

    const notes = await db.lessonNote.findMany({
      where: whereClause,
      orderBy: { timestampSec: "asc" },
      select: {
        id: true,
        courseId: true,
        lessonId: true,
        timestampSec: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ notes });
  } catch (error: any) {
    console.error("Error fetching lesson notes:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}

// POST /api/user/notes - Create or update timestamped note
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const body = await request.json();
    const { id, courseId, lessonId, timestampSec, content } = body;

    if (!courseId || typeof courseId !== "string") {
      return NextResponse.json({ error: "courseId is required" }, { status: 400 });
    }
    if (!lessonId || typeof lessonId !== "string") {
      return NextResponse.json({ error: "lessonId is required" }, { status: 400 });
    }

    // Constraint: content "Non-empty string, maximum 10,000 characters"
    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json({ error: "متن یادداشت نمی‌تواند خالی باشد" }, { status: 400 });
    }
    if (content.length > 10000) {
      return NextResponse.json({ error: "حداکثر طول یادداشت ۱۰,۰۰۰ کاراکتر است" }, { status: 400 });
    }

    // Constraint: timestampSec "Non-negative float within the bounds of lesson.duration * 60"
    const parsedTimestamp = parseFloat(timestampSec);
    if (isNaN(parsedTimestamp) || parsedTimestamp < 0) {
      return NextResponse.json({ error: "زمان یادداشت نامعتبر است" }, { status: 400 });
    }

    const lesson = await db.courseLesson.findUnique({
      where: { id: lessonId },
      select: { duration: true },
    });

    if (lesson && lesson.duration) {
      const maxSeconds = lesson.duration * 60 + 10; // 10s grace
      if (parsedTimestamp > maxSeconds) {
        return NextResponse.json(
          { error: `زمان یادداشت فراتر از مدت زمان درس است (حداکثر ${Math.round(maxSeconds)} ثانیه)` },
          { status: 400 }
        );
      }
    }

    let note;
    if (id) {
      // Update existing note with ownership check
      const existing = await db.lessonNote.findUnique({ where: { id } });
      if (!existing || existing.userId !== userId) {
        return NextResponse.json({ error: "یادداشت یافت نشد یا دسترسی غیرمجاز است" }, { status: 403 });
      }

      note = await db.lessonNote.update({
        where: { id },
        data: {
          timestampSec: parsedTimestamp,
          content: content.trim(),
        },
      });
    } else {
      // Create new note
      note = await db.lessonNote.create({
        data: {
          userId,
          courseId,
          lessonId,
          timestampSec: parsedTimestamp,
          content: content.trim(),
        },
      });
    }

    return NextResponse.json({ id: note.id, success: true, note }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating lesson note:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/user/notes?id=:id
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const existing = await db.lessonNote.findUnique({ where: { id } });
    if (!existing || existing.userId !== userId) {
      return NextResponse.json({ error: "یادداشت یافت نشد یا دسترسی غیرمجاز است" }, { status: 403 });
    }

    await db.lessonNote.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting lesson note:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}
