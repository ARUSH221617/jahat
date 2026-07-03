"use client";

import { useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { getCouponColumns, Coupon } from "./columns";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CouponForm } from "./coupon-form";

export default function CouponsAdminPage() {
  const router = useRouter();
  const [showSheet, setShowSheet] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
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
      `/api/admin/coupons?page=${page}&limit=${limit}&search=${search}`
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
    setEditingCoupon(null);
    setShowSheet(true);
  };

  const handleEditCoupon = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setShowSheet(true);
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

  const handleSheetOpenChange = (open: boolean) => {
    setShowSheet(open);
    if (!open) {
      setEditingCoupon(null);
    }
  };

  const handleFormSuccess = () => {
    setShowSheet(false);
    setRefreshTrigger((prev) => prev + 1);
    toast.success(editingCoupon ? "Coupon updated successfully" : "Coupon created successfully");
  };

  const columns = getCouponColumns(handleEditCoupon, handleDeleteCoupon);

  return (
    <div className="p-6">
      <DataTable
        title="Coupons"
        columns={columns}
        fetchData={fetchCoupons}
        onAdd={handleAddCoupon}
        onEdit={handleEditCoupon}
        onDelete={handleDeleteCoupon}
        addButtonLabel="New Coupon"
        searchPlaceholder="Search coupons..."
        refreshTrigger={refreshTrigger}
      />

      <Sheet open={showSheet} onOpenChange={handleSheetOpenChange}>
        <SheetContent className="flex flex-col h-full sm:max-w-2xl w-full">
          <SheetHeader>
            <SheetTitle>
              {editingCoupon ? "Edit Coupon" : "Create New Coupon"}
            </SheetTitle>
            <SheetDescription>
              {editingCoupon
                ? "Update the coupon details below."
                : "Fill in the details to create a new coupon."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto py-4 px-1">
             <CouponForm
               initialData={editingCoupon}
               onSuccess={handleFormSuccess}
               onCancel={() => handleSheetOpenChange(false)}
             />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
