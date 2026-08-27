"use client";

import React from "react";
import { ExternalLink } from "lucide-react";

export interface BookAdminData {
  id: string;
  productId: string;
  title: string;
  slug?: string;
  description: string;
  price: number;
  thumbnail: string;
  author: string;
  pages: number;
  pdfUrl: string;
  category: string;
  categoryId: string;
  currency?: string;
  createdAt: string;
  updatedAt: string;
}

export function getBooksColumns(
  onEdit?: (book: BookAdminData) => void,
  onDelete?: (book: BookAdminData) => void
) {
  return [
    {
      key: "title",
      title: "عنوان کتاب",
      render: (book: BookAdminData) => <div className="font-medium">{book.title}</div>,
    },
    {
      key: "author",
      title: "نویسنده",
      render: (book: BookAdminData) => book.author || "-",
    },
    {
      key: "category",
      title: "دسته‌بندی",
      className: "hidden md:table-cell",
      render: (book: BookAdminData) => book.category,
    },
    {
      key: "pages",
      title: "تعداد صفحات",
      className: "hidden md:table-cell",
      render: (book: BookAdminData) => `${book.pages} صفحه`,
    },
    {
      key: "price",
      title: "قیمت",
      render: (book: BookAdminData) => {
        const price = book.price || 0;
        const currency = book.currency || "ریال";
        const displayPrice = currency === "IRT" ? price / 10 : price;
        return (
          <div className="font-medium">
            {displayPrice.toLocaleString("fa-IR")} {currency}
          </div>
        );
      },
    },
    {
      key: "pdfUrl",
      title: "فایل کتاب",
      className: "hidden md:table-cell",
      render: (book: BookAdminData) => {
        if (!book.pdfUrl) return <span className="text-muted-foreground text-xs">بدون فایل</span>;
        return (
          <a
            href={book.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            مشاهده PDF <ExternalLink className="h-3 w-3" />
          </a>
        );
      },
    },
    {
      key: "createdAt",
      title: "تاریخ ثبت",
      className: "hidden md:table-cell",
      render: (book: BookAdminData) => new Date(book.createdAt).toLocaleDateString("fa-IR"),
    },
  ];
}
