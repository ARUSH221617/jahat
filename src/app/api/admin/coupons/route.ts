import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const couponCreateSchema = z.object({
  code: z.string().min(1).transform(val => val.trim().toUpperCase()),
  discountPercent: z.number().min(0).max(100),
  active: z.boolean().default(true),
  maxUses: z.number().nullable().optional(),
  expiresAt: z.string().nullable().optional().transform(val => val ? new Date(val) : null),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const skip = (page - 1) * limit;

    const where = {
      OR: [
        { code: { contains: search } },
      ],
    };

    const [coupons, total] = await Promise.all([
      db.coupon.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      db.coupon.count({ where }),
    ]);

    return NextResponse.json({
      coupons,
      pagination: {
        totalCount: total,
        totalPages: Math.ceil(total / limit),
        page,
        limit,
      },
    });
  } catch (error) {
    console.error("[COUPONS_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || (session.user.role !== "admin" && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const json = await request.json();
    const body = couponCreateSchema.parse(json);

    // Check for duplicate code
    const existing = await db.coupon.findUnique({
      where: { code: body.code }
    });

    if (existing) {
      return NextResponse.json(
        { error: "کد تخفیف تکراری است" },
        { status: 400 }
      );
    }

    const coupon = await db.coupon.create({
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
    console.error("[COUPONS_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
