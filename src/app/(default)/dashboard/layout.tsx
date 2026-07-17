import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { User as UserIcon } from "lucide-react";
import DashboardNav from "./dashboard-nav";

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
        },
      })
    : null;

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
    <div className="min-h-screen pt-32 pb-20 bg-linear-to-br from-slate-50 via-blue-50/20 to-indigo-50/30 font-sans" dir="rtl">
      {/* Decorative Blur Blobs */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar Navigation */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-100 p-6 text-center shadow-sm">
              <div className="relative w-24 h-24 mx-auto mb-4 group">
                <div className="absolute inset-0 bg-linear-to-br from-[#004e75] to-[#219ebc] rounded-full p-1 shadow-md">
                  <div className="w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden">
                    <UserIcon className="w-12 h-12 text-[#004e75]" />
                  </div>
                </div>
              </div>
              
              <h3 className="font-extrabold text-[#004e75] text-base leading-tight">
                {user?.name || "کاربر جهت"}
              </h3>
              <p className="text-xs text-slate-400 font-semibold mt-1">
                {user?.mobile || "ثبت نشده"}
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100 flex justify-around text-center">
                <div>
                  <p className="text-sm font-extrabold text-[#004e75] min-h-[20px]">
                    {coursesCount.toLocaleString("fa-IR")}
                  </p>
                  <p className="text-[10px] text-slate-400 font-bold">دوره‌های من</p>
                </div>
                <div className="border-r border-slate-100" />
                <div>
                  <p className="text-sm font-extrabold text-[#004e75] min-h-[20px]">
                    {certsCount.toLocaleString("fa-IR")}
                  </p>
                  <p className="text-[10px] text-slate-400 font-bold">مدارک</p>
                </div>
              </div>
            </div>

            <DashboardNav />
          </div>

          {/* Children Pages */}
          <div className="lg:col-span-3">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
