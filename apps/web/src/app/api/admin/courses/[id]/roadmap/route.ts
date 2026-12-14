import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/admin/courses/[id]/roadmap
 * Proxies roadmap preview/fetch to core-api.
 */
export async function GET(_request: NextRequest, { params }: RouteParams) {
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
    const data = await coreApiFetch(`/api/v1/courses/${courseId}/roadmap`);
    return NextResponse.json(data);
  } catch (err: any) {
    if (err?.status) {
      return NextResponse.json(err.data || { error: err.message }, {
        status: err.status,
      });
    }
    console.error("Error fetching roadmap:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to fetch roadmap" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/courses/[id]/roadmap
 * Proxies batch roadmap upsert to core-api.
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
    const body = await request.json();

    const data = await coreApiFetch(`/api/v1/courses/${courseId}/roadmap`, {
      method: "POST",
      body: JSON.stringify(body),
    });

    return NextResponse.json(data);
  } catch (err: any) {
    if (err?.status) {
      return NextResponse.json(err.data || { error: err.message }, {
        status: err.status,
      });
    }
    console.error("Error saving roadmap:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to save roadmap" },
      { status: 500 }
    );
  }
}
