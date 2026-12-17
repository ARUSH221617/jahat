import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getBiomeStudioModels } from "@/lib/ai/biome-models";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/ai/biome-models
 * Scoped model discovery endpoint for Biome Studio (requires `courses.access`).
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role || "USER";
    const allowed =
      userRole.toUpperCase() === "ADMIN" ||
      (await hasPermission(userRole, "courses.access"));
    if (!allowed) {
      return NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      );
    }

    const data = await getBiomeStudioModels();
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load biome models";
    console.error("[biome-models] GET error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
