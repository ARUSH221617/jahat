"use client";

import { Badge } from "@/components/ui/badge";
import { format } from "date-fns-jalali";

export type Coupon = {
  id: string;
  code: string;
  discountPercent: number;
  active: boolean;
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  createdAt: string;
};

export const getCouponColumns = (
  onEdit: (coupon: Coupon) => void,
  onDelete: (coupon: Coupon) => Promise<void>
) => [
  {
    key: "code",
    title: "Coupon Code",
    className: "w-[20%]",
    render: (coupon: Coupon) => (
      <span className="font-extrabold text-[#004e75] tracking-wider select-all">
        {coupon.code}
      </span>
    ),
  },
  {
    key: "discountPercent",
    title: "Discount",
    className: "w-[15%]",
    render: (coupon: Coupon) => (
      <span className="font-bold text-emerald-600">
        {coupon.discountPercent}%
      </span>
    ),
  },
  {
    key: "status",
    title: "Status",
    className: "w-[15%]",
    render: (coupon: Coupon) => {
      const isExpired = coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
      const isLimitReached = coupon.maxUses !== null && coupon.uses >= coupon.maxUses;
      const isActive = coupon.active && !isExpired && !isLimitReached;

      return (
        <Badge variant={isActive ? "default" : "secondary"}>
          {isActive ? "Active" : isExpired ? "Expired" : isLimitReached ? "Limit Reached" : "Inactive"}
        </Badge>
      );
    },
  },
  {
    key: "uses",
    title: "Uses",
    className: "w-[20%] hidden md:table-cell",
    render: (coupon: Coupon) => (
      <div className="text-sm font-medium text-slate-650">
        <span>{coupon.uses}</span>
        <span className="text-slate-400 mx-1">/</span>
        <span>{coupon.maxUses !== null ? coupon.maxUses : "∞"}</span>
      </div>
    ),
  },
  {
    key: "expiresAt",
    title: "Expires At",
    className: "w-[15%] hidden md:table-cell",
    render: (coupon: Coupon) =>
      coupon.expiresAt ? format(new Date(coupon.expiresAt), "d MMMM yyyy") : "Never",
  },
  {
    key: "createdAt",
    title: "Created At",
    className: "w-[15%] hidden md:table-cell",
    render: (coupon: Coupon) =>
      format(new Date(coupon.createdAt), "d MMMM yyyy"),
  },
];
