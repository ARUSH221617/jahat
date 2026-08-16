"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getContentCategoryColumns, ContentCategoryAdminData } from "./content-categories-table";

export default function ContentCategoriesPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchCategories = async ({ page, limit, search }: { page: number; limit: number; search: string; }) => {
    const response = await fetch(`/api/admin/content-categories?page=${page}&limit=${limit}&search=${search}`);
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
        toast.success("Category deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete category");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting category:", error);
      toast.error("An error occurred while deleting the category");
      return Promise.reject();
    }
  };

  const columns = getContentCategoryColumns(handleEditCategory, handleDeleteCategory);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="دسته‌بندی‌های محتوا"
        columns={columns}
        fetchData={fetchCategories}
        onAdd={handleAddCategory}
        onEdit={handleEditCategory}
        onDelete={handleDeleteCategory}
        addButtonLabel="افزودن دسته‌بندی جدید"
        searchPlaceholder="جستجوی دسته‌بندی‌ها..."
      />
    </div>
  );
}
