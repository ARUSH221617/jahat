import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code")?.trim().toUpperCase();

    if (!code) {
      return NextResponse.json({ error: "کد تخفیف را وارد کنید" }, { status: 400 });
    }

    const coupon = await db.coupon.findUnique({
      where: { code },
    });

    if (!coupon) {
      return NextResponse.json({ error: "کد تخفیف معتبر نیست" }, { status: 400 });
    }

    if (!coupon.active) {
      return NextResponse.json({ error: "این کد تخفیف غیرفعال است" }, { status: 400 });
    }

    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return NextResponse.json({ error: "این کد تخفیف منقضی شده است" }, { status: 400 });
    }

    if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) {
      return NextResponse.json({ error: "ظرفیت استفاده از این کد تخفیف به پایان رسیده است" }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      discountPercent: coupon.discountPercent,
    });
  } catch (error) {
    console.error("[COUPON_VALIDATE_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
