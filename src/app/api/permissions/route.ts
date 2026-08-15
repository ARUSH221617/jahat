import { getPermissions } from "@/lib/permissions";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const userRole = (request.headers.get("x-user-role") || "").toUpperCase();
  if (!userRole) {
    return NextResponse.json({ permissions: {} });
  }
  const allPerms = await getPermissions();
  const rolePerms = allPerms[userRole] || {};
  return NextResponse.json({ permissions: rolePerms });
}
