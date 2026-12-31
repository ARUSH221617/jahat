import { entitledOrder } from "@/lib/enrollment";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function LearnRootPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; slug?: string; lesson?: string; lessonId?: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  const userRole = (session?.user as any)?.role?.toUpperCase();
  const isAdmin = userRole === "ADMIN";

  if (!userId) {
    redirect("/login?redirectUrl=/dashboard/courses");
  }

  const { slug, courseId, lesson, lessonId } = await searchParams;
  const requestedLesson = lesson || lessonId;

  // 1. Fetch user enrolled courses
  let enrolledCourses: { id: string; slug: string }[] = [];

  if (isAdmin) {
    const allCourses = await db.course.findMany({
      include: {
        product: {
          select: {
            slug: true,
          },
        },
      },
    });
    enrolledCourses = allCourses.map((c) => ({
      id: c.id,
      slug: c.product?.slug || c.id,
    }));
  } else {
    const orders = await db.order.findMany({
      where: {
        userId,
        ...entitledOrder,
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                courses: true,
                bundleItems: {
                  include: {
                    courses: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const coursesMap = new Map<string, { id: string; slug: string }>();

    for (const order of orders) {
      for (const item of order.items) {
        const prod = item.product;
        if (prod.type === "COURSE" && prod.courses) {
          for (const c of prod.courses) {
            if (!coursesMap.has(c.id)) {
              coursesMap.set(c.id, { id: c.id, slug: prod.slug || c.id });
            }
          }
        }
        if (prod.type === "BUNDLE" && Array.isArray(prod.bundleItems)) {
          for (const bundleProd of prod.bundleItems) {
            if (bundleProd.courses) {
              for (const c of bundleProd.courses) {
                if (!coursesMap.has(c.id)) {
                  coursesMap.set(c.id, { id: c.id, slug: bundleProd.slug || c.id });
                }
              }
            }
          }
        }
      }
    }

    enrolledCourses = Array.from(coursesMap.values());
  }

  if (enrolledCourses.length === 0) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-background text-foreground pt-28 pb-16 flex items-center justify-center px-4"
      >
        <div className="bg-card text-card-foreground rounded-3xl border border-border p-8 sm:p-12 text-center max-w-md w-full shadow-sm space-y-4">
          <BookOpen className="h-16 w-16 text-muted-foreground/40 mx-auto" />
          <h2 className="text-lg font-extrabold text-[#004e75]">
            دوره‌ای برای مشاهده یافت نشد
          </h2>
          <p className="text-xs text-muted-foreground font-medium leading-relaxed">
            شما در حال حاضر در هیچ دوره‌ای ثبت‌نام نکرده‌اید. برای شروع یادگیری به
            فروشگاه دوره‌ها مراجعه نمایید.
          </p>
          <div className="pt-2">
            <Link href="/courses">
              <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-6 py-3 shadow-md shadow-[#219ebc]/20">
                مشاهده دوره‌های آموزشی
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Find target course
  const targetCourse =
    enrolledCourses.find((c) => c.slug === slug || c.id === slug || c.id === courseId) ||
    enrolledCourses[0];

  const targetSlug = targetCourse.slug || targetCourse.id;
  const targetUrl = requestedLesson
    ? `/dashboard/learn/${encodeURIComponent(targetSlug)}?lesson=${encodeURIComponent(requestedLesson)}`
    : `/dashboard/learn/${encodeURIComponent(targetSlug)}`;

  redirect(targetUrl);
}
