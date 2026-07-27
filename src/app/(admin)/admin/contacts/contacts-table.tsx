"use client";

import { DataTable } from "@/components/ui/data-table";
import { Contact } from "@/types";
import { ColumnDef } from "@tanstack/react-table";
import React from "react";

// Define the columns for the contacts table
export const columns: ColumnDef<Contact>[] = [
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "phone",
    header: "Phone",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "subject",
    header: "Subject",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "createdAt",
    header: "Date",
    meta: { className: "hidden md:table-cell" },
    cell: ({ row }) => {
      return new Date(row.getValue("createdAt")).toLocaleDateString();
    },
  },
];

export default function ContactsTable({ 
  initialData 
}: { 
  initialData: Contact[] 
}) {
  return <DataTable columns={columns} data={initialData} searchKey="name" searchPlaceholder="Search contacts..." />;
}