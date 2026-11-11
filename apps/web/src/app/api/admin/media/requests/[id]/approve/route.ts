import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { s3Delete, s3Put, s3Get, getKeyFromUrl } from "@/lib/s3-storage";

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
        { error: "شما مجوز تایید درخواست‌های رسانه را ندارید" },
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

    // Execute requested action
    if (mediaAction.action === "DELETE") {
      try {
        await s3Delete(mediaAction.mediaUrl);
      } catch (err) {
        console.warn("Failed to delete S3 file on approve:", err);
      }
    } else if (mediaAction.action === "RENAME" || mediaAction.action === "EDIT") {
      const data: any = mediaAction.data || {};
      const newFilename = data.newFilename;
      if (newFilename) {
        try {
          const oldKey = getKeyFromUrl(mediaAction.mediaUrl);
          const s3Obj = await s3Get(oldKey);
          if (s3Obj.Body) {
            let buffer: Buffer;
            if (Buffer.isBuffer(s3Obj.Body)) {
              buffer = s3Obj.Body;
            } else if (typeof (s3Obj.Body as any).transformToByteArray === "function") {
              buffer = Buffer.from(await (s3Obj.Body as any).transformToByteArray());
            } else {
              const chunks: any[] = [];
              for await (const chunk of s3Obj.Body as any) {
                chunks.push(chunk);
              }
              buffer = Buffer.concat(chunks);
            }
            await s3Put(newFilename, buffer, {
              contentType: s3Obj.ContentType || "application/octet-stream",
            });
            await s3Delete(mediaAction.mediaUrl);
          }
        } catch (err) {
          console.warn("Failed to rename S3 file on approve:", err);
        }
      }
    }

    const updated = await db.mediaAction.update({
      where: { id },
      data: {
        status: "APPROVED",
        reviewerId: session.user.id,
        reviewNote: note,
      },
    });

    return NextResponse.json({
      success: true,
      message: "درخواست با موفقیت تایید و اعمال شد.",
      request: updated,
    });
  } catch (error: any) {
    console.error("Error approving media request:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
