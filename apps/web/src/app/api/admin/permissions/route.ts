import { auth } from "@/lib/auth";
import { getPermissions, savePermissions, getDefaultPermissions } from "@/lib/permissions";
import { NextResponse } from "next/server";
import type { PermissionMap } from "@/lib/permissions";

export async function GET() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();
  if (role !== "ADMIN") {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const perms = await getPermissions();
  const defaults = getDefaultPermissions();
  return NextResponse.json({ permissions: perms, defaults });
}

export async function POST(request: Request) {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();
  if (role !== "ADMIN") {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const body = await request.json();
  const permissions: PermissionMap = body.permissions;
  if (!permissions || typeof permissions !== "object") {
    return new NextResponse("Invalid payload", { status: 400 });
  }

  await savePermissions(permissions);
  return NextResponse.json({ success: true });
}
