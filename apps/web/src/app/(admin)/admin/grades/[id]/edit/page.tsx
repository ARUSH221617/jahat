"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { courseGradeFields, courseGradeIcon } from "../../fields";
import { toast } from "sonner";

interface EditGradePageProps {
  params: Promise<{ id: string }>;
}

export default function EditGradePage({ params }: EditGradePageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [grade, setGrade] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGrade = async () => {
      try {
        const response = await fetch(`/api/admin/course-grades?id=${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch grade details");
        }
        const data = await response.json();
        setGrade(data);
      } catch (error) {
        console.error("Error fetching grade:", error);
        toast.error("خطا در بارگذاری اطلاعات پایه تحصیلی");
        router.push("/admin/grades");
      } finally {
        setLoading(false);
      }
    };

    fetchGrade();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات پایه تحصیلی...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="پایه تحصیلی"
        icon={courseGradeIcon}
        fields={courseGradeFields}
        initialData={grade}
        apiEndpoint="/api/admin/course-grades"
        onSuccess={() => router.push("/admin/grades")}
        onCancel={() => router.push("/admin/grades")}
      />
    </div>
  );
}
