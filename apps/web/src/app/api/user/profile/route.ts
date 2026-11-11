import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AuthService } from "@/services/AuthService";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      avatar: true,
      mobile: true,
      createdAt: true,
    },
  });

  if (!user) {
    return new NextResponse("User not found", { status: 404 });
  }

  return NextResponse.json(user);
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const { name, mobile, avatar, otpCode } = await request.json();

    const currentUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, mobile: true },
    });

    if (!currentUser) {
      return NextResponse.json({ error: "کاربر یافت نشد" }, { status: 404 });
    }

    let targetMobile = currentUser.mobile;
    const cleanMobile = mobile ? mobile.trim().replace(/[\s-]/g, "") : "";

    if (cleanMobile && cleanMobile !== currentUser.mobile) {
      targetMobile = cleanMobile;

      // Check if mobile is already taken by another user
      const existingUser = await db.user.findUnique({
        where: { mobile: targetMobile },
      });

      if (existingUser && existingUser.id !== session.user.id) {
        return NextResponse.json(
          { error: "این شماره موبایل قبلاً توسط کاربر دیگری ثبت شده است" },
          { status: 400 }
        );
      }

      // Require two-step OTP verification before updating user.mobile
      if (!otpCode) {
        return NextResponse.json(
          {
            error: "جهت تغییر شماره موبایل، ورود کد تایید ارسال شده الزامی است",
            requireOtp: true,
          },
          { status: 400 }
        );
      }

      try {
        await AuthService.verifyOtp(targetMobile, Number(otpCode), true);
        await db.otp.delete({ where: { mobile: targetMobile } }).catch(() => {});
      } catch (otpErr: any) {
        return NextResponse.json(
          { error: otpErr?.message || "کد تایید شماره موبایل نامعتبر یا منقضی شده است" },
          { status: 400 }
        );
      }
    }

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        name: name !== undefined ? name : undefined,
        mobile: targetMobile,
        avatar: avatar !== undefined ? avatar : undefined,
      },
    }).catch((err) => {
      if (err?.code === "P2025") {
        return null;
      }
      throw err;
    });

    if (!updatedUser) {
      return NextResponse.json({ error: "کاربر یافت نشد" }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        avatar: updatedUser.avatar,
        mobile: updatedUser.mobile,
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    return NextResponse.json({ error: "خطا در بروزرسانی پروفایل" }, { status: 500 });
  }
}
