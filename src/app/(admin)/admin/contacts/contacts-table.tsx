"use client";

import { DataTable } from "@/components/ui/data-table";
import { Contact } from "@/types";
import { ColumnDef } from "@tanstack/react-table";
import React from "react";

// Define the columns for the contacts table
export const columns: ColumnDef<Contact>[] = [
  {
    accessorKey: "name",
    header: "نام فرستنده",
  },
  {
    accessorKey: "email",
    header: "ایمیل",
  },
  {
    accessorKey: "phone",
    header: "شماره تماس",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "subject",
    header: "موضوع پیام",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "createdAt",
    header: "تاریخ دریافت",
    meta: { className: "hidden md:table-cell" },
    cell: ({ row }) => {
      return new Date(row.getValue("createdAt")).toLocaleDateString("fa-IR");
    },
  },
];

export default function ContactsTable({
  initialData
}: {
  initialData: Contact[]
}) {
  return <DataTable columns={columns} data={initialData} searchKey="name" searchPlaceholder="جستجوی پیام‌ها..." />;
}
