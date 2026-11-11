"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { courseFields, courseIcon } from "../../fields";
import { toast } from "sonner";
import { Button } from "@/components/ui/admin/button";
import { Layers } from "lucide-react";
import Link from "next/link";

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
        // Try direct ID endpoint first, fallback to query param
        let response = await fetch(`/api/admin/courses/${encodeURIComponent(id)}`);
        if (!response.ok) {
          response = await fetch(`/api/admin/courses?id=${encodeURIComponent(id)}`);
        }
        if (!response.ok) {
          const errText = await response.text();
          console.error("API response error:", response.status, errText);
          throw new Error(`Failed to fetch course details: ${response.status} ${errText}`);
        }
        const data = await response.json();
        setCourse(data);
      } catch (error) {
        console.error("Error fetching course:", error);
        toast.error("خطا در بارگذاری اطلاعات دوره");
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
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between bg-card p-3.5 rounded-xl border">
        <div>
          <h3 className="font-bold text-sm">استودیوی سرفصل‌ها و جلسات</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            ویرایش فصول، جلسات آموزشی و بارگذاری ویدیوهای HLS
          </p>
        </div>
        <Link href={`/admin/courses/${id}/curriculum`}>
          <Button className="gap-1.5 text-xs">
            <Layers className="w-4 h-4" />
            ورود به استودیوی سرفصل‌ها
          </Button>
        </Link>
      </div>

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
