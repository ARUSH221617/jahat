"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getContentCategoryColumns, ContentCategoryAdminData } from "./content-categories-table";

export default function ContentCategoriesPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchCategories = async (params: {
    page: number;
    limit: number;
    search: string;
    type?: string;
    [key: string]: any;
  }) => {
    const typeParam = params.type ? `&type=${encodeURIComponent(params.type)}` : "";
    const response = await fetch(
      `/api/admin/content-categories?page=${params.page}&limit=${params.limit}&search=${encodeURIComponent(
        params.search || ""
      )}${typeParam}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch content categories");
    }
    const data = await response.json();
    return {
      data: data.categories,
      pagination: data.pagination,
    };
  };

  const handleAddCategory = () => {
    router.push("/admin/content-categories/new");
  };

  const handleEditCategory = (category: ContentCategoryAdminData) => {
    router.push(`/admin/content-categories/${category.id}/edit`);
  };

  const handleDeleteCategory = async (category: ContentCategoryAdminData) => {
    try {
      const response = await fetch(`/api/admin/content-categories?id=${category.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("دسته‌بندی با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف دسته‌بندی");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting category:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  const filters = [
    {
      key: "type",
      title: "نوع دسته‌بندی",
      options: [
        { label: "همه دسته‌بندی‌ها", value: "all" },
        { label: "محتوا و دوره", value: "CONTENT" },
        { label: "وبلاگ و مقالات", value: "BLOG" },
        { label: "پایه‌های تحصیلی", value: "GRADE" },
      ],
    },
  ];

  const columns = getContentCategoryColumns(handleEditCategory, handleDeleteCategory);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="تمام دسته‌بندی‌های سامانه"
        columns={columns}
        filters={filters}
        fetchData={fetchCategories}
        onAdd={handleAddCategory}
        onEdit={handleEditCategory}
        onDelete={handleDeleteCategory}
        addButtonLabel="افزودن دسته‌بندی جدید"
        searchPlaceholder="جستجوی در تمام دسته‌بندی‌ها..."
      />
    </div>
  );
}
