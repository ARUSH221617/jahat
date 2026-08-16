"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getBooksColumns, BookAdminData } from "./books-table";

export default function BooksPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchBooks = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/books?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch books");
    }
    const data = await response.json();
    return {
      data: data.books,
      pagination: data.pagination,
    };
  };

  const handleAddBook = () => {
    router.push("/admin/books/new");
  };

  const handleEditBook = (book: BookAdminData) => {
    router.push(`/admin/books/${book.id}/edit`);
  };

  const handleDeleteBook = async (book: BookAdminData) => {
    try {
      const response = await fetch(`/api/admin/books?id=${book.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("Book deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete book");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting book:", error);
      toast.error("An error occurred while deleting the book");
      return Promise.reject();
    }
  };

  const columns = getBooksColumns(handleEditBook, handleDeleteBook);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="کتاب‌های الکترونیکی"
        columns={columns}
        fetchData={fetchBooks}
        onAdd={handleAddBook}
        onEdit={handleEditBook}
        onDelete={handleDeleteBook}
        addButtonLabel="افزودن کتاب جدید"
        searchPlaceholder="جستجوی کتاب‌ها..."
      />
    </div>
  );
}
