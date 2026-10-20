import { coreApiFetch } from "@/lib/api";
import { getPermissions } from "@/lib/permissions";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const userRole = (request.headers.get("x-user-role") || "").toUpperCase();
  if (!userRole) {
    return NextResponse.json({ permissions: {} });
  }

  try {
    const data = await coreApiFetch<{
      permissions: Record<string, boolean>;
    }>("/api/v1/permissions/me");
    return NextResponse.json({ permissions: data.permissions || {} });
  } catch {
    const allPerms = await getPermissions();
    return NextResponse.json({ permissions: allPerms[userRole] || {} });
  }
}
