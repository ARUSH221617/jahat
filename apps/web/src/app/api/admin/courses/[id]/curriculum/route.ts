import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/admin/courses/[id]/curriculum
 * Fetch full chapters and lessons hierarchy with media assets for a course
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: courseId } = await params;

    const course = await db.course.findUnique({
      where: { id: courseId },
      include: {
        product: true,
        chapters: {
          orderBy: { order: "asc" },
          include: {
            lessons: {
              orderBy: { order: "asc" },
              include: {
                mediaAsset: {
                  select: {
                    id: true,
                    title: true,
                    status: true,
                    encodingProgress: true,
                    hlsMasterUrl: true,
                    thumbnailUrl: true,
                    durationSec: true,
                    resolutions: true,
                    errorMessage: true,
                  },
                },
                _count: {
                  select: {
                    inVideoQuizzes: true,
                    interactiveCheckpoints: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    return NextResponse.json({
      course: {
        id: course.id,
        title: course.product.title,
        description: course.product.description,
        thumbnail: course.product.thumbnail,
        duration: course.duration,
        chapters: course.chapters,
      },
    });
  } catch (error: any) {
    console.error("Error fetching curriculum:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch curriculum" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/courses/[id]/curriculum
 * Actions:
 * 1. "create-chapter": Create a new chapter
 * 2. "update-chapter": Update chapter title / description / biome
 * 3. "delete-chapter": Delete chapter
 * 4. "create-lesson": Create a new lesson under a chapter
 * 5. "update-lesson": Update lesson title, video, duration, attachments, free preview
 * 6. "delete-lesson": Delete a lesson
 * 7. "reorder-chapters": Reorder list of chapter IDs
 * 8. "reorder-lessons": Reorder list of lesson IDs within a chapter
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: courseId } = await params;
    const body = await request.json();
    const { action } = body;

    // 1. Create Chapter
    if (action === "create-chapter") {
      const { title, description, biome } = body;
      if (!title?.trim()) {
        return NextResponse.json({ error: "Chapter title is required" }, { status: 400 });
      }

      const chapterCount = await db.courseChapter.count({ where: { courseId } });
      const chapter = await db.courseChapter.create({
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          biome: biome || "valley",
          order: chapterCount,
          courseId,
        },
      });

      return NextResponse.json({ success: true, chapter });
    }

    // 2. Update Chapter
    if (action === "update-chapter") {
      const { chapterId, title, description, biome } = body;
      if (!chapterId) {
        return NextResponse.json({ error: "chapterId is required" }, { status: 400 });
      }

      const chapter = await db.courseChapter.update({
        where: { id: chapterId },
        data: {
          title: title?.trim(),
          description: description?.trim() || null,
          ...(biome ? { biome } : {}),
        },
      });

      return NextResponse.json({ success: true, chapter });
    }

    // 3. Delete Chapter
    if (action === "delete-chapter") {
      const { chapterId } = body;
      if (!chapterId) {
        return NextResponse.json({ error: "chapterId is required" }, { status: 400 });
      }

      await db.courseChapter.delete({
        where: { id: chapterId },
      });

      return NextResponse.json({ success: true, message: "Chapter deleted" });
    }

    // 4. Create Lesson
    if (action === "create-lesson") {
      const { chapterId, title, description, isFreePreview, duration, attachmentUrl, mediaAssetId, videoUrl } = body;
      if (!chapterId || !title?.trim()) {
        return NextResponse.json({ error: "chapterId and title are required" }, { status: 400 });
      }

      let resolvedDuration =
        duration !== undefined && duration !== null && duration !== ""
          ? Number(duration)
          : NaN;

      if (Number.isNaN(resolvedDuration)) {
        let videoDurationSec = 0;
        if (mediaAssetId) {
          const asset = await db.mediaAsset.findUnique({
            where: { id: mediaAssetId },
            select: { durationSec: true },
          });
          videoDurationSec = asset?.durationSec || 0;
        }
        resolvedDuration = videoDurationSec > 0 ? Math.ceil(videoDurationSec / 60) : 0;
      }

      const lessonCount = await db.courseLesson.count({ where: { chapterId } });
      const lesson = await db.courseLesson.create({
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          isFreePreview: !!isFreePreview,
          duration: resolvedDuration,
          attachmentUrl: attachmentUrl || null,
          videoUrl: videoUrl || null,
          order: lessonCount,
          chapterId,
        },
        include: {
          _count: {
            select: {
              inVideoQuizzes: true,
              interactiveCheckpoints: true,
            },
          },
        },
      });

      // Link media asset if provided
      if (mediaAssetId) {
        await db.mediaAsset.update({
          where: { id: mediaAssetId },
          data: { lessonId: lesson.id },
        });
      }

      return NextResponse.json({ success: true, lesson });
    }

    // 5. Update Lesson
    if (action === "update-lesson") {
      const { lessonId, title, description, isFreePreview, duration, attachmentUrl, mediaAssetId, videoUrl } = body;
      if (!lessonId) {
        return NextResponse.json({ error: "lessonId is required" }, { status: 400 });
      }

      let resolvedDuration: number | undefined =
        duration !== undefined && duration !== null && duration !== ""
          ? Number(duration)
          : undefined;

      if (resolvedDuration === undefined || Number.isNaN(resolvedDuration)) {
        const existingLesson = await db.courseLesson.findUnique({
          where: { id: lessonId },
          select: {
            mediaAsset: { select: { durationSec: true } },
            _count: {
              select: {
                inVideoQuizzes: true,
                interactiveCheckpoints: true,
              },
            },
          },
        });

        let videoDurationSec = existingLesson?.mediaAsset?.durationSec || 0;
        if (mediaAssetId) {
          const asset = await db.mediaAsset.findUnique({
            where: { id: mediaAssetId },
            select: { durationSec: true },
          });
          if (asset) {
            videoDurationSec = asset.durationSec || 0;
          }
        }

        const interactiveCount =
          (existingLesson?._count?.inVideoQuizzes || 0) +
          (existingLesson?._count?.interactiveCheckpoints || 0);
        const totalSec = videoDurationSec + interactiveCount * 60;
        resolvedDuration = totalSec > 0 ? Math.ceil(totalSec / 60) : 0;
      }

      const lesson = await db.courseLesson.update({
        where: { id: lessonId },
        data: {
          title: title?.trim(),
          description: description?.trim() || null,
          isFreePreview: typeof isFreePreview === "boolean" ? isFreePreview : undefined,
          duration: resolvedDuration,
          attachmentUrl: attachmentUrl !== undefined ? attachmentUrl : undefined,
          videoUrl: videoUrl !== undefined ? videoUrl : undefined,
        },
        include: {
          _count: {
            select: {
              inVideoQuizzes: true,
              interactiveCheckpoints: true,
            },
          },
        },
      });

      if (mediaAssetId) {
        await db.mediaAsset.update({
          where: { id: mediaAssetId },
          data: { lessonId: lesson.id },
        });
      }

      return NextResponse.json({ success: true, lesson });
    }

    // 6. Delete Lesson
    if (action === "delete-lesson") {
      const { lessonId } = body;
      if (!lessonId) {
        return NextResponse.json({ error: "lessonId is required" }, { status: 400 });
      }

      await db.courseLesson.delete({
        where: { id: lessonId },
      });

      return NextResponse.json({ success: true, message: "Lesson deleted" });
    }

    // 7. Reorder Chapters
    if (action === "reorder-chapters") {
      const { chapterIds } = body;
      if (!Array.isArray(chapterIds)) {
        return NextResponse.json({ error: "chapterIds array is required" }, { status: 400 });
      }

      await db.$transaction(
        chapterIds.map((id: string, index: number) =>
          db.courseChapter.update({
            where: { id },
            data: { order: index },
          })
        )
      );

      return NextResponse.json({ success: true, message: "Chapters reordered" });
    }

    // 8. Reorder Lessons
    if (action === "reorder-lessons") {
      const { lessonIds, chapterId } = body;
      if (!Array.isArray(lessonIds)) {
        return NextResponse.json({ error: "lessonIds array is required" }, { status: 400 });
      }

      await db.$transaction(
        lessonIds.map((id: string, index: number) =>
          db.courseLesson.update({
            where: { id },
            data: {
              order: index,
              chapterId: chapterId || undefined,
            },
          })
        )
      );

      return NextResponse.json({ success: true, message: "Lessons reordered" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Error processing curriculum action:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process curriculum action" },
      { status: 500 }
    );
  }
}
