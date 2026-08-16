"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { columns } from "./columns";

export default function TestimonialsPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchTestimonials = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/testimonials?page=${page}&limit=${limit}&search=${search}`,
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
        toast.success("Testimonial deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete testimonial");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting testimonial:", error);
      toast.error("An error occurred while deleting the testimonial");
      return Promise.reject();
    }
  };

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="نظرات و رضایت کاربران"
        columns={columns}
        fetchData={fetchTestimonials}
        onAdd={handleAddTestimonial}
        onEdit={handleEditTestimonial}
        onDelete={handleDeleteTestimonial}
        addButtonLabel="افزودن نظر جدید"
        searchPlaceholder="جستجوی نظرات..."
      />
    </div>
  );
}
