import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const couponUpdateSchema = z.object({
  code: z.string().min(1).transform(val => val.trim().toUpperCase()),
  discountPercent: z.number().min(0).max(100),
  active: z.boolean().default(true),
  maxUses: z.number().nullable().optional(),
  expiresAt: z.string().nullable().optional().transform(val => val ? new Date(val) : null),
});

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    

    const coupon = await db.coupon.findUnique({
      where: { id: params.id },
    });

    if (!coupon) {
      return new NextResponse("Not Found", { status: 404 });
    }

    return NextResponse.json(coupon);
  } catch (error) {
    console.error("[COUPON_GET_ID]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    

    const json = await request.json();
    const body = couponUpdateSchema.parse(json);

    // Check for duplicate code (but ignore current id)
    const existing = await db.coupon.findFirst({
      where: {
        code: body.code,
        NOT: { id: params.id }
      }
    });

    if (existing) {
      return NextResponse.json(
        { error: "کد تخفیف تکراری است" },
        { status: 400 }
      );
    }

    const coupon = await db.coupon.update({
      where: { id: params.id },
      data: {
        code: body.code,
        discountPercent: body.discountPercent,
        active: body.active,
        maxUses: body.maxUses,
        expiresAt: body.expiresAt,
      },
    });

    return NextResponse.json(coupon);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new NextResponse(JSON.stringify(error.issues), { status: 422 });
    }
    console.error("[COUPON_PUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db.coupon.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ message: "کد تخفیف با موفقیت حذف شد" }, { status: 200 });
  } catch (error: any) {
    console.error("[COUPON_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف کد تخفیف" },
      { status: 500 }
    );
  }
}
