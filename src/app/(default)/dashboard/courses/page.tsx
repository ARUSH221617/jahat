import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function CoursesPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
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
                },
              },
            },
          },
        },
      },
    },
  });

  const coursesMap = new Map();
  for (const order of dbOrders) {
    for (const item of order.items) {
      const product = item.product;
      if (product.type === "COURSE") {
        if (product.courses && product.courses.length > 0) {
          for (const course of product.courses) {
            if (!coursesMap.has(course.id)) {
              coursesMap.set(course.id, {
                id: course.id,
                title: product.title,
                instructor: course.instructor?.name || "مدرس جهت",
                duration: course.duration,
                thumbnail: product.thumbnail || "/images/math_course_card.jpg",
                progress: 0,
                completedLessons: 0,
                lessonsCount: 12,
                lastAccessed: "به‌تازگی",
              });
            }
          }
        }
      }
    }
  }

  const courses = Array.from(coursesMap.values());

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
      <title>دوره‌های من | جهت</title>
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">دوره‌های آموزشی من</h3>
        <span className="text-xs text-slate-400 font-bold">{courses.length.toLocaleString("fa-IR")} دوره</span>
      </div>

      {courses.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {courses.map((course) => (
            <div key={course.id} className="border border-slate-100 rounded-3xl overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col justify-between h-full bg-white">
              <div className="relative aspect-video overflow-hidden bg-slate-100 shrink-0">
                <img src={course.thumbnail} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                {course.progress === 100 && (
                  <span className="absolute top-3 right-3 bg-emerald-500 text-white text-[10px] font-bold px-2 py-1 rounded-lg">تکمیل شده</span>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h4 className="font-extrabold text-sm sm:text-base text-[#004e75] leading-snug line-clamp-2">{course.title}</h4>
                  <p className="text-xs text-slate-400 font-semibold">مدرس: {course.instructor}</p>
                </div>
                <div className="space-y-3 pt-2">
                  <div className="flex justify-between items-center text-xs text-slate-400 font-semibold">
                    <span>پیشرفت دوره</span>
                    <span className="font-extrabold text-[#004e75]">{course.progress.toLocaleString("fa-IR")}٪</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${course.progress === 100 ? "bg-emerald-500" : "bg-[#219ebc]"}`} style={{ width: `${course.progress}%` }} />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold pt-1">
                    {/* TODO: Integrate dynamic Course Progress Tracker (connect to dynamic lesson logs later) */}
                    <span>جلسات: {course.completedLessons}/{course.lessonsCount}</span>
                    <span>آخرین بازدید: {course.lastAccessed}</span>
                  </div>
                  <Link href={`/courses`} className="w-full">
                    <Button className={`w-full font-bold rounded-xl text-xs py-5 mt-2 ${course.progress === 100 ? "bg-emerald-500 hover:bg-emerald-600" : "bg-[#219ebc] hover:bg-[#1a8da9]"}`}>
                      {course.progress === 100 ? "مرور مجدد مباحث" : "ادامه تماشای دوره"}
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 space-y-4">
          <BookOpen className="h-16 w-16 text-slate-200 mx-auto" />
          <h4 className="font-extrabold text-[#004e75] text-base">هنوز در دوره‌ای ثبت‌نام نکرده‌اید</h4>
          <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
            شما هنوز هیچ دوره آموزشی خریداری نکرده‌اید. با مراجعه به بخش دوره‌ها می‌توانید یادگیری را شروع کنید.
          </p>
          <Link href="/courses">
            <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-6 py-2 mt-2">
              مشاهده دوره‌ها
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
