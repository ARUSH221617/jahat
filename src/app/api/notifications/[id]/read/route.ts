import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const { id } = await params;
    const notification = await db.notification.updateMany({
      where: {
        id,
        userId: session.user.id,
      },
      data: {
        read: true,
      },
    });

    return NextResponse.json({ success: true, count: notification.count });
  } catch (error) {
    console.error("Error marking notification read:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
