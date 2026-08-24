import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LearnDashboardClient } from "./LearnDashboardClient";

export const dynamic = "force-dynamic";

export interface SerializedLesson {
  id: string;
  title: string;
  description: string | null;
  duration: number;
  order: number;
  isFreePreview: boolean;
  videoUrl: string | null;
  thumbnailImage: string | null;
  attachmentUrl: string | null;
  completed: boolean;
  progress: number;
  currentTime: number;
}

export interface SerializedChapter {
  id: string;
  title: string;
  description: string | null;
  order: number;
  lessons: SerializedLesson[];
}

export interface EnrolledCourseItem {
  id: string;
  title: string;
  slug: string;
  thumbnail: string;
  instructorName: string;
  duration: string;
}

export default async function LearnSlugPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string; lessonId?: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  const userRole = (session?.user as any)?.role?.toUpperCase();
  const isAdmin = userRole === "ADMIN";

  const { slug: rawSlug } = await params;
  const decodedSlug = decodeURIComponent(rawSlug);

  if (!userId) {
    redirect(`/login?redirectUrl=/dashboard/learn/${encodeURIComponent(decodedSlug)}`);
  }

  const { lesson: requestedLesson, lessonId: requestedLessonId } = await searchParams;
  const activeLessonIdentifier = requestedLesson || requestedLessonId;

  // 1. Fetch all enrolled courses
  let enrolledCourses: EnrolledCourseItem[] = [];

  if (isAdmin) {
    const allCourses = await db.course.findMany({
      include: {
        product: {
          select: {
            title: true,
            slug: true,
            thumbnail: true,
          },
        },
        instructor: {
          select: {
            name: true,
          },
        },
      },
    });

    enrolledCourses = allCourses.map((c) => ({
      id: c.id,
      title: c.product?.title || "دوره آموزشی",
      slug: c.product?.slug || c.id,
      thumbnail: c.product?.thumbnail || "/images/math_course_card.jpg",
      instructorName: c.instructor?.name || "مدرس جهت",
      duration: c.duration || "",
    }));
  } else {
    const orders = await db.order.findMany({
      where: {
        userId,
        status: "SUCCESS",
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                courses: {
                  include: {
                    instructor: { select: { name: true } },
                  },
                },
                bundleItems: {
                  include: {
                    courses: {
                      include: {
                        instructor: { select: { name: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const coursesMap = new Map<string, EnrolledCourseItem>();

    const addCourse = (product: any, course: any) => {
      if (!course || coursesMap.has(course.id)) return;
      coursesMap.set(course.id, {
        id: course.id,
        title: product.title,
        slug: product.slug || product.id,
        thumbnail: product.thumbnail || "/images/math_course_card.jpg",
        instructorName: course.instructor?.name || "مدرس جهت",
        duration: course.duration || "",
      });
    };

    for (const order of orders) {
      for (const item of order.items) {
        const prod = item.product;
        if (prod.type === "COURSE" && prod.courses) {
          for (const c of prod.courses) {
            addCourse(prod, c);
          }
        }
        if (prod.type === "BUNDLE" && Array.isArray(prod.bundleItems)) {
          for (const bundleProd of prod.bundleItems) {
            if (bundleProd.courses) {
              for (const c of bundleProd.courses) {
                addCourse(bundleProd, c);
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
        className="min-h-screen bg-slate-50 text-slate-900 pt-28 pb-16 flex items-center justify-center px-4"
      >
        <div className="bg-white text-slate-900 rounded-3xl border border-slate-100 p-8 sm:p-12 text-center max-w-md w-full shadow-lg shadow-slate-200/50 space-y-4">
          <BookOpen className="h-16 w-16 text-slate-300 mx-auto" />
          <h2 className="text-lg font-black text-[#004e75]">
            دوره‌ای برای مشاهده یافت نشد
          </h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            شما در حال حاضر در هیچ دوره‌ای ثبت‌نام نکرده‌اید. برای شروع یادگیری به
            فروشگاه دوره‌ها مراجعه نمایید.
          </p>
          <div className="pt-2">
            <Link href="/courses">
              <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-6 py-3 shadow-lg shadow-[#219ebc]/20">
                مشاهده دوره‌های آموزشی
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. Resolve target course by slug or course id
  const targetCourse = enrolledCourses.find(
    (c) => c.slug === decodedSlug || c.id === decodedSlug
  );

  // If user tries to access a course they are not enrolled in, redirect or show message
  if (!targetCourse) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-50 text-slate-900 pt-28 pb-16 flex items-center justify-center px-4"
      >
        <div className="bg-white text-slate-900 rounded-3xl border border-slate-100 p-8 sm:p-12 text-center max-w-md w-full shadow-lg shadow-slate-200/50 space-y-4">
          <BookOpen className="h-16 w-16 text-slate-300 mx-auto" />
          <h2 className="text-lg font-black text-[#004e75]">
            عدم دسترسی به دوره
          </h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            شما در این دوره ثبت‌نام نکرده‌اید یا دوره مورد نظر یافت نشد.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link href="/dashboard/courses">
              <Button variant="outline" className="text-xs font-bold rounded-xl px-5 py-2.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
                دوره‌های من
              </Button>
            </Link>
            <Link href="/courses">
              <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-5 py-2.5 shadow-lg shadow-[#219ebc]/20">
                مشاهده دوره در فروشگاه
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Fetch chapters & lessons for the course
  const courseData = await db.course.findUnique({
    where: { id: targetCourse.id },
    include: {
      product: {
        select: {
          id: true,
          title: true,
          description: true,
          thumbnail: true,
        },
      },
      chapters: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
          },
        },
      },
    },
  });

  if (!courseData) {
    redirect("/dashboard/courses");
  }

  // 4. Fetch user's progress for all lessons in this course
  const allLessonIds: string[] = [];
  for (const chap of courseData.chapters) {
    for (const l of chap.lessons) {
      allLessonIds.push(l.id);
    }
  }

  const userProgressRecords = await db.lessonProgress.findMany({
    where: {
      userId,
      lessonId: { in: allLessonIds },
    },
  });

  const progressMap = new Map<
    string,
    { completed: boolean; progress: number; currentTime: number }
  >();
  for (const prog of userProgressRecords) {
    progressMap.set(prog.lessonId, {
      completed: prog.completed,
      progress: prog.progress,
      currentTime: prog.currentTime,
    });
  }

  // 5. Structure chapters and lessons
  const serializedChapters: SerializedChapter[] = courseData.chapters.map(
    (chap) => ({
      id: chap.id,
      title: chap.title,
      description: chap.description,
      order: chap.order,
      lessons: chap.lessons.map((les) => {
        const prog = progressMap.get(les.id);
        return {
          id: les.id,
          title: les.title,
          description: les.description,
          duration: les.duration,
          order: les.order,
          isFreePreview: les.isFreePreview,
          videoUrl: les.videoUrl,
          thumbnailImage: les.thumbnailImage,
          attachmentUrl: les.attachmentUrl,
          completed: prog?.completed || false,
          progress: prog?.progress || 0,
          currentTime: prog?.currentTime || 0,
        };
      }),
    })
  );

  // 6. Resolve Initial Lesson
  let initialLessonId = activeLessonIdentifier;
  const flatLessons = serializedChapters.flatMap((c) => c.lessons);

  if (!initialLessonId || !flatLessons.some((l) => l.id === initialLessonId)) {
    const firstUncompleted = flatLessons.find((l) => !l.completed);
    initialLessonId = firstUncompleted ? firstUncompleted.id : flatLessons[0]?.id || "";
  }

  const userMobile = (session?.user as any)?.mobile || "";
  const userName = session?.user?.name || "کاربر";

  return (
    <LearnDashboardClient
      enrolledCourses={enrolledCourses}
      activeCourseId={targetCourse.id}
      activeCourseSlug={targetCourse.slug}
      courseTitle={courseData.product?.title || targetCourse.title}
      courseDescription={courseData.product?.description || null}
      chapters={serializedChapters}
      initialLessonId={initialLessonId}
      userMobile={userMobile}
      userName={userName}
      userId={userId}
    />
  );
}
