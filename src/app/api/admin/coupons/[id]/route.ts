import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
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
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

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
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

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
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    await db.coupon.delete({
      where: { id: params.id },
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[COUPON_DELETE]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
