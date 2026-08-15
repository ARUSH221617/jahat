import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Image from "next/image";
import { db } from "@/lib/db";
import { User as UserIcon } from "lucide-react";
import DashboardNav from "./dashboard-nav";
import { DashboardFooter } from "@/components/dashboard-footer";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const userId = session?.user?.id;

  // Load user data directly from the DB on the server
  const user = userId
    ? await db.user.findUnique({
        where: { id: userId },
        select: {
          name: true,
          mobile: true,
          avatar: true,
        },
      })
    : null;

  if (userId && !user) {
    redirect("/api/auth/signout");
  }

  // Load counts directly from DB on the server
  const certsCount = userId
    ? await db.certificate.count({
        where: { userId, status: "valid" },
      })
    : 0;

  // Calculate unique purchased courses count on the server
  const orders = userId
    ? await db.order.findMany({
        where: { userId, status: "SUCCESS" },
        include: {
          items: {
            include: {
              product: {
                include: {
                  courses: true,
                },
              },
            },
          },
        },
      })
    : [];

  const courseIds = new Set<string>();
  for (const order of orders) {
    for (const item of order.items) {
      if (item.product.type === "COURSE" && item.product.courses) {
        for (const course of item.product.courses) {
          courseIds.add(course.id);
        }
      }
    }
  }
  const coursesCount = courseIds.size;

  return (
    <div
      className="min-h-screen pt-32 pb-20 bg-linear-to-br from-slate-50 via-blue-50/20 to-indigo-50/30 font-sans"
      dir="rtl"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar Navigation */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row lg:flex-col items-center justify-between gap-4 text-center sm:text-right lg:text-center">
              <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4 sm:w-auto lg:w-full">
                <div className="relative w-16 h-16 lg:w-24 lg:h-24 shrink-0 group">
                  <div className="absolute inset-0 bg-linear-to-br from-[#004e75] to-[#219ebc] rounded-full p-0.5 lg:p-1 shadow-md">
                    <div className="w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden">
                      {user?.avatar ? (
                        <Image src={user.avatar} alt={user.name || "کاربر"} width={96} height={96} className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon className="w-8 h-8 lg:w-12 lg:h-12 text-[#004e75]" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-center sm:text-right lg:text-center">
                  <h3 className="font-extrabold text-[#004e75] text-sm lg:text-base leading-tight">
                    {user?.name || "کاربر جهت"}
                  </h3>
                  <p className="text-[11px] lg:text-xs text-slate-400 font-semibold mt-1">
                    {user?.mobile || "ثبت نشده"}
                  </p>
                </div>
              </div>

              <div className="pt-4 sm:pt-0 lg:pt-4 border-t sm:border-t-0 sm:border-r lg:border-r-0 lg:border-t border-slate-100 flex flex-row w-full sm:w-auto lg:w-full justify-around text-center gap-6 sm:gap-0 pr-0 sm:pr-4 lg:pr-0 shrink-0">
                <div className="min-w-16">
                  <p className="text-sm font-extrabold text-[#004e75] min-h-5">
                    {coursesCount.toLocaleString("fa-IR")}
                  </p>
                  <p className="text-[10px] text-slate-400 font-bold">
                    دوره‌های من
                  </p>
                </div>
                <div className="hidden lg:block border-r border-slate-100" />
                <div className="min-w-16">
                  <p className="text-sm font-extrabold text-[#004e75] min-h-5">
                    {certsCount.toLocaleString("fa-IR")}
                  </p>
                  <p className="text-[10px] text-slate-400 font-bold">مدارک</p>
                </div>
              </div>
            </div>

            <DashboardNav />
          </div>

          {/* Children Pages */}
          <div className="lg:col-span-3 flex flex-col justify-between min-h-125">
            <div className="flex-1">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
