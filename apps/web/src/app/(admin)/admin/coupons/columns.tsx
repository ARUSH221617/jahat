"use client";

import { Badge } from "@/components/ui/admin/badge";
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
    title: "کد تخفیف",
    className: "w-[20%]",
    render: (coupon: Coupon) => (
      <span className="font-extrabold text-primary font-mono tracking-wider select-all">
        {coupon.code}
      </span>
    ),
  },
  {
    key: "discountPercent",
    title: "درصد تخفیف",
    className: "w-[15%]",
    render: (coupon: Coupon) => (
      <span className="font-bold text-emerald-600">
        {coupon.discountPercent}٪
      </span>
    ),
  },
  {
    key: "status",
    title: "وضعیت",
    className: "w-[15%]",
    render: (coupon: Coupon) => {
      const isExpired = coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
      const isLimitReached = coupon.maxUses !== null && coupon.uses >= coupon.maxUses;
      const isActive = coupon.active && !isExpired && !isLimitReached;

      return (
        <Badge variant={isActive ? "default" : "secondary"}>
          {isActive ? "فعال" : isExpired ? "منقضی شده" : isLimitReached ? "تکمیل سقف" : "غیرفعال"}
        </Badge>
      );
    },
  },
  {
    key: "uses",
    title: "تعداد استفاده",
    className: "w-[20%] hidden md:table-cell",
    render: (coupon: Coupon) => (
      <div className="text-sm font-medium">
        <span>{coupon.uses}</span>
        <span className="text-muted-foreground mx-1">/</span>
        <span>{coupon.maxUses !== null ? coupon.maxUses : "نامحدود"}</span>
      </div>
    ),
  },
  {
    key: "expiresAt",
    title: "تاریخ انقضا",
    className: "w-[15%] hidden md:table-cell",
    render: (coupon: Coupon) =>
      coupon.expiresAt ? format(new Date(coupon.expiresAt), "d MMMM yyyy") : "همیشگی",
  },
  {
    key: "createdAt",
    title: "تاریخ ایجاد",
    className: "w-[15%] hidden md:table-cell",
    render: (coupon: Coupon) =>
      format(new Date(coupon.createdAt), "d MMMM yyyy"),
  },
];
