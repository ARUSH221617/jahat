import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role?.toUpperCase() || "";
    const mediaAction = await db.mediaAction.findUnique({
      where: { id },
    });

    if (!mediaAction) {
      return NextResponse.json({ error: "درخواست یافت نشد" }, { status: 404 });
    }

    // Only owner or Admin can delete/cancel the request
    if (mediaAction.userId !== session.user.id && userRole !== "ADMIN") {
      return NextResponse.json({ error: "دسترسی لغو این درخواست را ندارید" }, { status: 403 });
    }

    await db.mediaAction.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "درخواست با موفقیت حذف شد." });
  } catch (error: any) {
    console.error("Error deleting media request:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
