import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import OrdersClient from "./orders-client";

export default async function OrdersPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }

  // Load orders directly from DB on the server
  const orders = await db.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  const formattedPurchases = orders.map((order) => {
    const dateObj = new Date(order.createdAt);
    const faDate = dateObj.toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const itemsDesc = order.items && order.items.length > 0 
      ? order.items.map((item: any) => item.product?.title || "محصول جهت").join(" + ")
      : "خرید جهت";

    const statusKey = order.status?.toUpperCase?.() || "PENDING";
    const statusLabel =
      statusKey === "SUCCESS"
        ? "موفق"
        : statusKey === "PENDING"
          ? "در انتظار"
          : statusKey === "FAILED"
            ? "ناموفق"
            : "نامشخص";

    return {
      id: order.id,
      date: faDate,
      amount: `${(order.priceAfterDiscount / 10).toLocaleString("fa-IR")} تومان`,
      status: statusLabel,
      statusKey,
      gateway: "درگاه پرداخت آنلاین",
      items: itemsDesc,
      trackingCode: order.trackingCode || "-",
    };
  });

  return (
    <>
      <title>تاریخچه سفارشات | جهت</title>
      <OrdersClient purchases={formattedPurchases} />
    </>
  );
}
