import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { db } from "@/lib/db";
import { getCategorizedTablesDirect } from "@/lib/backups-schema";
import { CategorizedTablesResponse } from "@/types/backups";

export async function GET() {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canAccess =
      (await hasPermission(role, "backups.view")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canAccess) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const data = await coreApiFetch<CategorizedTablesResponse>("/api/v1/admin/backups/tables");
      if (data && Array.isArray(data.categories) && data.categories.length > 0) {
        return NextResponse.json(data);
      }
    } catch (coreApiError: any) {
      console.warn("Core API tables fetch failed, falling back to direct database stats:", coreApiError.message);
    }

    // Direct PostgreSQL / Schema introspection fallback
    const directTables = await getCategorizedTablesDirect(db);
    return NextResponse.json(directTables);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to fetch tables", message: error.message },
      { status: 500 }
    );
  }
}
