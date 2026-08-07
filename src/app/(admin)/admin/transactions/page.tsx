"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getTransactionColumns, Order, OrderItem } from "./columns";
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
  ExternalLink,
  BookOpen,
  GraduationCap,
  Radio,
  Layers,
  Loader2,
} from "lucide-react";

export default function TransactionsAdminPage() {
  const router = useRouter();
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Purchased Item Detail Modal state
  const [showItemDialog, setShowItemDialog] = useState(false);
  const [selectedItemData, setSelectedItemData] = useState<{
    item: OrderItem;
    order: Order;
  } | null>(null);
  const [itemDetailLoading, setItemDetailLoading] = useState(false);
  const [freshProductData, setFreshProductData] = useState<any>(null);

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

  const handleViewItem = async (item: OrderItem, order: Order) => {
    setSelectedItemData({ item, order });
    setShowItemDialog(true);
    setItemDetailLoading(true);
    setFreshProductData(null);

    try {
      const res = await fetch(`/api/admin/transactions/${order.id}`);
      if (res.ok) {
        const fullOrder = await res.json();
        const fullItem = fullOrder.items?.find((i: any) => i.id === item.id);
        if (fullItem?.product) {
          setFreshProductData(fullItem.product);
        }
      }
    } catch (err) {
      console.error("Failed to fetch fresh transaction detail:", err);
    } finally {
      setItemDetailLoading(false);
    }
  };

  const getProductEditLink = (type: string, id: string) => {
    switch (type?.toLowerCase()) {
      case "book":
        return `/admin/books/${id}/edit`;
      case "course":
        return `/admin/courses/${id}/edit`;
      case "podcast":
        return `/admin/podcasts/${id}/edit`;
      default:
        return `/admin/products/${id}/edit`;
    }
  };

  const columns = getTransactionColumns(
    handleEditOrder,
    handleDeleteOrder,
    handleViewItem,
  );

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
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleViewItem(item, viewingOrder)}
                      className="w-full text-left flex justify-between items-center text-xs p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      <div>
                        <p className="font-bold text-slate-800 flex items-center gap-1">
                          {item.product?.title}
                          <ExternalLink className="h-3 w-3 text-slate-400 inline" />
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
                    </button>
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

      {/* Purchased Item Details Modal */}
      <Dialog
        open={showItemDialog}
        onOpenChange={(open) => {
          setShowItemDialog(open);
          if (!open) {
            setSelectedItemData(null);
            setFreshProductData(null);
          }
        }}
      >
        <DialogContent className="max-w-xl w-full">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
              <ShoppingBag className="h-5 w-5 text-[#219ebc]" />
              Purchased Item Details
            </DialogTitle>
            <DialogDescription className="text-xs font-mono">
              Item ID: {selectedItemData?.item.id}
            </DialogDescription>
          </DialogHeader>

          {selectedItemData && (
            <div className="space-y-4 text-sm">
              {/* Product Header & Edit Link */}
              {(() => {
                const prod = freshProductData || selectedItemData.item.product;
                const type = (prod?.type || "product").toUpperCase();
                const editUrl = getProductEditLink(
                  prod?.type || "product",
                  prod?.id || selectedItemData.item.productId,
                );

                const typeIcons: Record<string, any> = {
                  BOOK: BookOpen,
                  COURSE: GraduationCap,
                  PODCAST: Radio,
                  BUNDLE: Layers,
                };
                const IconComp = typeIcons[type] || ShoppingBag;

                return (
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-start justify-between gap-3">
                    <div className="flex gap-3">
                      {prod?.thumbnail ? (
                        <img
                          src={prod.thumbnail}
                          alt={prod.title}
                          className="w-14 h-14 object-cover rounded-xl border border-slate-200"
                        />
                      ) : (
                        <div className="w-14 h-14 bg-slate-200 rounded-xl flex items-center justify-center text-slate-400">
                          <IconComp className="h-6 w-6" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px]">
                            {type}
                          </Badge>
                        </div>
                        <h3 className="font-bold text-slate-800 text-base mt-0.5">
                          {prod?.title || selectedItemData.item.product?.title}
                        </h3>
                        {prod?.description && (
                          <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                            {prod.description}
                          </p>
                        )}
                      </div>
                    </div>
                    {prod?.id && (
                      <Link
                        href={editUrl}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline shrink-0 bg-primary/10 px-2.5 py-1.5 rounded-lg"
                      >
                        <span>Edit Product</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                );
              })()}

              {/* Captured Order Data vs Current Catalog Data */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50/50 p-3.5 rounded-xl border border-slate-100 space-y-2 text-xs">
                  <h4 className="font-bold text-[#004e75] border-b pb-1">
                    Captured Transaction Data
                  </h4>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Purchase Price:</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {(selectedItemData.item.price / 10).toLocaleString(
                        "fa-IR",
                      )}{" "}
                      تومان
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Quantity:</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {selectedItemData.item.quantity.toLocaleString("fa-IR")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Item Paid:</span>
                    <span className="font-bold text-[#004e75] font-mono">
                      {(
                        (selectedItemData.item.price *
                          selectedItemData.item.quantity) /
                        10
                      ).toLocaleString("fa-IR")}{" "}
                      تومان
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50/50 p-3.5 rounded-xl border border-slate-100 space-y-2 text-xs">
                  <h4 className="font-bold text-[#004e75] border-b pb-1 flex items-center justify-between">
                    Current Catalog Data
                    {itemDetailLoading && (
                      <Loader2 className="h-3 w-3 animate-spin text-primary" />
                    )}
                  </h4>
                  {(() => {
                    const prod =
                      freshProductData || selectedItemData.item.product;
                    return (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Catalog Price:</span>
                          <span className="font-bold text-slate-800 font-mono">
                            {prod?.price !== undefined
                              ? `${(prod.price / 10).toLocaleString("fa-IR")} تومان`
                              : "-"}
                          </span>
                        </div>
                        {prod?.price !== undefined &&
                          prod.price !== selectedItemData.item.price && (
                            <div className="text-[10px] text-amber-600 font-medium">
                              Note: Price changed since purchase (Original:{" "}
                              {(selectedItemData.item.price / 10).toLocaleString(
                                "fa-IR",
                              )}{" "}
                              تومان)
                            </div>
                          )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Subtype Specific Fields */}
              {(() => {
                const prod = freshProductData || selectedItemData.item.product;
                if (!prod) return null;

                const book = prod.books?.[0];
                const course = prod.courses?.[0];
                const podcast = prod.podcasts?.[0];
                const bundles = prod.bundleItems;

                if (!book && !course && !podcast && (!bundles || bundles.length === 0)) {
                  return null;
                }

                return (
                  <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <h4 className="font-bold text-[#004e75] border-b pb-1.5">
                      Subtype Specific Metadata
                    </h4>

                    {book && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Author:</span>
                          <span className="font-bold text-slate-800">
                            {book.author || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Pages:</span>
                          <span className="font-bold text-slate-800">
                            {book.pages !== null && book.pages !== undefined
                              ? `${book.pages} pages`
                              : "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Category:</span>
                          <span className="font-bold text-slate-800">
                            {book.category?.name || "-"}
                          </span>
                        </div>
                        {book.pdfUrl && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">PDF File:</span>
                            <a
                              href={book.pdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary hover:underline font-mono"
                            >
                              Download PDF
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {course && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Instructor:</span>
                          <span className="font-bold text-slate-800">
                            {course.instructor?.name ||
                              course.instructor?.mobile ||
                              "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Duration:</span>
                          <span className="font-bold text-slate-800">
                            {course.duration || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Level:</span>
                          <span className="font-bold text-slate-800">
                            {course.level?.name || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Grade:</span>
                          <span className="font-bold text-slate-800">
                            {course.grade?.name || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Category:</span>
                          <span className="font-bold text-slate-800">
                            {course.category?.name || "-"}
                          </span>
                        </div>
                      </div>
                    )}

                    {podcast && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Host:</span>
                          <span className="font-bold text-slate-800">
                            {podcast.host || "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Episodes:</span>
                          <span className="font-bold text-slate-800">
                            {podcast.episodes !== null &&
                            podcast.episodes !== undefined
                              ? `${podcast.episodes} episodes`
                              : "-"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Category:</span>
                          <span className="font-bold text-slate-800">
                            {podcast.category?.name || "-"}
                          </span>
                        </div>
                        {podcast.audioUrl && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Audio File:</span>
                            <a
                              href={podcast.audioUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary hover:underline font-mono"
                            >
                              Listen / Download
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {bundles && bundles.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-slate-400 font-medium block">
                          Bundle Included Items ({bundles.length}):
                        </span>
                        <div className="space-y-1 max-h-32 overflow-y-auto">
                          {bundles.map((b: any) => (
                            <div
                              key={b.id}
                              className="flex justify-between items-center bg-white p-2 rounded border border-slate-200"
                            >
                              <span className="font-semibold text-slate-800">
                                {b.title} ({b.type})
                              </span>
                              <span className="font-mono">
                                {(b.price / 10).toLocaleString("fa-IR")} تومان
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
