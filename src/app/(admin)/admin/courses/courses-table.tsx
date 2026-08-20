"use client";

import { DataTable } from "@/components/ui/data-table";
import { Course } from "@/types";
import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Edit, Trash2, BookOpen, Layers } from "lucide-react";
import React from "react";
import Link from "next/link";

// Define an extended Course type for API response that includes instructor object and price
export interface CourseWithInstructor extends Omit<Course, 'instructor'> {
  instructor: {
    id: string;
    name: string;
  };
  price: number;
  slug?: string;
  currency?: string;
  categoryId?: string;
  levelId?: string;
  gradeId?: string;
}

interface CoursesTableProps {
  initialData: CourseWithInstructor[];
  onEdit?: (course: CourseWithInstructor) => void;
  onDelete?: (course: CourseWithInstructor) => void;
}

// Define the columns for the courses table
export const columns: ColumnDef<CourseWithInstructor>[] = [
  {
    accessorKey: "title",
    header: "عنوان دوره",
    cell: ({ row }) => (
      <div className="font-medium">{row.original.title}</div>
    )
  },
  {
    accessorKey: "instructor",
    header: "مدرس",
    cell: ({ row }) => row.original.instructor?.name || "-"
  },
  {
    accessorKey: "category",
    header: "دسته‌بندی",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "level",
    header: "سطح",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "grade",
    header: "پایه تحصیلی",
    meta: { className: "hidden md:table-cell" },
    cell: ({ row }) => row.original.grade || "-"
  },
  {
    accessorKey: "price",
    header: "قیمت",
    cell: ({ row }) => {
      const price = row.original.price || 0;
      const currency = row.original.currency || "ریال";
      const displayPrice = currency === "IRT" ? price / 10 : price;
      return (
        <div className="font-medium">
          {displayPrice.toLocaleString("fa-IR")} {currency}
        </div>
      );
    }
  },
  {
    accessorKey: "duration",
    header: "مدت زمان",
    meta: { className: "hidden md:table-cell" },
  },
  {
    accessorKey: "createdAt",
    header: "تاریخ ثبت",
    meta: { className: "hidden md:table-cell" },
    cell: ({ row }) => {
      return new Date(row.getValue("createdAt")).toLocaleDateString("fa-IR");
    },
  },
];

// Export columns as a function that can be used with admin data table
export function getCoursesColumns(onEdit?: (course: CourseWithInstructor) => void, onDelete?: (course: CourseWithInstructor) => void) {
  // Base columns
  const baseColumns = [
    {
      key: 'title',
      title: 'عنوان دوره',
      render: (course: CourseWithInstructor) => (
        <div className="font-medium">{course.title}</div>
      )
    },
    {
      key: 'instructor',
      title: 'مدرس',
      render: (course: CourseWithInstructor) => course.instructor?.name || "-"
    },
    {
      key: 'category',
      title: 'دسته‌بندی',
      className: 'hidden md:table-cell',
      render: (course: CourseWithInstructor) => course.category
    },
    {
      key: 'level',
      title: 'سطح',
      className: 'hidden md:table-cell',
      render: (course: CourseWithInstructor) => course.level
    },
    {
      key: 'grade',
      title: 'پایه تحصیلی',
      className: 'hidden md:table-cell',
      render: (course: CourseWithInstructor) => course.grade || "-"
    },
    {
      key: 'price',
      title: 'قیمت',
      render: (course: CourseWithInstructor) => {
        const price = course.price || 0;
        const currency = course.currency || "ریال";
        const displayPrice = currency === "IRT" ? price / 10 : price;
        return (
          <div className="font-medium">
            {displayPrice.toLocaleString("fa-IR")} {currency}
          </div>
        );
      }
    },
    {
      key: 'duration',
      title: 'مدت زمان',
      className: 'hidden md:table-cell',
      render: (course: CourseWithInstructor) => course.duration
    },
    {
      key: 'createdAt',
      title: 'تاریخ ثبت',
      className: 'hidden md:table-cell',
      render: (course: CourseWithInstructor) => new Date(course.createdAt).toLocaleDateString("fa-IR")
    }
  ];

  return baseColumns;
}

// Keep the original component for compatibility with client-side operations
export default function CoursesTable({ initialData, onEdit, onDelete }: CoursesTableProps) {
  const tableColumns = onDelete || onEdit
    ? [
        ...columns,
        {
          id: "actions",
          header: "عملیات",
          cell: ({ row }: { row: any }) => {
            const course = row.original;
            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href={`/admin/courses/${course.id}/curriculum`}>
                      <Layers className="h-4 w-4 ml-2 text-primary" />
                      مدیریت سرفصل‌ها و جلسات
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {onEdit && (
                    <DropdownMenuItem onClick={() => onEdit(course)}>
                      <Edit className="h-4 w-4 ml-2" />
                      ویرایش مشخصات
                    </DropdownMenuItem>
                  )}
                  {onDelete && (
                    <DropdownMenuItem
                      onClick={() => onDelete(course)}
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

  return <DataTable columns={tableColumns} data={initialData} searchKey="title" searchPlaceholder="جستجوی دوره‌ها..." />;
}
