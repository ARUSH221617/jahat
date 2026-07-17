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
} from "lucide-react";

export default function DashboardNav() {
  const pathname = usePathname();

  const navItems = [
    { href: "/dashboard", label: "داشبورد / خلاصه", icon: User },
    { href: "/dashboard/courses", label: "دوره‌های آموزشی من", icon: BookOpen },
    { href: "/dashboard/certificates", label: "گواهی‌نامه‌ها / مدارک", icon: Award },
    { href: "/dashboard/orders", label: "تاریخچه سفارشات", icon: CreditCard },
    { href: "/dashboard/notifications", label: "پیام‌ها و اطلاعیه‌ها", icon: Bell },
    { href: "/dashboard/settings", label: "تنظیمات پروفایل", icon: Settings },
  ];

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-sm space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;
        return (
          <Link key={item.href} href={item.href}>
            <div
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-[#219ebc]/5 text-[#219ebc] border-r-4 border-[#219ebc] rounded-r-none"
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
        className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-bold text-red-500 hover:bg-red-50 transition-all"
      >
        <LogOut className="h-4.5 w-4.5 shrink-0 text-red-400" />
        <span>خروج از حساب</span>
      </button>
    </div>
  );
}
