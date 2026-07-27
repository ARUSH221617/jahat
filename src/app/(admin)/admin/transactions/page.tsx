"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getTransactionColumns, Order } from "./columns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns-jalali";
import {
  Calendar,
  User,
  Phone,
  Mail,
  MapPin,
  Hash,
  CreditCard,
  ShoppingBag,
  Percent,
} from "lucide-react";

export default function TransactionsAdminPage() {
  const router = useRouter();
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchTransactions = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/transactions?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch transactions");
    }
    const data = await response.json();
    return {
      data: data.orders,
      pagination: data.pagination,
    };
  };

  const handleEditOrder = (order: Order) => {
    router.push(`/admin/transactions/${order.id}/edit`);
  };

  const handleViewOrder = (order: Order) => {
    setViewingOrder(order);
    setShowViewDialog(true);
  };

  const handleDeleteOrder = async (order: Order) => {
    try {
      const response = await fetch(`/api/admin/transactions/${order.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Transaction deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete transaction");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting transaction:", error);
      toast.error("An error occurred while deleting the transaction");
      return Promise.reject();
    }
  };

  const handleViewDialogOpenChange = (open: boolean) => {
    setShowViewDialog(open);
    if (!open) {
      setViewingOrder(null);
    }
  };

  const columns = getTransactionColumns(handleEditOrder, handleDeleteOrder);

  const statusLabels = {
    SUCCESS: "Paid / Completed",
    PENDING: "Pending / Unpaid",
    FAILED: "Failed / Cancelled",
  };

  const statusBadgeVariants: Record<
    string,
    "default" | "secondary" | "destructive"
  > = {
    SUCCESS: "default",
    PENDING: "secondary",
    FAILED: "destructive",
  };

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="Transactions & Purchases"
        columns={columns}
        fetchData={fetchTransactions}
        onView={handleViewOrder}
        onEdit={handleEditOrder}
        onDelete={handleDeleteOrder}
        searchPlaceholder="Search transactions by buyer, coupon, phone, or tracking code..."
      />

      {/* View Details Dialog */}
      <Dialog open={showViewDialog} onOpenChange={handleViewDialogOpenChange}>
        <DialogContent className="max-w-2xl w-full">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-slate-800">
              <CreditCard className="h-5 w-5 text-[#219ebc]" />
              Order Details
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              ID: {viewingOrder?.id}
            </DialogDescription>
          </DialogHeader>

          {viewingOrder && (
            <div className="space-y-6 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Customer Details */}
                <div className="space-y-3 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-[#004e75] flex items-center gap-1.5 border-b pb-1.5 border-slate-200">
                    <User className="h-4 w-4 text-[#219ebc]" />
                    Customer Profile
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">Buyer:</span>
                      <span className="font-bold text-slate-800">
                        {viewingOrder.firstName} {viewingOrder.lastName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">Phone:</span>
                      <span className="font-bold text-slate-800 font-mono">
                        {viewingOrder.phone}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">Email:</span>
                      <span className="font-bold text-slate-800 font-mono">
                        {viewingOrder.email || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">
                        User Account:
                      </span>
                      <span className="font-bold text-slate-800">
                        {viewingOrder.user?.name || "-"} (
                        {viewingOrder.user?.mobile})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Transaction status */}
                <div className="space-y-3 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-[#004e75] flex items-center gap-1.5 border-b pb-1.5 border-slate-200">
                    <Hash className="h-4 w-4 text-[#219ebc]" />
                    Gateway Status
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-medium">
                        Status:
                      </span>
                      <Badge
                        variant={
                          statusBadgeVariants[viewingOrder.status] ||
                          "secondary"
                        }
                      >
                        {statusLabels[viewingOrder.status] ||
                          viewingOrder.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">
                        ZarinPal Authority:
                      </span>
                      <span className="font-bold text-slate-800 font-mono text-[10px] break-all">
                        {viewingOrder.authority || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">
                        Reference ID (RefID):
                      </span>
                      <span className="font-bold text-slate-800 font-mono">
                        {viewingOrder.paymentRefId || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">
                        Tracking Code:
                      </span>
                      <span className="font-bold text-slate-800 font-mono">
                        {viewingOrder.trackingCode || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-medium">Date:</span>
                      <span className="font-bold text-slate-800">
                        {viewingOrder.createdAt
                          ? format(
                              new Date(viewingOrder.createdAt),
                              "yyyy/MM/dd HH:mm:ss",
                            )
                          : "-"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Shipping Address */}
              {viewingOrder.address && (
                <div className="space-y-2 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-[#004e75] flex items-center gap-1.5 border-b pb-1.5 border-slate-200">
                    <MapPin className="h-4 w-4 text-[#219ebc]" />
                    Shipping Address
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {viewingOrder.address}
                  </p>
                </div>
              )}

              {/* Purchased items list */}
              <div className="space-y-3">
                <h4 className="font-bold text-[#004e75] flex items-center gap-1.5 border-b pb-1.5 border-slate-200">
                  <ShoppingBag className="h-4 w-4 text-[#219ebc]" />
                  Purchased Items
                </h4>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {viewingOrder.items?.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between items-center text-xs p-2.5 rounded-xl border border-slate-50 bg-slate-50/20"
                    >
                      <div>
                        <p className="font-bold text-slate-800">
                          {item.product?.title}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Quantity: {item.quantity.toLocaleString("fa-IR")} ×{" "}
                          {(item.price / 10).toLocaleString("fa-IR")} تومان
                        </p>
                      </div>
                      <span className="font-bold text-slate-800">
                        {((item.price * item.quantity) / 10).toLocaleString(
                          "fa-IR",
                        )}{" "}
                        تومان
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total Financials Summary */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-col gap-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">
                    Subtotal Amount:
                  </span>
                  <span className="font-bold text-slate-700 font-mono">
                    {(viewingOrder.totalPrice / 10).toLocaleString("fa-IR")}{" "}
                    تومان
                  </span>
                </div>
                {viewingOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span className="flex items-center gap-1">
                      <Percent className="h-3 w-3" />
                      Discount Applied{" "}
                      {viewingOrder.couponCode
                        ? `(Code: ${viewingOrder.couponCode})`
                        : ""}
                      :
                    </span>
                    <span className="font-mono">
                      −
                      {(viewingOrder.discountAmount / 10).toLocaleString(
                        "fa-IR",
                      )}{" "}
                      تومان
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                  <span className="font-bold text-[#004e75]">Total Paid:</span>
                  <span className="font-extrabold text-[#004e75] font-mono">
                    {(viewingOrder.priceAfterDiscount / 10).toLocaleString(
                      "fa-IR",
                    )}{" "}
                    تومان
                  </span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
