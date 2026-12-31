"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  User,
  BookOpen,
  Award,
  CreditCard,
  Settings,
  LogOut,
  Bell,
  MonitorSmartphone,
} from "lucide-react";

export default function DashboardNav() {
  const pathname = usePathname();

  const navItems = [
    { href: "/learn", label: "خانه یادگیری", icon: BookOpen },
    { href: "/dashboard", label: "داشبورد / خلاصه", icon: User },
    { href: "/dashboard/courses", label: "دوره‌های آموزشی من", icon: BookOpen },
    { href: "/dashboard/certificates", label: "گواهی‌نامه‌ها / مدارک", icon: Award },
    { href: "/dashboard/orders", label: "تاریخچه سفارشات", icon: CreditCard },
    { href: "/dashboard/notifications", label: "پیام‌ها و اطلاعیه‌ها", icon: Bell },
    { href: "/dashboard/devices", label: "مدیریت دستگاه‌ها", icon: MonitorSmartphone },
    { href: "/dashboard/settings", label: "تنظیمات پروفایل", icon: Settings },
  ];

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-2 lg:p-4 shadow-sm flex lg:flex-col overflow-x-auto lg:overflow-x-visible gap-2 lg:gap-1 scrollbar-none" dir="rtl">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;
        return (
          <Link key={item.href} href={item.href} className="shrink-0">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-[#219ebc]/5 text-[#219ebc] border-b-2 lg:border-b-0 lg:border-r-4 border-[#219ebc] rounded-b-none lg:rounded-b-2xl lg:rounded-r-none"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#004e75]"
              }`}
            >
              <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? "text-[#219ebc]" : "text-slate-400"}`} />
              <span>{item.label}</span>
            </div>
          </Link>
        );
      })}

      <button
        onClick={() => signOut({ callbackUrl: "/" })}
        className="shrink-0 flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold text-red-500 hover:bg-red-50 transition-all cursor-pointer whitespace-nowrap lg:mt-2 lg:border-t lg:border-slate-100 lg:pt-4"
      >
        <LogOut className="h-4.5 w-4.5 shrink-0 text-red-400" />
        <span>خروج از حساب</span>
      </button>
    </div>
  );
}
