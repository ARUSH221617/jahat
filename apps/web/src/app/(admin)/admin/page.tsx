'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  GraduationCap,
  Users,
  Mail,
  Award,
  MessageCircle,
  BarChart3,
  TrendingUp,
  UserPlus,
  FileText,
  BookOpen,
  Headphones,
  Tag,
  Sparkles,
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
      <div className="p-4 md:p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">داشبورد مدیریت</h1>
          <p className="text-muted-foreground">در حال بارگذاری اطلاعات داشبورد...</p>
        </div>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">داشبورد مدیریت جهت</h1>
        <p className="text-muted-foreground mt-1">
          خلاصه وضعیت، آمار و دسترسی سریع به بخش‌های مختلف سامانه
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground">کل کاربران</CardTitle>
            <Users className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboardData?.stats.totalUsers || 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">کاربران فعال سامانه</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground">دوره‌های آموزشی</CardTitle>
            <GraduationCap className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboardData?.stats.totalCourses || 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">دوره‌های منتشر شده</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground">کتاب‌های منتشر شده</CardTitle>
            <BookOpen className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboardData?.stats.totalBooks || 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">کتاب‌های الکترونیکی</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground">پادکست‌ها</CardTitle>
            <Headphones className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboardData?.stats.totalPodcasts || 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">اپیزودهای صوتی</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground">گواهی‌های صادره</CardTitle>
            <Award className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboardData?.stats.totalCertificates || 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">گواهینامه‌های دوره‌ها</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Users */}
        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-5 w-5 text-blue-500" />
              آخرین کاربران ثبت‌نامی
            </CardTitle>
            <CardDescription className="text-xs">کاربران تازه پیوسته به سامانه</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dashboardData?.recent.users && dashboardData.recent.users.length > 0 ? (
                dashboardData.recent.users.map((user) => (
                  <div key={user.id} className="flex items-center justify-between py-2 border-b last:border-0 text-xs">
                    <div>
                      <p className="font-semibold">{user.name || user.mobile}</p>
                      <p className="text-muted-foreground mt-0.5 font-mono">{user.mobile}</p>
                    </div>
                    <span className="text-muted-foreground font-mono">
                      {new Date(user.createdAt).toLocaleDateString('fa-IR')}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">کاربر جدیدی ثبت نشده است</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Courses */}
        <Card className="bg-white dark:bg-neutral-900 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-5 w-5 text-emerald-500" />
              جدیدترین دوره‌های ایجاد شده
            </CardTitle>
            <CardDescription className="text-xs">آخرین دوره‌های آموزشی در پلتفرم</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dashboardData?.recent.courses && dashboardData.recent.courses.length > 0 ? (
                dashboardData.recent.courses.map((course) => (
                  <div key={course.id} className="flex items-center justify-between py-2 border-b last:border-0 text-xs">
                    <div>
                      <p className="font-semibold">{course.title}</p>
                      <p className="text-muted-foreground mt-0.5">مدرس: {course.instructor.name}</p>
                    </div>
                    <span className="text-muted-foreground font-mono">
                      {new Date(course.createdAt).toLocaleDateString('fa-IR')}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">دوره‌ای یافت نشد</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="bg-white dark:bg-neutral-900 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">دسترسی و عملیات سریع</CardTitle>
          <CardDescription className="text-xs">ورود مستقیم به بخش‌های پرکاربرد پنل مدیریت</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Link href="/admin/users">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2 text-xs">
                <Users className="h-5 w-5 text-blue-500" />
                <span>مدیریت کاربران</span>
              </Button>
            </Link>
            <Link href="/admin/courses">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2 text-xs">
                <GraduationCap className="h-5 w-5 text-emerald-500" />
                <span>مدیریت دوره‌ها</span>
              </Button>
            </Link>
            <Link href="/admin/books">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2 text-xs">
                <BookOpen className="h-5 w-5 text-emerald-600" />
                <span>مدیریت کتاب‌ها</span>
              </Button>
            </Link>
            <Link href="/admin/podcasts">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2 text-xs">
                <Headphones className="h-5 w-5 text-sky-500" />
                <span>مدیریت پادکست‌ها</span>
              </Button>
            </Link>
            <Link href="/admin/content-categories">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2 text-xs">
                <Tag className="h-5 w-5 text-purple-500" />
                <span>دسته‌بندی‌ها</span>
              </Button>
            </Link>
            <Link href="/admin/contacts">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2 text-xs">
                <Mail className="h-5 w-5 text-rose-500" />
                <span>پیام‌های تماس</span>
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
