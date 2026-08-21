"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getCourseGradeColumns, CourseGradeAdminData } from "./grades-table";

export default function GradesPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchGrades = async ({ page, limit, search }: { page: number; limit: number; search: string }) => {
    const response = await fetch(`/api/admin/course-grades?page=${page}&limit=${limit}&search=${search}`);
    if (!response.ok) {
      throw new Error("Failed to fetch grades");
    }
    const data = await response.json();
    return {
      data: data.grades,
      pagination: data.pagination,
    };
  };

  const handleAddGrade = () => {
    router.push("/admin/grades/new");
  };

  const handleEditGrade = (grade: CourseGradeAdminData) => {
    router.push(`/admin/grades/${grade.id}/edit`);
  };

  const handleDeleteGrade = async (grade: CourseGradeAdminData) => {
    try {
      const response = await fetch(`/api/admin/course-grades?id=${grade.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("پایه تحصیلی با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف پایه تحصیلی");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting grade:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  const columns = getCourseGradeColumns(handleEditGrade, handleDeleteGrade);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="پایه‌های تحصیلی"
        columns={columns}
        fetchData={fetchGrades}
        onAdd={handleAddGrade}
        onEdit={handleEditGrade}
        onDelete={handleDeleteGrade}
        addButtonLabel="افزودن پایه تحصیلی جدید"
        searchPlaceholder="جستجوی پایه تحصیلی..."
      />
    </div>
  );
}
