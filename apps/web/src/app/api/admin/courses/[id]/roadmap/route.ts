import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { roadmapSaveSchema } from "@/lib/validations/roadmap";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/admin/courses/[id]/roadmap
 * Returns the course info, chapters, lessons, exams, and the existing Roadmap with nodes.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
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
          include: {
            _count: {
              select: { questions: true },
            },
          },
        },
        roadmap: {
          include: {
            nodes: {
              orderBy: { order: "asc" },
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
        chapters: course.chapters,
        exams: course.exams,
      },
      roadmap: course.roadmap || null,
    });
  } catch (error: any) {
    console.error("Error fetching roadmap:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch roadmap" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/courses/[id]/roadmap
 * Batch Upsert of Roadmap & its Nodes.
 * Replaces or updates the whole graph atomically in a transaction.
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
    const body = await request.json();
    const validatedData = roadmapSaveSchema.parse(body);

    const course = await db.course.findUnique({
      where: { id: courseId },
      include: { product: true },
    });

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    // Run within a Prisma transaction
    const savedRoadmap = await db.$transaction(async (tx) => {
      // 1. Find or create the roadmap for this course
      let roadmap = await tx.roadmap.findUnique({
        where: { courseId },
      });

      if (!roadmap) {
        roadmap = await tx.roadmap.create({
          data: {
            courseId,
            title: validatedData.title || `نقشه راه ${course.product.title}`,
            description: validatedData.description || null,
            canvasConfig: (validatedData.canvasConfig as any) || {},
          },
        });
      } else {
        roadmap = await tx.roadmap.update({
          where: { id: roadmap.id },
          data: {
            title: validatedData.title || roadmap.title,
            description: validatedData.description !== undefined ? validatedData.description : roadmap.description,
            canvasConfig: (validatedData.canvasConfig as any) || roadmap.canvasConfig,
          },
        });
      }

      const roadmapId = roadmap.id;

      // Existing nodes in DB
      const existingNodes = await tx.roadmapNode.findMany({
        where: { roadmapId },
      });
      const existingNodeIds = new Set(existingNodes.map((n) => n.id));

      // Map incoming node IDs to handle client-side temporary IDs or real IDs
      // Temp IDs like "temp-123" -> we will generate cuid or create them
      const idMapping = new Map<string, string>();

      // 1st Pass: Create or update nodes WITHOUT requiredNodeId
      // to avoid foreign key / self-reference issues
      const incomingNodes = validatedData.nodes;
      const submittedIds = new Set<string>();

      for (let i = 0; i < incomingNodes.length; i++) {
        const item = incomingNodes[i];
        const isExisting = item.id && existingNodeIds.has(item.id);

        if (isExisting && item.id) {
          submittedIds.add(item.id);
          idMapping.set(item.id, item.id);
          await tx.roadmapNode.update({
            where: { id: item.id },
            data: {
              title: item.title,
              description: item.description,
              type: item.type as any,
              order: item.order ?? i,
              positionX: item.positionX,
              positionY: item.positionY,
              xpReward: item.xpReward,
              gemsReward: item.gemsReward,
              isRequired: item.isRequired,
              unlockType: item.unlockType as any,
              unlockScore: item.unlockScore,
              chapterId: item.chapterId || null,
              lessonId: item.lessonId || null,
              examId: item.examId || null,
              config: (item.config as any) || null,
              requiredNodeId: null, // Clear first, set in pass 2
            },
          });
        } else {
          // Create new node
          const created = await tx.roadmapNode.create({
            data: {
              roadmapId,
              title: item.title,
              description: item.description,
              type: item.type as any,
              order: item.order ?? i,
              positionX: item.positionX,
              positionY: item.positionY,
              xpReward: item.xpReward,
              gemsReward: item.gemsReward,
              isRequired: item.isRequired,
              unlockType: item.unlockType as any,
              unlockScore: item.unlockScore,
              chapterId: item.chapterId || null,
              lessonId: item.lessonId || null,
              examId: item.examId || null,
              config: (item.config as any) || null,
            },
          });

          if (item.id) {
            idMapping.set(item.id, created.id);
          }
          submittedIds.add(created.id);
        }
      }

      // Delete removed nodes that weren't in incomingNodes
      const nodesToDelete = existingNodes.filter((n) => !submittedIds.has(n.id));
      if (nodesToDelete.length > 0) {
        await tx.roadmapNode.deleteMany({
          where: {
            id: { in: nodesToDelete.map((n) => n.id) },
          },
        });
      }

      // 2nd Pass: Update requiredNodeId relationships
      for (const item of incomingNodes) {
        const resolvedNodeId = item.id ? (idMapping.get(item.id) || item.id) : null;
        if (!resolvedNodeId) continue;

        let resolvedRequiredId: string | null = null;
        if (item.requiredNodeId) {
          resolvedRequiredId = idMapping.get(item.requiredNodeId) || item.requiredNodeId;
          // Ensure it's not pointing to self
          if (resolvedRequiredId === resolvedNodeId) {
            resolvedRequiredId = null;
          }
        }

        await tx.roadmapNode.update({
          where: { id: resolvedNodeId },
          data: {
            requiredNodeId: resolvedRequiredId,
          },
        });
      }

      // Return full updated roadmap
      return await tx.roadmap.findUnique({
        where: { id: roadmapId },
        include: {
          nodes: {
            orderBy: { order: "asc" },
          },
        },
      });
    });

    return NextResponse.json({ success: true, roadmap: savedRoadmap });
  } catch (error: any) {
    console.error("Error saving roadmap:", error);
    return NextResponse.json(
      { error: error.message || "Failed to save roadmap" },
      { status: 500 }
    );
  }
}
