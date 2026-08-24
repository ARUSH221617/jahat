import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen, Trophy, Award, CreditCard, BookMarked, Clock, FileText, ChevronLeft, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

const MOCK_LIVE_CLASSES = [
  {
    id: "live-1",
    title: "کارگاه عملی اکسل ویژه بازار کار",
    date: "فردا، ساعت ۱۸:۰۰",
    instructor: "استاد مرتضی احمدی",
    link: "#",
  },
  {
    id: "live-2",
    title: "رفع اشکال پروژه‌های طراحی وب",
    date: "دوشنبه، ساعت ۱۹:۳۰",
    instructor: "استاد مریم حسینی",
    link: "#",
  },
];

export default async function OverviewPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }

  const userExists = await db.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!userExists) {
    redirect("/api/auth/signout");
  }

  // Fetch courses directly from DB on the server
  const dbOrders = await db.order.findMany({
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
                  instructor: {
                    select: {
                      name: true,
                    },
                  },
                  chapters: {
                    include: {
                      lessons: {
                        select: {
                          id: true,
                        },
                      },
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

  // Extract all course IDs and their lesson IDs
  const courseLessonsMap = new Map<string, string[]>();
  for (const order of dbOrders) {
    for (const item of order.items) {
      const product = item.product;
      if (product.type === "COURSE" && product.courses) {
        for (const course of product.courses) {
          if (!courseLessonsMap.has(course.id)) {
            const lessonIds = course.chapters?.flatMap((ch) => ch.lessons.map((l) => l.id)) || [];
            courseLessonsMap.set(course.id, lessonIds);
          }
        }
      }
    }
  }

  const allPurchasedLessonIds = Array.from(courseLessonsMap.values()).flat();

  // Fetch user progress for these lessons
  const userProgressList = allPurchasedLessonIds.length > 0
    ? await db.lessonProgress.findMany({
        where: {
          userId,
          lessonId: { in: allPurchasedLessonIds },
        },
        select: {
          lessonId: true,
          completed: true,
        },
      })
    : [];

  const completedLessonIds = new Set(
    userProgressList.filter((p) => p.completed).map((p) => p.lessonId)
  );

  const coursesMap = new Map();
  for (const order of dbOrders) {
    for (const item of order.items) {
      const product = item.product;
      if (product.type === "COURSE") {
        if (product.courses && product.courses.length > 0) {
          for (const course of product.courses) {
            if (!coursesMap.has(course.id)) {
              const lessonIds = courseLessonsMap.get(course.id) || [];
              const totalLessons = lessonIds.length;
              const completedCount = lessonIds.filter((id) => completedLessonIds.has(id)).length;
              const progress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

              coursesMap.set(course.id, {
                id: course.id,
                slug: product.slug || course.id,
                title: product.title,
                instructor: course.instructor?.name || "مدرس جهت",
                duration: course.duration,
                thumbnail: product.thumbnail || "/images/math_course_card.jpg",
                progress,
                completedLessons: completedCount,
                lessonsCount: totalLessons,
                lastAccessed: "به‌تازگی",
              });
            }
          }
        }
      }
    }
  }

  const courses = Array.from(coursesMap.values());
  const activeCoursesCount = courses.filter((c) => c.progress < 100).length;
  const completedCoursesCount = courses.filter((c) => c.progress === 100).length;

  // Fetch certificates count directly from DB
  const certsCount = await db.certificate.count({
    where: { userId, status: "valid" },
  });

  // Fetch orders count directly from DB
  const purchasesCount = await db.order.count({
    where: { userId },
  });

  // Fetch latest 3 notifications directly from DB
  const notifications = await db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 3,
  });

  return (
    <div className="space-y-6">
      <title>پنل کاربری | خلاصه</title>
      
      {/* Dashboard Intro Banner */}
      <div className="bg-linear-to-l from-[#004e75] to-[#219ebc] rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg shadow-[#004e75]/15">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10 space-y-2">
          <h2 className="text-xl sm:text-2xl font-extrabold">به پنل آموزشی جهت خوش آمدید!</h2>
          <p className="text-xs sm:text-sm text-cyan-50 font-medium max-w-xl leading-relaxed">
            مسیر یادگیری خود را ادامه دهید و با کسب مهارت‌های نوین، خود را برای بازار کار واقعی آماده کنید.
          </p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "دوره‌های فعال", val: activeCoursesCount, icon: BookMarked, color: "text-[#219ebc]", bg: "bg-cyan-50" },
          { label: "دوره‌های تکمیل شده", val: completedCoursesCount, icon: Trophy, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "گواهی‌نامه‌های دریافتی", val: certsCount, icon: Award, color: "text-violet-600", bg: "bg-violet-50" },
          { label: "مجموع تراکنش‌ها", val: purchasesCount, icon: CreditCard, color: "text-amber-600", bg: "bg-amber-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${stat.bg}`}>
              <stat.icon className={`h-6 w-6 ${stat.color}`} />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-bold">{stat.label}</p>
              <p className="text-lg font-extrabold text-[#004e75] mt-0.5">
                {stat.val.toLocaleString("fa-IR")}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* In Progress Courses */}
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-extrabold text-[#004e75] text-base">ادامه یادگیری</h3>
          <Link href="/dashboard/courses" className="text-xs font-bold text-[#219ebc] hover:underline decoration-accent decoration-2 underline-offset-4 flex items-center gap-1">
            مشاهده همه
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="space-y-4">
          {courses.slice(0, 2).map((course) => (
            <div key={course.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl border border-slate-50 bg-slate-50/30 hover:bg-slate-50 transition-all">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-100 shrink-0">
                  <img src={course.thumbnail} alt="" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-[#004e75] leading-snug">{course.title}</h4>
                  <p className="text-xs text-slate-400 font-semibold mt-1">مدرس: {course.instructor}</p>
                </div>
              </div>
              <div className="w-full sm:w-auto flex items-center gap-5 justify-between">
                <div className="text-right flex-1 sm:flex-initial">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
                    <span>پیشرفت</span>
                    <span>{course.progress.toLocaleString("fa-IR")}٪</span>
                  </div>
                  <div className="w-32 h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full bg-[#219ebc] rounded-full" style={{ width: `${course.progress}%` }} />
                  </div>
                </div>
                <Link href={`/dashboard/learn/${encodeURIComponent(course.slug)}`}>
                  <Button size="sm" className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4">
                    ادامه
                  </Button>
                </Link>
              </div>
            </div>
          ))}
          {courses.length === 0 && (
            <div className="text-center py-6">
              <BookOpen className="h-10 w-10 text-slate-200 mx-auto mb-2" />
              <p className="text-xs text-slate-400 font-semibold">شما هنوز در هیچ دوره‌ای ثبت‌نام نکرده‌اید.</p>
              <Link href="/courses">
                <Button size="sm" className="mt-3 bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4">
                  مشاهده دوره‌ها
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Live Classes & Notice Widget */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Clock className="w-4.5 h-4.5 text-[#219ebc]" />
            <h3 className="font-extrabold text-[#004e75] text-sm sm:text-base">کلاس‌های زنده بعدی</h3>
          </div>
          <div className="space-y-3">
            {/* TODO: Integrate dynamic Live Classes system (fetch live workshops from database later) */}
            {MOCK_LIVE_CLASSES.map((live) => (
              <div key={live.id} className="p-3.5 rounded-2xl border border-dashed border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-extrabold text-xs text-[#004e75]">{live.title}</h4>
                  <p className="text-[10px] text-[#219ebc] font-bold mt-1">{live.date}</p>
                </div>
                <Button variant="cyanOutline" className="text-xs h-9">
                  ورود به کلاس
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Bell className="w-4.5 h-4.5 text-[#219ebc]" />
              <h3 className="font-extrabold text-[#004e75] text-sm sm:text-base">پیام‌ها و اطلاعیه‌ها</h3>
            </div>
            <Link href="/dashboard/notifications" className="text-xs font-bold text-[#219ebc] hover:underline decoration-accent decoration-2 underline-offset-4 flex items-center gap-1">
              مشاهده همه
              <ChevronLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {notifications.length > 0 ? (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3.5 rounded-2xl border transition-all text-right ${
                    !notif.read
                      ? "bg-[#219ebc]/5 border-[#219ebc]/10 text-[#004e75]"
                      : "bg-slate-50/50 border-slate-100 text-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-xs">{notif.title}</p>
                    <span className="text-[9px] text-slate-400">
                      {new Date(notif.createdAt).toLocaleDateString("fa-IR")}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed mt-1 font-medium">
                    {notif.body}
                  </p>
                  {notif.url && (
                    <Link
                      href={notif.url}
                      className="text-[10px] text-[#219ebc] font-bold hover:underline mt-1.5 inline-block"
                    >
                      مشاهده جزئیات
                    </Link>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-slate-400">
                <p className="text-xs">هیچ پیام یا اطلاعیه‌ای دریافت نشده است.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
