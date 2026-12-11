"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { RefreshCw, FileText, ChevronLeft, Map } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Skeleton } from "@/components/ui/admin/skeleton";

interface AdminRoadmapItem {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  isPublished: boolean;
  updatedAt: string;
  course?: {
    id: string;
    product?: { title: string };
  };
  _count?: { nodes: number };
}

export default function AdminRoadmapsPage() {
  const [roadmaps, setRoadmaps] = useState<AdminRoadmapItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRoadmaps = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch("/api/admin/roadmaps", { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "خطا در دریافت لیست نقشه‌های راه");
      }
      const data = await res.json();
      setRoadmaps(Array.isArray(data.roadmaps) ? data.roadmaps : []);
    } catch (err: any) {
      setError(err?.message || "خطا در برقراری ارتباط با سرور");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoadmaps();
  }, [fetchRoadmaps]);

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 space-y-4" dir="rtl">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="container mx-auto py-20 flex flex-col items-center justify-center gap-4 text-center"
        dir="rtl"
      >
        <p className="text-destructive font-medium">{error}</p>
        <Button onClick={fetchRoadmaps} variant="outline" className="gap-2">
          <RefreshCw className="h-4 w-4" />
          <span>تلاش مجدد</span>
        </Button>
      </div>
    );
  }

  if (roadmaps.length === 0) {
    return (
      <div
        className="container mx-auto py-20 flex flex-col items-center justify-center gap-4 text-center"
        dir="rtl"
      >
        <div className="p-6 rounded-full bg-muted">
          <Map className="h-12 w-12 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold text-foreground">
          هنوز نقشه راهی ساخته نشده است
        </h2>
        <p className="text-sm text-muted-foreground">
          برای شروع، وارد صفحه مدیریت دوره‌ها شوید و نقشه راه دوره را طراحی کنید.
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">نقشه‌های راه</h1>
        <p className="text-sm text-muted-foreground mt-1">
          مدیریت و مشاهده مسیرهای یادگیری دوره‌ها
        </p>
      </div>

      <div className="grid gap-4">
        {roadmaps.map((roadmap) => (
          <div
            key={roadmap.id}
            className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 border rounded-xl bg-card"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold">{roadmap.title}</h2>
                  <Badge variant={roadmap.isPublished ? "default" : "secondary"}>
                    {roadmap.isPublished ? "منتشرشده" : "پیش‌نویس"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  دوره: {roadmap.course?.product?.title || roadmap.courseId} •{" "}
                  {roadmap._count?.nodes ?? 0} مرحله
                </p>
              </div>
            </div>

            <Link href={`/admin/courses/${roadmap.courseId}/roadmap`}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <span>ویرایش در سازنده</span>
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
