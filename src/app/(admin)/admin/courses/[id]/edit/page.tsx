"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { courseFields, courseIcon } from "../../fields";
import { toast } from "sonner";

interface EditCoursePageProps {
  params: Promise<{ id: string }>;
}

export default function EditCoursePage({ params }: EditCoursePageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourse = async () => {
      try {
        const response = await fetch(`/api/admin/courses?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch course details");
        }
        const data = await response.json();
        setCourse(data);
      } catch (error) {
        console.error("Error fetching course:", error);
        toast.error("Failed to load course details");
        router.push("/admin/courses");
      } finally {
        setLoading(false);
      }
    };

    fetchCourse();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات دوره...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="دوره آموزشی"
        icon={courseIcon}
        fields={courseFields}
        initialData={course}
        apiEndpoint="/api/admin/courses"
        onSuccess={() => router.push("/admin/courses")}
        onCancel={() => router.push("/admin/courses")}
      />
    </div>
  );
}
