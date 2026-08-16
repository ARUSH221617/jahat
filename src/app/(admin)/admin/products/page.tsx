"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getProductColumns, AdminProduct } from "./columns";

export default function ProductsAdminPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchProducts = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/products?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch products");
    }
    const data = await response.json();
    return {
      data: data.products,
      pagination: data.pagination,
    };
  };

  const handleAddProduct = () => {
    router.push("/admin/products/new");
  };

  const handleEditProduct = (product: AdminProduct) => {
    router.push(`/admin/products/${product.id}/edit`);
  };

  const handleDeleteProduct = async (product: AdminProduct) => {
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Product deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete product");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("An error occurred while deleting the product");
      return Promise.reject();
    }
  };

  const columns = getProductColumns(handleEditProduct, handleDeleteProduct);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="محصولات فروشگاه"
        columns={columns}
        fetchData={fetchProducts}
        onAdd={handleAddProduct}
        onEdit={handleEditProduct}
        onDelete={handleDeleteProduct}
        addButtonLabel="افزودن محصول جدید"
        searchPlaceholder="جستجوی محصولات..."
      />
    </div>
  );
}
