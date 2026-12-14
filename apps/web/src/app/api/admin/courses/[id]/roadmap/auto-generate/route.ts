import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { roadmapAutoGenerateSchema } from "@/lib/validations/roadmap";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/admin/courses/[id]/roadmap/auto-generate
 * Proxies roadmap auto-generation to core-api.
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
      return NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      );
    }

    const { id: courseId } = await params;
    const body = await request.json().catch(() => ({}));
    const validated = roadmapAutoGenerateSchema.parse(body);

    const data = await coreApiFetch(
      `/api/v1/courses/${courseId}/roadmap/auto-generate`,
      {
        method: "POST",
        body: JSON.stringify(validated),
      }
    );

    return NextResponse.json(data);
  } catch (err: any) {
    if (err?.status) {
      return NextResponse.json(err.data || { error: err.message }, {
        status: err.status,
      });
    }
    if (err?.name === "ZodError") {
      return NextResponse.json(
        { error: "Invalid auto-generate payload", details: err.errors },
        { status: 400 }
      );
    }
    console.error("Error auto-generating roadmap:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to auto-generate roadmap" },
      { status: 500 }
    );
  }
}
