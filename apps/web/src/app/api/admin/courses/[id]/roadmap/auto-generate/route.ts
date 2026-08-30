import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { roadmapAutoGenerateSchema } from "@/lib/validations/roadmap";
import { hasPermission } from "@/lib/permissions";
import { RoadmapNodeType } from "@prisma/client";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/admin/courses/[id]/roadmap/auto-generate
 * Automatically builds a Duolingo-style tree / graph from course chapters, lessons, and exams.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role || "USER";
    const allowed = await hasPermission(userRole, "courses.access");
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden: insufficient permissions" }, { status: 403 });
    }

    const { id: courseId } = await params;
    const body = await request.json().catch(() => ({}));
    const validated = roadmapAutoGenerateSchema.parse(body);

    const course = await db.course.findUnique({
      where: { id: courseId },
      include: {
        product: true,
        chapters: {
          orderBy: { order: "asc" },
          include: {
            lessons: {
              orderBy: { order: "asc" },
            },
          },
        },
        exams: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    // Prepare generated nodes structure
    const generatedNodes: Array<{
      title: string;
      description?: string | null;
      type: RoadmapNodeType;
      order: number;
      positionX: number;
      positionY: number;
      xpReward: number;
      gemsReward: number;
      isRequired: boolean;
      unlockType: any;
      chapterId?: string | null;
      lessonId?: string | null;
      examId?: string | null;
      tempRequiredIndex?: number | null; // Pointer to previous node in array
    }> = [];

    let currentOrder = 0;
    const CANVAS_CENTER_X = 500;
    const Y_START = 120;
    const Y_SPACING = 160;
    const X_VARIATION = 140; // Zigzag pattern

    const examsList = [...course.exams];
    const miniExams = examsList.filter((e) => e.type === "MINI_EXAM");
    const bossBattles = examsList.filter((e) => e.type === "BOSS_BATTLE");
    const finalExams = examsList.filter((e) => e.type === "FINAL_EXAM");
    const chapterExams = examsList.filter((e) => e.type === "CHAPTER_EXAM");

    let previousNodeIndex: number | null = null;

    // Loop through chapters and lessons
    course.chapters.forEach((chapter, chapterIdx) => {
      // Lessons in chapter
      chapter.lessons.forEach((lesson, lessonIdx) => {
        const isZigzagLeft = currentOrder % 2 === 1;
        const posX = CANVAS_CENTER_X + (isZigzagLeft ? -X_VARIATION : X_VARIATION);
        const posY = Y_START + currentOrder * Y_SPACING;

        generatedNodes.push({
          title: lesson.title,
          description: lesson.description || `درس شماره ${lessonIdx + 1} از فصل ${chapter.title}`,
          type: "VIDEO_LESSON",
          order: currentOrder,
          positionX: posX,
          positionY: posY,
          xpReward: validated.defaultXpPerLesson,
          gemsReward: validated.defaultGems,
          isRequired: true,
          unlockType: "PREVIOUS_COMPLETED",
          chapterId: chapter.id,
          lessonId: lesson.id,
          tempRequiredIndex: previousNodeIndex,
        });

        previousNodeIndex = currentOrder;
        currentOrder++;
      });

      // At the end of chapter, if mini/chapter exam or boss battle available
      if (validated.includeExams) {
        // Check for matching chapter exam or mini exam
        const matchingExam = chapterExams[chapterIdx] || miniExams[chapterIdx] || bossBattles[chapterIdx];
        if (matchingExam) {
          let nodeType: RoadmapNodeType = "MINI_EXAM";
          if (matchingExam.type === "BOSS_BATTLE") nodeType = "BOSS_BATTLE";
          else if (matchingExam.type === "FINAL_EXAM") nodeType = "FINAL_EXAM";
          else nodeType = "MINI_EXAM";

          const posX = CANVAS_CENTER_X; // Boss/Exams in center
          const posY = Y_START + currentOrder * Y_SPACING;

          generatedNodes.push({
            title: matchingExam.title || `آزمون فصل: ${chapter.title}`,
            description: matchingExam.description || `چالش و سنجش سرفصل ${chapter.title}`,
            type: nodeType,
            order: currentOrder,
            positionX: posX,
            positionY: posY,
            xpReward: matchingExam.xpReward || validated.defaultXpPerExam,
            gemsReward: validated.defaultGems * 2,
            isRequired: true,
            unlockType: "PREVIOUS_COMPLETED",
            chapterId: chapter.id,
            examId: matchingExam.id,
            tempRequiredIndex: previousNodeIndex,
          });

          previousNodeIndex = currentOrder;
          currentOrder++;
        }
      }
    });

    // Add Final Exam at the end if exists
    if (validated.includeExams && finalExams.length > 0) {
      const finalExam = finalExams[0];
      const posX = CANVAS_CENTER_X;
      const posY = Y_START + currentOrder * Y_SPACING;

      generatedNodes.push({
        title: finalExam.title || "آزمون جامع نهایی دوره",
        description: finalExam.description || "پایان دوره و دریافت گواهینامه نهایی",
        type: "FINAL_EXAM",
        order: currentOrder,
        positionX: posX,
        positionY: posY,
        xpReward: finalExam.xpReward || validated.defaultXpPerExam * 2,
        gemsReward: validated.defaultGems * 5,
        isRequired: true,
        unlockType: "PREVIOUS_COMPLETED",
        examId: finalExam.id,
        tempRequiredIndex: previousNodeIndex,
      });
      currentOrder++;
    }

    // Save generated nodes to DB atomically
    const roadmap = await db.$transaction(async (tx) => {
      let r = await tx.roadmap.findUnique({
        where: { courseId },
      });

      if (!r) {
        r = await tx.roadmap.create({
          data: {
            courseId,
            title: `نقشه راه ${course.product.title}`,
            canvasConfig: { zoom: 0.9, panX: 0, panY: 0 },
          },
        });
      } else {
        // Delete all old nodes if regenerating
        await tx.roadmapNode.deleteMany({
          where: { roadmapId: r.id },
        });
      }

      // Create nodes and track IDs
      const createdNodeIds: string[] = [];

      for (let i = 0; i < generatedNodes.length; i++) {
        const gn = generatedNodes[i];
        const created = await tx.roadmapNode.create({
          data: {
            roadmapId: r.id,
            title: gn.title,
            description: gn.description,
            type: gn.type,
            order: gn.order,
            positionX: gn.positionX,
            positionY: gn.positionY,
            xpReward: gn.xpReward,
            gemsReward: gn.gemsReward,
            isRequired: gn.isRequired,
            unlockType: gn.unlockType,
            chapterId: gn.chapterId || null,
            lessonId: gn.lessonId || null,
            examId: gn.examId || null,
          },
        });
        createdNodeIds.push(created.id);
      }

      // Link prerequisites (tempRequiredIndex)
      for (let i = 0; i < generatedNodes.length; i++) {
        const reqIdx = generatedNodes[i].tempRequiredIndex;
        if (reqIdx !== undefined && reqIdx !== null && createdNodeIds[reqIdx]) {
          await tx.roadmapNode.update({
            where: { id: createdNodeIds[i] },
            data: {
              requiredNodeId: createdNodeIds[reqIdx],
            },
          });
        }
      }

      return await tx.roadmap.findUnique({
        where: { id: r.id },
        include: {
          nodes: {
            orderBy: { order: "asc" },
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: `نقشه راه با موفقیت شامل ${generatedNodes.length} گره ایجاد شد.`,
      roadmap,
    });
  } catch (error: any) {
    console.error("Error auto-generating roadmap:", error);
    return NextResponse.json(
      { error: error.message || "Failed to auto-generate roadmap" },
      { status: 500 }
    );
  }
}
