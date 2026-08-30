"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { CurriculumBuilder, CurriculumChapter } from "@/components/admin/curriculum-builder";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { ArrowRight, GraduationCap, Edit, ExternalLink, MapPin } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface CourseCurriculumPageProps {
  params: Promise<{ id: string }>;
}

export default function CourseCurriculumPage({ params }: CourseCurriculumPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchCurriculum = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/courses/${id}/curriculum`);
      if (!res.ok) throw new Error("Failed to fetch course curriculum");
      const data = await res.json();
      setCourse(data.course);
    } catch (error) {
      console.error("Error fetching curriculum:", error);
      toast.error("خطا در بارگذاری سرفصل‌ها و جلسات دوره");
      router.push("/admin/courses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurriculum();
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 text-center text-muted-foreground text-sm flex items-center justify-center min-h-[300px]">
        در حال بارگذاری استودیوی سرفصل‌ها و جلسات دوره...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="p-8 text-center text-muted-foreground text-sm">
        دوره مورد نظر یافت نشد.
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/courses"
            className="p-2 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-bold">{course.title}</h2>
              <Badge variant="secondary" className="text-xs">
                استودیوی سرفصل‌ها
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              مدیریت فصول، ویدیوهای انکودشده و جلسات دوره
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/admin/courses/${id}/roadmap`}
            className="inline-flex items-center gap-1 text-xs border border-primary/40 bg-primary/5 text-primary rounded-lg px-3 py-2 hover:bg-primary/10 font-medium transition-colors"
          >
            <MapPin className="w-4 h-4" />
            سازنده بصری نقشه راه
          </Link>
          <Link
            href={`/admin/courses/${id}/edit`}
            className="inline-flex items-center gap-1 text-xs border rounded-lg px-3 py-2 hover:bg-muted font-medium transition-colors"
          >
            <Edit className="w-4 h-4" />
            ویرایش اطلاعات پایه دوره
          </Link>
          <Link
            href={`/courses/${id}`}
            target="_blank"
            className="inline-flex items-center gap-1 text-xs border rounded-lg px-3 py-2 hover:bg-muted text-muted-foreground font-medium transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            مشاهده در سایت
          </Link>
        </div>
      </div>

      {/* Main Curriculum Studio Builder */}
      <CurriculumBuilder
        courseId={id}
        initialChapters={course.chapters || []}
        onRefresh={fetchCurriculum}
      />
    </div>
  );
}
