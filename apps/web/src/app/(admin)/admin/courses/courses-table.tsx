"use client";

import { DataTable } from "@/components/ui/admin/data-table";
import { Course } from "@/types";
import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/admin/dropdown-menu";
import { MoreHorizontal, Edit, Trash2, BookOpen, Layers, MapPin } from "lucide-react";
import React from "react";
import Link from "next/link";

// Define an extended Course type for API response that includes instructor object and price
export interface CourseWithInstructor extends Omit<Course, 'instructor'> {
  instructor: {
    id: string;
    name: string;
  };
  price: number;
  discountPrice?: number | null;
  discountPercent?: number | null;
  slug?: string;
  currency?: string;
  categoryId?: string;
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
      const discountPrice = row.original.discountPrice;
      const discountPercent = row.original.discountPercent;
      const currency = row.original.currency === "IRT" ? "تومان" : "ریال";
      const isIrt = row.original.currency === "IRT";

      const hasDiscount =
        (discountPrice !== undefined && discountPrice !== null && discountPrice > 0 && discountPrice < price) ||
        (discountPercent !== undefined && discountPercent !== null && discountPercent > 0 && discountPercent < 100);

      const effectiveFinalPrice = hasDiscount
        ? (discountPrice && discountPrice > 0 ? discountPrice : Math.round(price * (1 - (discountPercent || 0) / 100)))
        : price;

      const displayBasePrice = isIrt ? Math.floor(price / 10) : price;
      const displayFinalPrice = isIrt ? Math.floor(effectiveFinalPrice / 10) : effectiveFinalPrice;

      if (price === 0) {
        return <span className="text-emerald-600 font-semibold text-xs">رایگان</span>;
      }

      if (hasDiscount) {
        return (
          <div className="flex flex-col items-start gap-0.5">
            <span className="text-[11px] text-muted-foreground line-through">
              {displayBasePrice.toLocaleString("fa-IR")}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs text-rose-600">
                {displayFinalPrice.toLocaleString("fa-IR")} {currency}
              </span>
              {discountPercent ? (
                <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.2 rounded">
                  {discountPercent.toLocaleString("fa-IR")}٪
                </span>
              ) : null}
            </div>
          </div>
        );
      }

      return (
        <div className="font-medium text-xs">
          {displayBasePrice.toLocaleString("fa-IR")} {currency}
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
      render: (course: any) => course.level || "-"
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
        const discountPrice = course.discountPrice;
        const discountPercent = course.discountPercent;
        const currency = course.currency === "IRT" ? "تومان" : "ریال";
        const isIrt = course.currency === "IRT";

        const hasDiscount =
          (discountPrice !== undefined && discountPrice !== null && discountPrice > 0 && discountPrice < price) ||
          (discountPercent !== undefined && discountPercent !== null && discountPercent > 0 && discountPercent < 100);

        const effectiveFinalPrice = hasDiscount
          ? (discountPrice && discountPrice > 0 ? discountPrice : Math.round(price * (1 - (discountPercent || 0) / 100)))
          : price;

        const displayBasePrice = isIrt ? Math.floor(price / 10) : price;
        const displayFinalPrice = isIrt ? Math.floor(effectiveFinalPrice / 10) : effectiveFinalPrice;

        if (price === 0) {
          return <span className="text-emerald-600 font-semibold text-xs">رایگان</span>;
        }

        if (hasDiscount) {
          return (
            <div className="flex flex-col items-start gap-0.5">
              <span className="text-[11px] text-muted-foreground line-through">
                {displayBasePrice.toLocaleString("fa-IR")}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xs text-rose-600">
                  {displayFinalPrice.toLocaleString("fa-IR")} {currency}
                </span>
                {discountPercent ? (
                  <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.2 rounded">
                    {discountPercent.toLocaleString("fa-IR")}٪
                  </span>
                ) : null}
              </div>
            </div>
          );
        }

        return (
          <div className="font-medium text-xs">
            {displayBasePrice.toLocaleString("fa-IR")} {currency}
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
                    <Link href={`/admin/courses/${course.id}/roadmap`}>
                      <MapPin className="h-4 w-4 ml-2 text-primary" />
                      نقشه راه بصری (Roadmap)
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/admin/courses/${course.id}/curriculum`}>
                      <Layers className="h-4 w-4 ml-2 text-muted-foreground" />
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
