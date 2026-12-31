import { entitledOrder } from "@/lib/enrollment";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LearnDashboardClient } from "./LearnDashboardClient";
import type {
  SerializedLesson,
  SerializedChapter,
  EnrolledCourseItem,
  SerializedTranscriptChunk,
  SerializedVideoChapter,
  CourseTagItem,
} from "@/components/learn/types";

export const dynamic = "force-dynamic";

export type {
  SerializedLesson,
  SerializedChapter,
  EnrolledCourseItem,
  SerializedTranscriptChunk,
  SerializedVideoChapter,
  CourseTagItem,
};

export default async function LearnSlugPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string; lessonId?: string; tab?: string }>;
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

  const { lesson: requestedLesson, lessonId: requestedLessonId, tab: requestedTab } =
    await searchParams;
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
      thumbnail: c.product?.thumbnail || "",
      instructorName: c.instructor?.name || "موسسه آموزشی جهت",
      duration: c.duration || "",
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
        thumbnail: product.thumbnail || "",
        instructorName: course.instructor?.name || "موسسه آموزشی جهت",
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
              <Button
                variant="outline"
                className="text-xs font-bold rounded-xl px-5 py-2.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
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
          createdAt: true,
          updatedAt: true,
          tags: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
      instructor: {
        select: {
          name: true,
        },
      },
      chapters: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            include: {
              transcriptChunks: {
                orderBy: { startSecond: "asc" },
                select: {
                  id: true,
                  text: true,
                  startSecond: true,
                  endSecond: true,
                },
              },
              videoChapters: {
                orderBy: { startTime: "asc" },
                select: {
                  id: true,
                  title: true,
                  startTime: true,
                  endTime: true,
                },
              },
              interactiveCheckpoints: {
                orderBy: { timestampSec: "asc" },
              },
            },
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

  // 4b. Fetch aggregated view counts from global EntityViewStat
  const viewsMap = new Map<string, number>();
  if (allLessonIds.length > 0 && (db as any).entityViewStat) {
    try {
      const viewStats = await (db as any).entityViewStat.findMany({
        where: {
          entityType: "LESSON",
          entityId: { in: allLessonIds },
        },
        select: {
          entityId: true,
          totalViews: true,
        },
      });
      for (const stat of viewStats) {
        viewsMap.set(stat.entityId, stat.totalViews ?? 0);
      }
    } catch (err) {
      console.warn("Could not load entityViewStat (migration pending?):", err);
    }
  }

  const courseTags: CourseTagItem[] = (courseData.product?.tags || []).map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
  }));

  const fallbackCourseDate =
    courseData.product?.updatedAt?.toISOString() ||
    courseData.product?.createdAt?.toISOString() ||
    null;

  // 5. Structure chapters and lessons
  const serializedChapters: SerializedChapter[] = courseData.chapters.map(
    (chap) => ({
      id: chap.id,
      title: chap.title,
      description: chap.description,
      order: chap.order,
      lessons: chap.lessons.map((les: any) => {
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
          viewsCount: viewsMap.get(les.id) ?? 0,
          createdAt: les.createdAt ? new Date(les.createdAt).toISOString() : fallbackCourseDate,
          updatedAt: les.updatedAt ? new Date(les.updatedAt).toISOString() : fallbackCourseDate,
          transcriptChunks: les.transcriptChunks || [],
          videoChapters: les.videoChapters || [],
          checkpoints: Array.isArray(les.interactiveCheckpoints)
            ? les.interactiveCheckpoints.map((cp: any) => ({
                id: cp.id,
                timestampSec: cp.timestampSec,
                title: cp.title || undefined,
                question: cp.question,
                options: Array.isArray(cp.options) ? cp.options : [],
                correctIndex: typeof cp.correctIndex === "number" ? cp.correctIndex : 0,
                explanation: cp.explanation || undefined,
                isRequired: Boolean(cp.isRequired),
              }))
            : [],
        };
      }),
    })
  );

  // 6. Resolve Initial Lesson
  let initialLessonId = activeLessonIdentifier;
  const flatLessons = serializedChapters.flatMap((c) => c.lessons);

  if (!initialLessonId || !flatLessons.some((l) => l.id === initialLessonId)) {
    const firstUncompleted = flatLessons.find((l) => !l.completed);
    initialLessonId = firstUncompleted
      ? firstUncompleted.id
      : flatLessons[0]?.id || "";
  }

  // 7. Resolve real user details
  const userRecord = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, avatar: true, mobile: true },
  });

  const userMobile = userRecord?.mobile || (session?.user as any)?.mobile || "";
  const userName = userRecord?.name || session?.user?.name || "کاربر جهت";
  const userAvatar =
    userRecord?.avatar || (session?.user as any)?.avatar || (session?.user as any)?.image || "";
  const instructorName =
    courseData.instructor?.name || targetCourse.instructorName || "موسسه آموزشی جهت";

  return (
    <LearnDashboardClient
      enrolledCourses={enrolledCourses}
      activeCourseId={targetCourse.id}
      activeCourseSlug={targetCourse.slug}
      courseTitle={courseData.product?.title || targetCourse.title}
      courseDescription={courseData.product?.description || null}
      courseTags={courseTags}
      instructorName={instructorName}
      chapters={serializedChapters}
      initialLessonId={initialLessonId}
      initialTab={requestedTab}
      userMobile={userMobile}
      userName={userName}
      userAvatar={userAvatar}
      userId={userId}
    />
  );
}
