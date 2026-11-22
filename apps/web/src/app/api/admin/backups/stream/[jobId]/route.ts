import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

const CORE_API_URL = process.env.CORE_API_URL || "http://localhost:3001";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";

    const canAccess =
      (await hasPermission(role, "backups.view")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canAccess) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const token = (session as any)?.token;
    const targetUrl = `${CORE_API_URL.replace(/\/$/, "")}/api/v1/admin/backups/stream/${jobId}`;

    const upstream = await fetch(targetUrl, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!upstream.ok || !upstream.body) {
      return new NextResponse("Stream not available", { status: upstream.status });
    }

    return new NextResponse(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err: any) {
    return new NextResponse(`Error proxying stream: ${err.message}`, { status: 502 });
  }
}
