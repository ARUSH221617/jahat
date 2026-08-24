"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getColumns } from "./columns";
import { Sparkles, Check, X } from "lucide-react";

export default function TestimonialsPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchTestimonials = async ({
    page,
    limit,
    search,
    status,
  }: {
    page: number;
    limit: number;
    search: string;
    status?: string;
  }) => {
    const statusParam = status ? `&status=${status}` : "";
    const response = await fetch(
      `/api/admin/testimonials?page=${page}&limit=${limit}&search=${search}${statusParam}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch testimonials");
    }
    const data = await response.json();
    return {
      data: data.testimonials,
      pagination: data.pagination,
    };
  };

  const handleStatusChange = async (
    testimonial: any,
    newStatus: "APPROVED" | "REJECTED" | "PENDING"
  ) => {
    try {
      const response = await fetch(`/api/admin/testimonials`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: testimonial.id,
          status: newStatus,
        }),
      });

      if (response.ok) {
        toast.success(`وضعیت نظر به ${newStatus === "APPROVED" ? "تایید شده" : newStatus === "REJECTED" ? "رد شده" : "در انتظار بررسی"} تغییر یافت`);
        setRefreshTrigger((prev) => prev + 1);
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در تغییر وضعیت نظر");
      }
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
    }
  };

  const handleToggleLanding = async (testimonial: any) => {
    const nextState = !testimonial.showOnLanding;
    try {
      const response = await fetch(`/api/admin/testimonials`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: testimonial.id,
          showOnLanding: nextState,
        }),
      });

      if (response.ok) {
        toast.success(
          nextState
            ? "نظر جهت نمایش در صفحه اصلی انتخاب شد"
            : "نظر از لیست صفحه اصلی حذف شد"
        );
        setRefreshTrigger((prev) => prev + 1);
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در بروزرسانی وضعیت نمایش");
      }
    } catch (error) {
      console.error("Error updating showOnLanding:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
    }
  };

  const tableColumns = useMemo(
    () => getColumns(handleStatusChange),
    []
  );

  const customActions = (item: any) => [
    {
      label: item.showOnLanding
        ? "حذف از منتخب صفحه اصلی"
        : "نمایش در منتخب صفحه اصلی",
      icon: Sparkles,
      onClick: (testimonial: any) => handleToggleLanding(testimonial),
      className: item.showOnLanding ? "text-amber-600 font-medium" : "text-amber-600",
    },
    ...(item.status !== "APPROVED"
      ? [
          {
            label: "تایید نظر",
            icon: Check,
            onClick: (testimonial: any) => handleStatusChange(testimonial, "APPROVED"),
            className: "text-emerald-600",
          },
        ]
      : []),
    ...(item.status !== "REJECTED"
      ? [
          {
            label: "رد نظر",
            icon: X,
            onClick: (testimonial: any) => handleStatusChange(testimonial, "REJECTED"),
            className: "text-rose-600",
          },
        ]
      : []),
  ];

  const handleAddTestimonial = () => {
    router.push("/admin/testimonials/new");
  };

  const handleEditTestimonial = (testimonial: any) => {
    router.push(`/admin/testimonials/${testimonial.id}/edit`);
  };

  const handleDeleteTestimonial = async (testimonial: any) => {
    try {
      const response = await fetch(
        `/api/admin/testimonials?id=${testimonial.id}`,
        {
          method: "DELETE",
        },
      );

      if (response.ok) {
        toast.success("نظر با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف نظر");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting testimonial:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  const filters = [
    {
      key: "status",
      title: "وضعیت",
      options: [
        { label: "در انتظار بررسی", value: "PENDING" },
        { label: "تایید شده", value: "APPROVED" },
        { label: "رد شده", value: "REJECTED" },
      ],
    },
  ];

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="نظرات، دیدگاه‌ها و رضایت کاربران"
        columns={tableColumns}
        filters={filters}
        fetchData={fetchTestimonials}
        onAdd={handleAddTestimonial}
        onEdit={handleEditTestimonial}
        onDelete={handleDeleteTestimonial}
        customActions={customActions}
        addButtonLabel="افزودن نظر جدید"
        searchPlaceholder="جستجوی نظرات..."
      />
    </div>
  );
}
