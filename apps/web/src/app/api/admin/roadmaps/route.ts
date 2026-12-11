import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/roadmaps
 * Proxies admin roadmap index list to core-api.
 */
export async function GET() {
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

    const data = await coreApiFetch("/api/v1/roadmaps");
    return NextResponse.json(data);
  } catch (err: any) {
    if (err?.status) {
      return NextResponse.json(err.data || { error: err.message }, {
        status: err.status,
      });
    }
    console.error("Error listing roadmaps:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to fetch roadmaps" },
      { status: 500 }
    );
  }
}
