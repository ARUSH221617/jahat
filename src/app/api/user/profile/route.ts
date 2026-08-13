import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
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
    const { name, mobile, avatar } = await request.json();

    if (!mobile) {
      return NextResponse.json({ error: "شماره موبایل الزامی است" }, { status: 400 });
    }

    // Check if mobile is already taken by another user
    const existingUser = await db.user.findUnique({
      where: { mobile },
    });

    if (existingUser && existingUser.id !== session.user.id) {
      return NextResponse.json({ error: "این شماره موبایل قبلاً توسط کاربر دیگری ثبت شده است" }, { status: 400 });
    }

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        name,
        mobile,
        avatar,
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
