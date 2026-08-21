"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getCoursesColumns, CourseWithInstructor } from "./courses-table";

export default function CoursesPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchCourses = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/courses?page=${page}&limit=${limit}&search=${search}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch courses");
    }
    const data = await response.json();
    return {
      data: data.courses,
      pagination: data.pagination,
    };
  };

  const handleAddCourse = () => {
    router.push("/admin/courses/new");
  };

  const handleEditCourse = (course: CourseWithInstructor) => {
    router.push(`/admin/courses/${course.id}/edit`);
  };

  const handleDeleteCourse = async (course: CourseWithInstructor) => {
    try {
      const response = await fetch(`/api/admin/courses?id=${course.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("دوره آموزشی با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف دوره آموزشی");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting course:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  const columns = getCoursesColumns(handleEditCourse, handleDeleteCourse);

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="دوره‌های آموزشی"
        columns={columns}
        fetchData={fetchCourses}
        onAdd={handleAddCourse}
        onEdit={handleEditCourse}
        onDelete={handleDeleteCourse}
        addButtonLabel="افزودن دوره جدید"
        searchPlaceholder="جستجوی دوره‌ها..."
      />
    </div>
  );
}
