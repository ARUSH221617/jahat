import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const params = await props.params;
    const { id } = params;

    

    const order = await db.order.findUnique({
      where: { id },
      include: {
        user: true,
        items: {
          include: {
            product: {
              include: {
                books: {
                  include: {
                    category: true,
                  },
                },
                courses: {
                  include: {
                    instructor: true,
                    level: true,
                    grade: true,
                    category: true,
                  },
                },
                podcasts: {
                  include: {
                    category: true,
                  },
                },
                bundleItems: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return new NextResponse("Not Found", { status: 404 });
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error("[ADMIN_TRANSACTION_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

const transactionUpdateSchema = z.object({
  status: z.enum(["PENDING", "SUCCESS", "FAILED"]),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().min(1),
  email: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const params = await props.params;
    const { id } = params;

    

    const json = await request.json();
    const body = transactionUpdateSchema.parse(json);

    const order = await db.order.update({
      where: { id },
      data: {
        status: body.status,
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        email: body.email,
        address: body.address,
      },
    });

    return NextResponse.json(order);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new NextResponse(JSON.stringify(error.issues), { status: 422 });
    }
    console.error("[ADMIN_TRANSACTIONS_PATCH]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const params = await props.params;
    const { id } = params;

    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db.$transaction(async (tx) => {
      await tx.orderItem.deleteMany({
        where: { orderId: id },
      });
      await tx.order.delete({
        where: { id },
      });
    });

    return NextResponse.json({ message: "تراکنش / سفارش با موفقیت حذف شد" }, { status: 200 });
  } catch (error: any) {
    console.error("[ADMIN_TRANSACTIONS_DELETE]", error);
    return NextResponse.json(
      { error: error?.message || "خطا در حذف سفارش" },
      { status: 500 }
    );
  }
}


