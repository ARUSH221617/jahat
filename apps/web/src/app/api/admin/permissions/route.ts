import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";
import { savePermissions } from "@/lib/permissions";
import type { PermissionMap } from "@/lib/permissions";
import { NextResponse } from "next/server";

function errorResponse(error: unknown) {
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: number }).status)
      : 502;

  if (status === 401 || status === 403) {
    return new NextResponse("Unauthorized", { status: 403 });
  }

  const message = error instanceof Error ? error.message : "Permission sync failed";
  return NextResponse.json({ success: false, error: message }, { status: 502 });
}

export async function GET() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();
  if (role !== "ADMIN") {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const data = await coreApiFetch<{
      permissions: PermissionMap;
      defaults: PermissionMap;
    }>("/api/v1/permissions");
    return NextResponse.json(data);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();
  if (role !== "ADMIN") {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const permissions: PermissionMap | undefined = body?.permissions;

  if (!permissions || typeof permissions !== "object") {
    return new NextResponse("Invalid payload", { status: 400 });
  }

  try {
    await savePermissions(permissions);
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
