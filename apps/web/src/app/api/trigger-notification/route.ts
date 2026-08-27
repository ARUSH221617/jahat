import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { notificationQueue } from "@/lib/queue/queue";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  // Rate Limiting (10 triggers per minute per IP)
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const limitResult = await rateLimit(`rate-limit:trigger-notification:${ip}`, 10, 60);
  if (!limitResult.success) {
    return new NextResponse("Too Many Requests", {
      status: 429,
      headers: {
        "X-RateLimit-Limit": limitResult.limit.toString(),
        "X-RateLimit-Remaining": limitResult.remaining.toString(),
        "X-RateLimit-Reset": limitResult.reset.toString(),
      },
    });
  }

  try {
    const body = await req.json();
    const { userId, type, title, body: text, url } = body;

    if (!userId || !type || !title || !text) {
      return new NextResponse("Missing required fields", { status: 400 });
    }

    // Only allow admins to send to other users
    if (userId !== session.user.id && session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const job = await notificationQueue.add("send-notification", {
      userId,
      type,
      title,
      body: text,
      url,
    });

    return NextResponse.json({ success: true, jobId: job.id });
  } catch (error) {
    console.error("Error triggering notification:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
