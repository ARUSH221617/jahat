import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { roadmapPublishSchema } from "@/lib/validations/roadmap";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/admin/courses/[id]/roadmap/publish
 * Toggle isPublished on the course roadmap.
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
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
    const validated = roadmapPublishSchema.parse(body);

    let roadmap = await db.roadmap.findUnique({
      where: { courseId },
      include: {
        _count: { select: { nodes: true } },
      },
    });

    if (!roadmap) {
      // Create draft if not existing
      const course = await db.course.findUnique({
        where: { id: courseId },
        include: { product: true },
      });

      if (!course) {
        return NextResponse.json({ error: "Course not found" }, { status: 404 });
      }

      roadmap = await db.roadmap.create({
        data: {
          courseId,
          title: `نقشه راه ${course.product.title}`,
          isPublished: validated.isPublished,
        },
        include: {
          _count: { select: { nodes: true } },
        },
      });
    } else {
      if (validated.isPublished && roadmap._count.nodes === 0) {
        return NextResponse.json(
          { error: "امکان انتشار نقشه راه خالی وجود ندارد. ابتدا حداقل یک مرحله ایجاد کنید." },
          { status: 400 }
        );
      }

      roadmap = await db.roadmap.update({
        where: { id: roadmap.id },
        data: {
          isPublished: validated.isPublished,
        },
        include: {
          _count: { select: { nodes: true } },
        },
      });
    }

    return NextResponse.json({
      success: true,
      isPublished: roadmap.isPublished,
      message: roadmap.isPublished
        ? "نقشه راه با موفقیت منتشر و برای دانش‌آموزان فعال شد."
        : "نقشه راه به حالت پیش‌نویس (Draft) تغییر یافت.",
    });
  } catch (error: any) {
    console.error("Error publishing roadmap:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update roadmap publish status" },
      { status: 500 }
    );
  }
}
