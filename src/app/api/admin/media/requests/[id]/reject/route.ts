import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

export async function POST(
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
    const canApprove =
      userRole === "ADMIN" || (await hasPermission(userRole, "media.approveActions"));

    if (!canApprove) {
      return NextResponse.json(
        { error: "شما مجوز رد درخواست‌های رسانه را ندارید" },
        { status: 403 }
      );
    }

    const mediaAction = await db.mediaAction.findUnique({
      where: { id },
    });

    if (!mediaAction) {
      return NextResponse.json({ error: "درخواست یافت نشد" }, { status: 404 });
    }

    if (mediaAction.status !== "PENDING") {
      return NextResponse.json(
        { error: `این درخواست قبلاً ${mediaAction.status === "APPROVED" ? "تایید" : "رد"} شده است.` },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const note = body.note || null;

    const updated = await db.mediaAction.update({
      where: { id },
      data: {
        status: "REJECTED",
        reviewerId: session.user.id,
        reviewNote: note,
      },
    });

    return NextResponse.json({
      success: true,
      message: "درخواست با موفقیت رد شد.",
      request: updated,
    });
  } catch (error: any) {
    console.error("Error rejecting media request:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
