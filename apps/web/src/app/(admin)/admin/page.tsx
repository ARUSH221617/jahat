'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/admin/button';
import {
  GraduationCap,
  Users,
  Mail,
  Award,
  BookOpen,
  Headphones,
  Tag,
  Sparkles,
  UserPlus,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';

interface DashboardData {
  stats: {
    totalUsers: number;
    totalCourses: number;
    totalCertificates: number;
    totalBooks?: number;
    totalPodcasts?: number;
  };
  recent: {
    users: Array<{
      id: string;
      name: string;
      mobile: string;
      createdAt: string;
    }>;
    courses: Array<{
      id: string;
      title: string;
      instructor: {
        name: string;
      };
      createdAt: string;
    }>;
  };
}

export default function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await fetch('/api/admin/dashboard');
        if (!response.ok) {
          throw new Error('خطا در دریافت اطلاعات داشبورد');
        }
        const data = await response.json();
        setDashboardData(data);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        toast.error('بارگذاری داده‌های داشبورد با خطا مواجه شد');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-8 shadow-xs animate-pulse">
          <div className="h-6 w-48 bg-muted rounded-full mb-3" />
          <div className="h-8 w-64 bg-muted rounded-lg mb-2" />
          <div className="h-4 w-96 bg-muted rounded" />
        </div>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#0381fe]"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* One UI Hero Header */}
      <div className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 md:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              سامانه مدیریت جهت
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground">
              خوش‌آمدید به مرکز مدیریت
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground max-w-xl leading-relaxed">
              خلاصه وضعیت، آمار کلیدی و دسترسی سریع متمرکز بر لمس به بخش‌های مختلف سامانه.
            </p>
          </div>
          <div className="flex gap-2.5 shrink-0 flex-wrap">
            <Button asChild className="px-5 py-2.5 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2">
              <Link href="/admin/planner">
                <Sparkles className="w-4 h-4" />
                <span>پلنر محتوا</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Analytics Stats Cards - One UI Squircle Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="rounded-[28px] bg-card border border-border/80 p-5 shadow-xs hover:shadow-md transition duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">کل کاربران</span>
            <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-foreground">{dashboardData?.stats.totalUsers || 0}</div>
            <span className="inline-block mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#0381fe]/10 text-[#0381fe]">
              کاربران فعال
            </span>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/80 p-5 shadow-xs hover:shadow-md transition duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">دوره‌ها</span>
            <div className="p-2.5 rounded-[18px] bg-[#00c9a7]/10 text-[#00c9a7]">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-foreground">{dashboardData?.stats.totalCourses || 0}</div>
            <span className="inline-block mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7]">
              دوره‌های فعال
            </span>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/80 p-5 shadow-xs hover:shadow-md transition duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">کتاب‌ها</span>
            <div className="p-2.5 rounded-[18px] bg-[#00c9a7]/10 text-[#00c9a7]">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-foreground">{dashboardData?.stats.totalBooks || 0}</div>
            <span className="inline-block mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7]">
              کتاب الکترونیکی
            </span>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/80 p-5 shadow-xs hover:shadow-md transition duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">پادکست‌ها</span>
            <div className="p-2.5 rounded-[18px] bg-[#7122fa]/10 text-[#7122fa]">
              <Headphones className="h-5 w-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-foreground">{dashboardData?.stats.totalPodcasts || 0}</div>
            <span className="inline-block mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#7122fa]/10 text-[#7122fa]">
              اپیزود صوتی
            </span>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/80 p-5 shadow-xs hover:shadow-md transition duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">گواهی‌ها</span>
            <div className="p-2.5 rounded-[18px] bg-[#ffa100]/10 text-[#ffa100]">
              <Award className="h-5 w-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-foreground">{dashboardData?.stats.totalCertificates || 0}</div>
            <span className="inline-block mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#ffa100]/10 text-[#ffa100]">
              صادر شده
            </span>
          </div>
        </div>
      </div>

      {/* Recent Activity Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Users */}
        <div className="rounded-[28px] bg-card border border-border/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border/40 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">آخرین کاربران ثبت‌نامی</h3>
                <p className="text-xs text-muted-foreground">کاربران تازه پیوسته به سامانه</p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-muted text-foreground border border-border/60">
              جدیدترین
            </span>
          </div>
          <div className="space-y-3">
            {dashboardData?.recent.users && dashboardData.recent.users.length > 0 ? (
              dashboardData.recent.users.map((user) => (
                <div key={user.id} className="flex items-center justify-between p-3 rounded-[18px] bg-muted/30 border border-border/40 text-xs">
                  <div>
                    <p className="font-bold text-foreground">{user.name || user.mobile}</p>
                    <p className="text-muted-foreground mt-0.5 font-mono dir-ltr text-right">{user.mobile}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-mono">
                    {new Date(user.createdAt).toLocaleDateString('fa-IR')}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground py-4 text-center">کاربر جدیدی ثبت نشده است</p>
            )}
          </div>
        </div>

        {/* Recent Courses */}
        <div className="rounded-[28px] bg-card border border-border/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border/40 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-[18px] bg-[#00c9a7]/10 text-[#00c9a7]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">جدیدترین دوره‌های ایجاد شده</h3>
                <p className="text-xs text-muted-foreground">آخرین دوره‌های آموزشی در پلتفرم</p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-muted text-foreground border border-border/60">
              جدیدترین
            </span>
          </div>
          <div className="space-y-3">
            {dashboardData?.recent.courses && dashboardData.recent.courses.length > 0 ? (
              dashboardData.recent.courses.map((course) => (
                <div key={course.id} className="flex items-center justify-between p-3 rounded-[18px] bg-muted/30 border border-border/40 text-xs">
                  <div>
                    <p className="font-bold text-foreground">{course.title}</p>
                    <p className="text-muted-foreground mt-0.5">مدرس: {course.instructor.name}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-mono">
                    {new Date(course.createdAt).toLocaleDateString('fa-IR')}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground py-4 text-center">دوره‌ای یافت نشد</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-[28px] bg-card border border-border/80 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-foreground">دسترسی و عملیات سریع</h3>
          <p className="text-xs text-muted-foreground">ورود مستقیم به بخش‌های پرکاربرد پنل مدیریت</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Button variant="outline" asChild className="w-full h-auto py-4 rounded-[22px] border-border/70 hover:border-[#0381fe]/60 flex flex-col items-center gap-2 text-xs font-bold transition duration-200">
            <Link href="/admin/users">
              <div className="p-2.5 rounded-[16px] bg-[#0381fe]/10 text-[#0381fe]">
                <Users className="h-5 w-5" />
              </div>
              <span>مدیریت کاربران</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full h-auto py-4 rounded-[22px] border-border/70 hover:border-[#00c9a7]/60 flex flex-col items-center gap-2 text-xs font-bold transition duration-200">
            <Link href="/admin/courses">
              <div className="p-2.5 rounded-[16px] bg-[#00c9a7]/10 text-[#00c9a7]">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span>مدیریت دوره‌ها</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full h-auto py-4 rounded-[22px] border-border/70 hover:border-[#00c9a7]/60 flex flex-col items-center gap-2 text-xs font-bold transition duration-200">
            <Link href="/admin/books">
              <div className="p-2.5 rounded-[16px] bg-[#00c9a7]/10 text-[#00c9a7]">
                <BookOpen className="h-5 w-5" />
              </div>
              <span>مدیریت کتاب‌ها</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full h-auto py-4 rounded-[22px] border-border/70 hover:border-[#7122fa]/60 flex flex-col items-center gap-2 text-xs font-bold transition duration-200">
            <Link href="/admin/podcasts">
              <div className="p-2.5 rounded-[16px] bg-[#7122fa]/10 text-[#7122fa]">
                <Headphones className="h-5 w-5" />
              </div>
              <span>مدیریت پادکست‌ها</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full h-auto py-4 rounded-[22px] border-border/70 hover:border-[#7122fa]/60 flex flex-col items-center gap-2 text-xs font-bold transition duration-200">
            <Link href="/admin/content-categories">
              <div className="p-2.5 rounded-[16px] bg-[#7122fa]/10 text-[#7122fa]">
                <Tag className="h-5 w-5" />
              </div>
              <span>دسته‌بندی‌ها</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full h-auto py-4 rounded-[22px] border-border/70 hover:border-[#ff647c]/60 flex flex-col items-center gap-2 text-xs font-bold transition duration-200">
            <Link href="/admin/contacts">
              <div className="p-2.5 rounded-[16px] bg-[#ff647c]/10 text-[#ff647c]">
                <Mail className="h-5 w-5" />
              </div>
              <span>پیام‌های تماس</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
