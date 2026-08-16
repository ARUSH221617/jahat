"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getCouponColumns, Coupon } from "./columns";

export default function CouponsAdminPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchCoupons = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/coupons?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch coupons");
    }
    const data = await response.json();
    return {
      data: data.coupons,
      pagination: data.pagination,
    };
  };

  const handleAddCoupon = () => {
    router.push("/admin/coupons/new");
  };

  const handleEditCoupon = (coupon: Coupon) => {
    router.push(`/admin/coupons/${coupon.id}/edit`);
  };

  const handleDeleteCoupon = async (coupon: Coupon) => {
    try {
      const response = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Coupon deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete coupon");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting coupon:", error);
      toast.error("An error occurred while deleting the coupon");
      return Promise.reject();
    }
  };

  const columns = getCouponColumns(handleEditCoupon, handleDeleteCoupon);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="کدهای تخفیف"
        columns={columns}
        fetchData={fetchCoupons}
        onAdd={handleAddCoupon}
        onEdit={handleEditCoupon}
        onDelete={handleDeleteCoupon}
        addButtonLabel="افزودن کد تخفیف جدید"
        searchPlaceholder="جستجوی کدهای تخفیف..."
      />
    </div>
  );
}
