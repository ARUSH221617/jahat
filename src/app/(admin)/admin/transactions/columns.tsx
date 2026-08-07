"use client";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { format } from "date-fns-jalali";

export type OrderItem = {
  id: string;
  productId: string;
  quantity: number;
  price: number;
  product: {
    id: string;
    title: string;
    type: string;
    price: number;
    description?: string;
    thumbnail?: string;
    books?: Array<{
      id: string;
      author?: string | null;
      pages?: number | null;
      pdfUrl?: string | null;
      category?: { name: string } | null;
    }>;
    courses?: Array<{
      id: string;
      duration?: string | null;
      instructor?: { name?: string | null; mobile?: string | null } | null;
      level?: { name: string } | null;
      grade?: { name: string } | null;
      category?: { name: string } | null;
    }>;
    podcasts?: Array<{
      id: string;
      host?: string | null;
      episodes?: number | null;
      audioUrl?: string | null;
      category?: { name: string } | null;
    }>;
    bundleItems?: Array<{
      id: string;
      title: string;
      type: string;
      price: number;
    }>;
  };
};

export type Order = {
  id: string;
  userId: string;
  user: {
    name: string | null;
    mobile: string;
  };
  totalPrice: number;
  discountAmount: number;
  priceAfterDiscount: number;
  couponCode: string | null;
  status: "PENDING" | "SUCCESS" | "FAILED";
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  address: string | null;
  authority: string | null;
  paymentRefId: string | null;
  trackingCode: string | null;
  createdAt: string;
  items: OrderItem[];
};

export const getTransactionColumns = (
  onEdit: (order: Order) => void,
  onDelete: (order: Order) => Promise<void>,
  onViewItem?: (item: OrderItem, order: Order) => void,
) => [
  {
    key: "orderId",
    title: "Order ID",
    className: "w-[10%]",
    render: (order: Order) => (
      <div className="flex flex-col gap-0.5">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="font-mono text-xs font-bold text-slate-500 cursor-help">
                #{order.id.slice(0, 8).toUpperCase()}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              <p>{order.id}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        {order.trackingCode ? (
          <span className="text-[10px] font-mono text-slate-400">
            {order.trackingCode}
          </span>
        ) : null}
      </div>
    ),
  },
  {
    key: "buyer",
    title: "Customer",
    className: "w-[15%]",
    render: (order: Order) => (
      <div className="flex flex-col">
        <span className="font-semibold text-slate-800">
          {order.firstName} {order.lastName}
        </span>
        <span className="text-xs text-muted-foreground">{order.phone}</span>
      </div>
    ),
  },
  {
    key: "user",
    title: "User Account",
    className: "w-[15%] hidden md:table-cell",
    render: (order: Order) => (
      <div className="flex flex-col">
        <span className="text-xs font-medium text-slate-700">
          {order.user?.name || "No Name"}
        </span>
        <span className="text-xs text-muted-foreground">
          {order.user?.mobile || "No Mobile"}
        </span>
      </div>
    ),
  },
  {
    key: "gateway",
    title: "Gateway Ref",
    className: "w-[15%] hidden md:table-cell",
    render: (order: Order) => (
      <div className="flex flex-col gap-0.5">
        {order.paymentRefId ? (
          <span className="text-xs font-semibold text-slate-700 font-mono">
            {order.paymentRefId}
          </span>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        )}
        {order.authority && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-[10px] text-muted-foreground font-mono truncate max-w-30">
                  Auth: {order.authority.slice(0, 10)}...
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>{order.authority}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    ),
  },
  {
    key: "items",
    title: "Purchased Items",
    className: "w-[20%] hidden md:table-cell",
    render: (order: Order) => (
      <div className="flex flex-wrap gap-1 max-w-62.5">
        {order.items?.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onViewItem) onViewItem(item, order);
            }}
            className="text-left focus:outline-none focus:ring-1 focus:ring-primary rounded"
          >
            <Badge
              variant="outline"
              className="text-[11px] truncate max-w-50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {item.product?.title} ({item.quantity.toLocaleString("fa-IR")})
            </Badge>
          </button>
        ))}
      </div>
    ),
  },
  {
    key: "price",
    title: "Total Paid",
    className: "w-[15%]",
    render: (order: Order) => (
      <div className="flex flex-col">
        <span className="font-bold text-[#004e75]">
          {(order.priceAfterDiscount / 10).toLocaleString("fa-IR")} تومان
        </span>
        {order.discountAmount > 0 && (
          <span className="text-[10px] text-red-500 font-medium line-through">
            {(order.totalPrice / 10).toLocaleString("fa-IR")} تومان
          </span>
        )}
        {order.couponCode && (
          <span className="text-[10px] text-emerald-600 font-bold">
            کد: {order.couponCode}
          </span>
        )}
      </div>
    ),
  },
  {
    key: "status",
    title: "Status",
    className: "w-[10%]",
    render: (order: Order) => {
      const variants: Record<string, "default" | "secondary" | "destructive"> =
        {
          SUCCESS: "default",
          PENDING: "secondary",
          FAILED: "destructive",
        };
      const labels = {
        SUCCESS: "Completed",
        PENDING: "Pending",
        FAILED: "Failed",
      };
      return (
        <Badge variant={variants[order.status] || "secondary"}>
          {labels[order.status] || order.status}
        </Badge>
      );
    },
  },
  {
    key: "createdAt",
    title: "Date",
    className: "w-[10%] hidden md:table-cell",
    render: (order: Order) =>
      order.createdAt ? format(new Date(order.createdAt), "yyyy/MM/dd") : "-",
  },
];
