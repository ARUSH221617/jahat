"use client";

import { DataTable } from "@/components/ui/admin/data-table";
import { User } from "@/types";
import { ColumnDef } from "@tanstack/react-table";
export type UserAdminData = User;
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/admin/dropdown-menu";
import { MoreHorizontal, Edit, Trash2 } from "lucide-react";

interface UsersTableProps {
  initialData: User[];
  onEdit?: (user: User) => void;
  onDelete?: (user: User) => void;
}

const roleMap: Record<string, { label: string; variant: "default" | "destructive" | "secondary" | "outline" }> = {
  ADMIN: { label: "مدیر کل", variant: "destructive" },
  USER: { label: "کاربر عادی", variant: "secondary" },
  WRITER: { label: "نویسنده", variant: "default" },
  SUPER_WRITER: { label: "نویسنده ارشد", variant: "default" },
  AGENT: { label: "ایجنت هوش مصنوعی", variant: "outline" },
};

// Define the columns for the users table
export const columns: ColumnDef<User>[] = [
  {
    accessorKey: "name",
    header: "نام و نام خانوادگی",
  },
  {
    accessorKey: "mobile",
    header: "شماره موبایل",
  },
  {
    accessorKey: "role",
    header: "نقش",
    cell: ({ row }) => {
      const userRole = (row.original.role || "USER").toUpperCase();
      const info = roleMap[userRole] || { label: userRole, variant: "secondary" };
      return (
        <Badge variant={info.variant}>
          {info.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: "تاریخ عضویت",
    meta: { className: "hidden md:table-cell" },
    cell: ({ row }) => {
      return new Date(row.getValue("createdAt")).toLocaleDateString("fa-IR");
    },
  },
];

// Export columns as a function that can be used with admin data table
export function getUsersColumns(
  onEdit?: (user: User) => void,
  onDelete?: (user: User) => void,
) {
  const baseColumns = [
    {
      key: "name",
      title: "نام و نام خانوادگی",
      render: (user: User) => user.name || "-",
    },
    {
      key: "mobile",
      title: "شماره موبایل",
      render: (user: User) => (
        <span className="text-primary font-mono">{user.mobile || "-"}</span>
      ),
    },
    {
      key: "role",
      title: "نقش و دسترسی",
      render: (user: User) => {
        const userRole = (user.role || "USER").toUpperCase();
        const info = roleMap[userRole] || { label: userRole, variant: "secondary" };
        return (
          <Badge variant={info.variant}>
            {info.label}
          </Badge>
        );
      },
    },
    {
      key: "createdAt",
      title: "تاریخ عضویت",
      className: "hidden md:table-cell",
      render: (user: User) => new Date(user.createdAt).toLocaleDateString("fa-IR"),
    },
  ];

  return baseColumns;
}

// Keep the original component for compatibility with client-side operations
export default function UsersTable({
  initialData,
  onEdit,
  onDelete,
}: UsersTableProps) {
  const tableColumns =
    onDelete || onEdit
      ? [
          ...columns,
          {
            id: "actions",
            header: "عملیات",
            cell: ({ row }: { row: any }) => {
              const user = row.original;
              return (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {onEdit && (
                      <DropdownMenuItem onClick={() => onEdit(user)}>
                        <Edit className="h-4 w-4 ml-2" />
                        ویرایش
                      </DropdownMenuItem>
                    )}
                    {onDelete && (
                      <DropdownMenuItem
                        onClick={() => onDelete(user)}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4 ml-2" />
                        حذف
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            },
          },
        ]
      : columns;

  return (
    <DataTable
      columns={tableColumns}
      data={initialData}
      searchKey="name"
      searchPlaceholder="جستجوی کاربران..."
    />
  );
}
