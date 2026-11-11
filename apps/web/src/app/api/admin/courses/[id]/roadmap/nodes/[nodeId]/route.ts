import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { roadmapNodeUpdateSchema } from "@/lib/validations/roadmap";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string; nodeId: string }>;
}

/**
 * PUT /api/admin/courses/[id]/roadmap/nodes/[nodeId]
 * Update a specific node's metadata, coordinates or connections.
 */
export async function PUT(request: NextRequest, { params }: RouteParams) {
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

    const { id: courseId, nodeId } = await params;
    const body = await request.json();
    const validated = roadmapNodeUpdateSchema.parse(body);

    // Verify roadmap ownership
    const node = await db.roadmapNode.findUnique({
      where: { id: nodeId },
      include: { roadmap: true },
    });

    if (!node || node.roadmap.courseId !== courseId) {
      return NextResponse.json({ error: "Node not found" }, { status: 404 });
    }

    // Cyclic dependency check if changing requiredNodeId
    if (validated.requiredNodeId !== undefined && validated.requiredNodeId !== null) {
      if (validated.requiredNodeId === nodeId) {
        return NextResponse.json(
          { error: "گره نمی‌تواند پیش‌نیاز خودش باشد (Cyclic loop)" },
          { status: 400 }
        );
      }

      // Check if candidate prerequisite eventually depends on this node
      let currentCheckId: string | null = validated.requiredNodeId;
      const visited = new Set<string>([nodeId]);

      while (currentCheckId) {
        if (visited.has(currentCheckId)) {
          return NextResponse.json(
            { error: "وابستگی دوری شناسایی شد: پیش‌نیاز انتخابی به این گره وابسته است." },
            { status: 400 }
          );
        }
        visited.add(currentCheckId);
        const parentNode: { requiredNodeId: string | null } | null = await db.roadmapNode.findUnique({
          where: { id: currentCheckId },
          select: { requiredNodeId: true },
        });
        currentCheckId = parentNode?.requiredNodeId || null;
      }
    }

    const updated = await db.roadmapNode.update({
      where: { id: nodeId },
      data: {
        title: validated.title !== undefined ? validated.title : undefined,
        description: validated.description !== undefined ? validated.description : undefined,
        type: validated.type !== undefined ? (validated.type as any) : undefined,
        order: validated.order !== undefined ? validated.order : undefined,
        positionX: validated.positionX !== undefined ? validated.positionX : undefined,
        positionY: validated.positionY !== undefined ? validated.positionY : undefined,
        xpReward: validated.xpReward !== undefined ? validated.xpReward : undefined,
        gemsReward: validated.gemsReward !== undefined ? validated.gemsReward : undefined,
        isRequired: validated.isRequired !== undefined ? validated.isRequired : undefined,
        unlockType: validated.unlockType !== undefined ? (validated.unlockType as any) : undefined,
        unlockScore: validated.unlockScore !== undefined ? validated.unlockScore : undefined,
        requiredNodeId: validated.requiredNodeId !== undefined ? validated.requiredNodeId : undefined,
        chapterId: validated.chapterId !== undefined ? validated.chapterId : undefined,
        lessonId: validated.lessonId !== undefined ? validated.lessonId : undefined,
        examId: validated.examId !== undefined ? validated.examId : undefined,
        config: validated.config !== undefined ? (validated.config as any) : undefined,
      },
    });

    return NextResponse.json({ success: true, node: updated });
  } catch (error: any) {
    console.error("Error updating node:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update node" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/courses/[id]/roadmap/nodes/[nodeId]
 * Delete a specific node and update dependent nodes gracefully.
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const { id: courseId, nodeId } = await params;

    const node = await db.roadmapNode.findUnique({
      where: { id: nodeId },
      include: { roadmap: true },
    });

    if (!node || node.roadmap.courseId !== courseId) {
      return NextResponse.json({ error: "Node not found" }, { status: 404 });
    }

    // Direct dependent nodes will have requiredNodeId set to null (or we can bridge them to node's requiredNodeId)
    const parentId = node.requiredNodeId;

    await db.$transaction(async (tx) => {
      // Connect children directly to the deleted node's parent to avoid orphan branches
      await tx.roadmapNode.updateMany({
        where: { requiredNodeId: nodeId },
        data: { requiredNodeId: parentId },
      });

      await tx.roadmapNode.delete({
        where: { id: nodeId },
      });
    });

    return NextResponse.json({ success: true, message: "Node deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting node:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete node" },
      { status: 500 }
    );
  }
}
