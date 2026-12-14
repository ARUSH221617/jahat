import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { roadmapPublishSchema } from "@/lib/validations/roadmap";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/admin/courses/[id]/roadmap/publish
 * Proxies publish/unpublish toggle to core-api.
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
      return NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      );
    }

    const { id: courseId } = await params;
    const body = await request.json();
    const validated = roadmapPublishSchema.parse(body);

    const data = await coreApiFetch<{ success: boolean; isPublished: boolean }>(
      `/api/v1/courses/${courseId}/roadmap/publish`,
      {
        method: "POST",
        body: JSON.stringify({ isPublished: validated.isPublished }),
      }
    );

    return NextResponse.json({
      success: true,
      isPublished: data.isPublished,
      message: data.isPublished
        ? "نقشه راه با موفقیت منتشر و برای دانش‌آموزان فعال شد."
        : "نقشه راه به حالت پیش‌نویس (Draft) تغییر یافت.",
    });
  } catch (err: any) {
    if (err?.status === 400 && err?.data?.error === "EMPTY_ROADMAP") {
      return NextResponse.json(
        {
          error:
            "امکان انتشار نقشه راه خالی وجود ندارد. ابتدا حداقل یک مرحله ایجاد کنید.",
        },
        { status: 400 }
      );
    }
    if (err?.status) {
      return NextResponse.json(err.data || { error: err.message }, {
        status: err.status,
      });
    }
    if (err?.name === "ZodError") {
      return NextResponse.json(
        { error: "Invalid publish payload", details: err.errors },
        { status: 400 }
      );
    }
    console.error("Error publishing roadmap:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to publish roadmap" },
      { status: 500 }
    );
  }
}
