import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const params = await props.params;
    const { id } = params;
    
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json({ error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const order = await db.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: true
          }
        }
      }
    });

    if (!order) {
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
    }

    // Security check: Only the buyer or an admin with orders.read / transactions.access can access this order detail
    const userRole = (session?.user as any)?.role?.toUpperCase() || "";
    const isOwner = order.userId === userId;
    const canReadOrder =
      userRole === "ADMIN" ||
      (await hasPermission(userRole, "orders.read")) ||
      (await hasPermission(userRole, "transactions.access"));
    
    if (!isOwner && !canReadOrder) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به این سفارش" }, { status: 403 });
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error("Error fetching order details:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
