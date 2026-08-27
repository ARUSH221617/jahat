import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  // Rate limiting subscription saves (e.g. 10 per minute per IP)
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const limitResult = await rateLimit(`rate-limit:save-subscription:${ip}`, 10, 60);
  if (!limitResult.success) {
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  try {
    const body = await req.json();
    const { endpoint, keys } = body;

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return new NextResponse("Invalid subscription payload", { status: 400 });
    }

    const subscription = await db.pushSubscription.upsert({
      where: { endpoint },
      update: {
        userId: session.user.id,
        keys: keys as any,
      },
      create: {
        userId: session.user.id,
        endpoint,
        keys: keys as any,
      },
    });

    return NextResponse.json({ success: true, subscription });
  } catch (error) {
    console.error("Error saving subscription:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const body = await req.json();
    const { endpoint } = body;

    if (!endpoint) {
      return new NextResponse("Invalid endpoint", { status: 400 });
    }

    await db.pushSubscription.deleteMany({
      where: {
        endpoint,
        userId: session.user.id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting subscription:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
