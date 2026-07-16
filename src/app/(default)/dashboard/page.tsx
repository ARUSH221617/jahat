"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  User,
  BookOpen,
  Award,
  CreditCard,
  Settings,
  LogOut,
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  BookMarked,
  Trophy,
  Mail,
  Phone,
  Lock,
  Edit,
  ArrowRight,
  CheckCircle,
  FileText,
  AlertCircle,
  Download,
  Printer,
  ChevronDown,
  ExternalLink,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// Mock data for student dashboard fallback
const MOCK_USER = {
  name: "محمد حسینی",
  email: "m.hoseini@gmail.com",
  phone: "09123456789",
  avatar: null,
  joinDate: "مهر ۱۴۰۴",
  grade: "پایه یازدهم",
};

const MOCK_COURSES = [
  {
    id: "course-1",
    title: "آموزش جامع مهارت‌های اداری (آفیس)",
    instructor: "استاد مرتضی احمدی",
    progress: 75,
    lastAccessed: "۲ ساعت پیش",
    lessonsCount: 24,
    completedLessons: 18,
    thumbnail: "/images/math_course_card.jpg",
  },
  {
    id: "course-2",
    title: "دوره تخصصی تایپ ده‌انگشتی سریع",
    instructor: "استاد امین علوی",
    progress: 10,
    lastAccessed: "۱ روز پیش",
    lessonsCount: 16,
    completedLessons: 2,
    thumbnail: "/images/math_course_card.jpg",
  },
  {
    id: "course-3",
    title: "طراحی وب‌سایت مقدماتی با HTML و CSS",
    instructor: "استاد مریم حسینی",
    progress: 100,
    lastAccessed: "۱ هفته پیش",
    lessonsCount: 30,
    completedLessons: 30,
    thumbnail: "/images/math_course_card.jpg",
  },
];

const MOCK_PURCHASES = [
  {
    id: "order-1",
    date: "۱۵ اسفند ۱۴۰۴",
    amount: "۱,۵۰۰,۰۰۰ ریال",
    status: "موفق",
    gateway: "زرین‌پال",
    items: "دوره جامع مهارت‌های اداری",
  },
  {
    id: "order-2",
    date: "۱۰ بهمن ۱۴۰۴",
    amount: "۸۰۰,۰۰۰ ریال",
    status: "موفق",
    gateway: "ملت",
    items: "دوره تایپ ده‌انگشتی سریع",
  },
  {
    id: "order-3",
    date: "۲۵ آذر ۱۴۰۴",
    amount: "۲,۸۰۰,۰۰۰ ریال",
    status: "موفق",
    gateway: "سامان",
    items: "کتاب الکترونیکی طراحی وب + دوره وب مقدماتی",
  },
];

const MOCK_CERTIFICATES = [
  {
    id: "cert-1",
    courseTitle: "طراحی وب‌سایت مقدماتی با HTML و CSS",
    date: "۳۰ آذر ۱۴۰۴",
    grade: "عالی (۱۰۰/۱۰۰)",
    code: "JHT-CERT-9382",
  },
];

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

export default function UserDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [user, setUser] = useState(MOCK_USER);
  const [courses, setCourses] = useState(MOCK_COURSES);
  const [purchases, setPurchases] = useState<any[]>(MOCK_PURCHASES);
  const [profileForm, setProfileForm] = useState({
    name: MOCK_USER.name,
    email: MOCK_USER.email,
    phone: MOCK_USER.phone,
    newPassword: "",
    confirmPassword: "",
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [selectedCertificate, setSelectedCertificate] = useState<any>(null);
  const [copiedTrackingCode, setCopiedTrackingCode] = useState<string | null>(null);

  // Fetch real order history and purchased courses from database
  useEffect(() => {
    fetch("/api/orders")
      .then((res) => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      })
      .then((data) => {
        if (data && Array.isArray(data) && data.length > 0) {
          const mapped = data.map((order) => {
            const dateObj = new Date(order.createdAt);
            const faDate = dateObj.toLocaleDateString("fa-IR", {
              year: "numeric",
              month: "long",
              day: "numeric"
            });

            const itemsDesc = order.items && order.items.length > 0 
              ? order.items.map((item: any) => item.product?.title || "محصول جهت").join(" + ")
              : "خرید جهت";

            const statusKey = order.status?.toUpperCase?.() || "PENDING";
            const statusLabel =
              statusKey === "SUCCESS"
                ? "موفق"
                : statusKey === "PENDING"
                  ? "در انتظار"
                  : statusKey === "FAILED"
                    ? "ناموفق"
                    : "نامشخص";

            return {
              id: order.id,
              date: faDate,
              amount: `${(order.priceAfterDiscount / 10).toLocaleString("fa-IR")} تومان`,
              status: statusLabel,
              statusKey,
              gateway: "درگاه پرداخت آنلاین",
              items: itemsDesc,
              trackingCode: order.trackingCode || "-",
            };
          });
          setPurchases(mapped);
          
          // Extract all purchased course products from successful orders
          const courseProducts: any[] = [];
          data.forEach((order: any) => {
            if (order.status === "SUCCESS" && order.items) {
              order.items.forEach((item: any) => {
                if (item.product && item.product.type === "COURSE") {
                  if (!courseProducts.some(p => p.id === item.product.id)) {
                    courseProducts.push(item.product);
                  }
                }
              });
            }
          });

          if (courseProducts.length > 0) {
            const userCourses = courseProducts.map((prod, idx) => ({
              id: prod.id,
              title: prod.title,
              instructor: "مدرس جهت",
              progress: idx === 0 ? 10 : 0,
              lastAccessed: "به‌تازگی",
              lessonsCount: 12,
              completedLessons: 0,
              thumbnail: prod.thumbnail || "/images/math_course_card.jpg",
            }));
            setCourses(userCourses);
          }
        }
      })
      .catch((err) => {
        console.error("Error fetching orders:", err);
        toast.error("Failed to load dashboard data");
      });
  }, []);

  // Load user session if available
  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      })
      .then((data) => {
        if (data && data.user) {
          const u = {
            name: data.user.name || "کاربر جهت",
            email: data.user.email,
            phone: data.user.phone || "ثبت نشده",
            avatar: data.user.image || null,
            joinDate: "عضو جدید جهت",
            grade: "ثبت نشده",
          };
          setUser(u);
          setProfileForm((prev) => ({
            ...prev,
            name: u.name,
            email: u.email,
            phone: u.phone,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleCopyTrackingCode = async (code: string) => {
    if (!code || code === "-") return;

    try {
      await navigator.clipboard.writeText(code);
      setCopiedTrackingCode(code);
      setTimeout(() => setCopiedTrackingCode(null), 2000);
    } catch {
      toast.error("کپی کد پیگیری انجام نشد");
    }
  };

  const getStatusBadgeClasses = (statusKey: string) => {
    switch (statusKey) {
      case "SUCCESS":
        return "bg-emerald-50 text-emerald-600 border-emerald-100";
      case "PENDING":
        return "bg-amber-50 text-amber-600 border-amber-100";
      case "FAILED":
        return "bg-rose-50 text-rose-600 border-rose-100";
      default:
        return "bg-slate-50 text-slate-600 border-slate-100";
    }
  };

  const getStatusIcon = (statusKey: string) => {
    switch (statusKey) {
      case "SUCCESS":
        return <CheckCircle className="w-3 h-3" />;
      case "PENDING":
        return <Clock className="w-3 h-3" />;
      case "FAILED":
        return <AlertCircle className="w-3 h-3" />;
      default:
        return <CheckCircle className="w-3 h-3" />;
    }
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess(false);

    if (profileForm.newPassword && profileForm.newPassword !== profileForm.confirmPassword) {
      setProfileError("رمز عبور جدید با تاییدیه آن مطابقت ندارد.");
      return;
    }

    setIsUpdating(true);

    // Simulated update profile call
    setTimeout(() => {
      setIsUpdating(false);
      setProfileSuccess(true);
      setUser((prev) => ({
        ...prev,
        name: profileForm.name,
        email: profileForm.email,
        phone: profileForm.phone,
      }));
    }, 1200);
  };

  return (
    <div className="min-h-screen pt-32 pb-20 bg-linear-to-br from-slate-50 via-blue-50/20 to-indigo-50/30 font-sans" dir="rtl">
      <title>پنل کاربری | جهت</title>

      {/* Decorative Blur Blobs */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-400/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* ─── Sidebar Navigation ─── */}
          <div className="lg:col-span-1 space-y-6">
            {/* User Profile Summary Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 text-center shadow-sm">
              <div className="relative w-24 h-24 mx-auto mb-4 group">
                <div className="absolute inset-0 bg-linear-to-br from-[#004e75] to-[#219ebc] rounded-full p-1 shadow-md">
                  <div className="w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden">
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-12 h-12 text-[#004e75]" />
                    )}
                  </div>
                </div>
              </div>
              <h3 className="font-extrabold text-[#004e75] text-base leading-tight">{user.name}</h3>
              <p className="text-xs text-slate-400 font-semibold mt-1">{user.email}</p>
              <div className="mt-4 pt-4 border-t border-slate-100 flex justify-around text-center">
                <div>
                  <p className="text-sm font-extrabold text-[#004e75]">{courses.length.toLocaleString("fa-IR")}</p>
                  <p className="text-[10px] text-slate-400 font-bold">دوره‌های من</p>
                </div>
                <div className="border-r border-slate-100" />
                <div>
                  <p className="text-sm font-extrabold text-[#004e75]">{MOCK_CERTIFICATES.length.toLocaleString("fa-IR")}</p>
                  <p className="text-[10px] text-slate-400 font-bold">مدارک</p>
                </div>
              </div>
            </div>

            {/* Nav Tabs List */}
            <div className="bg-white rounded-3xl border border-slate-100 p-4 shadow-sm space-y-1">
              {[
                { id: "overview", label: "داشبورد / خلاصه", icon: User },
                { id: "courses", label: "دوره‌های آموزشی من", icon: BookOpen },
                { id: "certificates", label: "گواهی‌نامه‌ها / مدارک", icon: Award },
                { id: "orders", label: "تاریخچه سفارشات", icon: CreditCard },
                { id: "settings", label: "تنظیمات پروفایل", icon: Settings },
              ].map((tab) => {
                const TabIcon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSelectedCertificate(null);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all ${
                      isActive
                        ? "bg-[#219ebc]/5 text-[#219ebc] border-r-4 border-[#219ebc] rounded-r-none"
                        : "text-slate-600 hover:bg-slate-50 hover:text-[#004e75]"
                    }`}
                  >
                    <TabIcon className={`h-4.5 w-4.5 shrink-0 ${isActive ? "text-[#219ebc]" : "text-slate-400"}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
              
              <button
                onClick={() => window.location.href = "/api/auth/signout"}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-bold text-red-500 hover:bg-red-50 transition-all"
              >
                <LogOut className="h-4.5 w-4.5 shrink-0 text-red-400" />
                <span>خروج از حساب</span>
              </button>
            </div>
          </div>

          {/* ─── Content Area ─── */}
          <div className="lg:col-span-3 space-y-6">
            
            {/* Tab: Overview */}
            {activeTab === "overview" && (
              <div className="space-y-6 animate-fade-in">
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

                {/* Dashboard Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: "دوره‌های فعال", val: courses.filter(c => c.progress < 100).length, icon: BookMarked, color: "text-[#219ebc]", bg: "bg-cyan-50" },
                     { label: "دوره‌های تکمیل شده", val: courses.filter(c => c.progress === 100).length, icon: Trophy, color: "text-emerald-600", bg: "bg-emerald-50" },
                    { label: "گواهی‌نامه‌های دریافتی", val: MOCK_CERTIFICATES.length, icon: Award, color: "text-violet-600", bg: "bg-violet-50" },
                    { label: "مجموع تراکنش‌ها", val: purchases.length, icon: CreditCard, color: "text-amber-600", bg: "bg-amber-50" },
                  ].map((stat, i) => (
                    <div key={i} className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${stat.bg}`}>
                        <stat.icon className={`h-6 w-6 ${stat.color}`} />
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 font-bold">{stat.label}</p>
                        <p className="text-lg font-extrabold text-[#004e75] mt-0.5">{stat.val.toLocaleString("fa-IR")}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* In Progress Courses */}
                <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-[#004e75] text-base">ادامه یادگیری</h3>
                    <button onClick={() => setActiveTab("courses")} className="text-xs font-bold text-[#219ebc] hover:underline decoration-accent decoration-2 underline-offset-4 flex items-center gap-1">
                      مشاهده همه
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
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
                          <Link href={`/courses`}>
                            <Button size="sm" className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4">
                              ادامه
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Classes / Calendar Widget */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {/* Live workshops */}
                  <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                      <Clock className="w-4.5 h-4.5 text-[#219ebc]" />
                      <h3 className="font-extrabold text-[#004e75] text-sm sm:text-base">کلاس‌های زنده بعدی</h3>
                    </div>
                    <div className="space-y-3">
                      {MOCK_LIVE_CLASSES.map((live) => (
                        <div key={live.id} className="p-3.5 rounded-2xl border border-dashed border-slate-200 flex items-center justify-between gap-3">
                          <div>
                            <h4 className="font-extrabold text-xs text-[#004e75]">{live.title}</h4>
                            <p className="text-[10px] text-[#219ebc] font-bold mt-1">{live.date}</p>
                          </div>
                          <Button size="sm" variant="outline" className="border border-[#219ebc] text-[#219ebc] hover:bg-cyan-50 text-[10px] font-bold rounded-lg px-2.5 h-8">
                            ورود به کلاس
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick Notice board */}
                  <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                      <FileText className="w-4.5 h-4.5 text-[#219ebc]" />
                      <h3 className="font-extrabold text-[#004e75] text-sm sm:text-base">پیام‌ها و اطلاعیه‌ها</h3>
                    </div>
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-100 text-amber-800 space-y-1">
                        <p className="font-bold text-xs">دریافت کارت مهارت آزمون ICDL</p>
                        <p className="text-[10px] text-amber-700 leading-relaxed">
                          دانش‌آموزانی که ثبت‌نام دوره هفتگانه را تکمیل کرده‌اند، جهت دریافت کارت آزمون به واحد آموزش پیام دهند.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Courses List */}
            {activeTab === "courses" && (
              <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6 animate-fade-in">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">دوره‌های آموزشی من</h3>
                  <span className="text-xs text-slate-400 font-bold">{courses.length.toLocaleString("fa-IR")} دوره</span>
                </div>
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
                            <span>جلسات: {course.completedLessons}/{course.lessonsCount}</span>
                            <span>آخرین بازدید: {course.lastAccessed}</span>
                          </div>
                          <Button className={`w-full font-bold rounded-xl text-xs py-5 mt-2 ${course.progress === 100 ? "bg-emerald-500 hover:bg-emerald-600" : "bg-[#219ebc] hover:bg-[#1a8da9]"}`}>
                            {course.progress === 100 ? "مرور مجدد مباحث" : "ادامه تماشای دوره"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab: Certificates */}
            {activeTab === "certificates" && (
              <div className="space-y-6 animate-fade-in">
                {selectedCertificate ? (
                  /* ─── Visual Certificate Display ─── */
                  <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
                    <button onClick={() => setSelectedCertificate(null)} className="flex items-center gap-1 text-xs text-[#219ebc] font-bold hover:underline decoration-accent decoration-2 underline-offset-4">
                      <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                      بازگشت به لیست گواهی‌نامه‌ها
                    </button>
                    
                    {/* Visual Certificate Frame */}
                    <div className="relative border-8 border-double border-slate-300 p-8 sm:p-12 text-center bg-radial-gradient from-white to-slate-50 max-w-2xl mx-auto rounded-xl shadow-md overflow-hidden">
                      {/* Institutional Header */}
                      <div className="space-y-1 mb-6 sm:mb-8">
                        <h4 className="font-black text-xl sm:text-2xl text-[#004e75] tracking-wide">مؤسسه آموزشی جهت</h4>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Jahat Educational Institute</p>
                        <div className="h-0.5 w-32 bg-linear-to-l from-[#219ebc] to-[#004e75] mx-auto rounded-full mt-2" />
                      </div>

                      {/* Certificate Text */}
                      <div className="space-y-4">
                        <p className="text-xs text-slate-400 font-bold">گواهی‌نامه رسمی پایان دوره آموزشی</p>
                        <p className="text-sm text-slate-600 font-bold">بدینوسیله گواهی می‌شود که دانش‌آموز گرامی</p>
                        <h3 className="font-extrabold text-lg sm:text-2xl text-[#219ebc] tracking-wide">{user.name}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed max-w-lg mx-auto">
                          دوره آموزشی تخصصی و کارگاهی <span className="font-bold text-[#004e75]">«{selectedCertificate.courseTitle}»</span> را با موفقیت سپری نموده و ارزیابی نهایی دوره را با رتبه <span className="font-bold text-[#004e75]">{selectedCertificate.grade}</span> به پایان رسانده است.
                        </p>
                      </div>

                      {/* Signatures & Badges */}
                      <div className="mt-8 sm:mt-12 flex justify-between items-end">
                        <div className="text-right text-[10px] text-slate-400 font-bold space-y-1">
                          <p>تاریخ صدور: {selectedCertificate.date}</p>
                          <p>شناسه گواهی: {selectedCertificate.code}</p>
                        </div>
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-slate-200 bg-white flex items-center justify-center shadow-inner relative">
                          <Award className="h-8 w-8 sm:h-10 sm:w-10 text-[#219ebc]" />
                          <span className="absolute text-[8px] font-bold text-slate-400 bottom-1">JAHAT</span>
                        </div>
                        <div className="text-left text-[10px] text-slate-400 font-bold space-y-1">
                          <p className="font-extrabold text-[#004e75]">مهر و امضای ریاست</p>
                          <div className="w-16 h-8 border border-slate-100 rounded bg-slate-50/50 flex items-center justify-center">
                            <span className="font-serif italic text-slate-300">مهر مؤسسه</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-center gap-3">
                      <Button onClick={() => window.print()} variant="outline" className="border-2 border-slate-200 font-bold text-xs rounded-xl px-5">
                        <Printer className="w-4 h-4 me-1.5" />
                        چاپ مستقیم گواهی
                      </Button>
                      <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold text-xs rounded-xl px-5">
                        <Download className="w-4 h-4 me-1.5" />
                        دانلود نسخه PDF
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* ─── Certificates List ─── */
                  <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
                    <div className="pb-3 border-b border-slate-100">
                      <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">گواهی‌نامه‌ها و مدارک من</h3>
                    </div>
                    {MOCK_CERTIFICATES.length > 0 ? (
                      <div className="space-y-4">
                        {MOCK_CERTIFICATES.map((cert) => (
                          <div key={cert.id} className="p-4 rounded-2xl border border-slate-100 hover:border-[#219ebc]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-xl bg-violet-50 flex items-center justify-center shrink-0">
                                <Award className="h-6 w-6 text-violet-600" />
                              </div>
                              <div>
                                <h4 className="font-extrabold text-sm text-[#004e75]">{cert.courseTitle}</h4>
                                <p className="text-[11px] text-slate-400 font-bold mt-1">شناسه: {cert.code} • تاریخ: {cert.date}</p>
                              </div>
                            </div>
                            <Button onClick={() => setSelectedCertificate(cert)} size="sm" className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4">
                              <ExternalLink className="w-4 h-4 me-1.5" />
                              مشاهده گواهی
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12 space-y-4">
                        <Award className="h-16 w-16 text-slate-200 mx-auto" />
                        <h4 className="font-extrabold text-[#004e75] text-base">هنوز گواهی دریافت نکرده‌اید</h4>
                        <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
                          پس از تکمیل موفقیت‌آمیز دوره‌ها و شرکت در ارزشیابی نهایی، گواهی رسمی شما در این قسمت صادر می‌شود.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab: Purchase History */}
            {activeTab === "orders" && (
              <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6 animate-fade-in">
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">تاریخچه سفارشات و تراکنش‌ها</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold">
                        <th className="py-3 px-4">توضیحات سفارش</th>
                        <th className="py-3 px-4">تاریخ تراکنش</th>
                        <th className="py-3 px-4">مبلغ پرداختی</th>
                        <th className="py-3 px-4">درگاه بانکی</th>
                        <th className="py-3 px-4">کد پیگیری</th>
                        <th className="py-3 px-4">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody className="font-medium text-slate-700">
                      {purchases.map((order) => (
                        <tr key={order.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <td className="py-4 px-4 font-bold text-[#004e75]">{order.items}</td>
                          <td className="py-4 px-4 text-slate-400 font-bold">{order.date}</td>
                          <td className="py-4 px-4 font-extrabold">{order.amount}</td>
                          <td className="py-4 px-4 text-slate-400 font-bold">{order.gateway}</td>
                          <td className="py-4 px-4">
                            {order.trackingCode && order.trackingCode !== "-" ? (
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-700">
                                  {order.trackingCode}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyTrackingCode(order.trackingCode)}
                                  className="rounded-full border border-slate-200 p-1.5 text-slate-500 transition hover:border-[#219ebc] hover:text-[#219ebc]"
                                  aria-label="Copy tracking code"
                                >
                                  {copiedTrackingCode === order.trackingCode ? (
                                    <CheckCircle className="h-3.5 w-3.5" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${getStatusBadgeClasses(order.statusKey || "PENDING")}`}>
                              {getStatusIcon(order.statusKey || "PENDING")}
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab: Settings */}
            {activeTab === "settings" && (
              <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6 animate-fade-in">
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">تنظیمات پروفایل کاربری</h3>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-6">
                  {profileSuccess && (
                    <div className="bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-2xl p-4 flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 shrink-0" />
                      <p className="text-xs font-bold">پروفایل کاربری شما با موفقیت بروزرسانی شد.</p>
                    </div>
                  )}

                  {profileError && (
                    <div className="bg-red-50 text-red-700 border border-red-100 rounded-2xl p-4 flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 shrink-0" />
                      <p className="text-xs font-bold">{profileError}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600">نام و نام خانوادگی</label>
                      <input
                        type="text"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600">شماره موبایل</label>
                      <input
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">آدرس ایمیل</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
                      dir="ltr"
                    />
                  </div>

                  {/* Change password details */}
                  <div className="pt-4 border-t border-slate-100 space-y-4">
                    <h4 className="font-extrabold text-sm text-[#004e75]">تغییر رمز عبور (در صورت تمایل)</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600">رمز عبور جدید</label>
                        <input
                          type="password"
                          placeholder="حداقل ۶ کاراکتر"
                          value={profileForm.newPassword}
                          onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                          className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
                          dir="ltr"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600">تایید رمز عبور جدید</label>
                        <input
                          type="password"
                          placeholder="تکرار رمز عبور جدید"
                          value={profileForm.confirmPassword}
                          onChange={(e) => setProfileForm({ ...profileForm, confirmPassword: e.target.value })}
                          className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
                          dir="ltr"
                        />
                      </div>
                    </div>
                  </div>

                  <Button type="submit" disabled={isUpdating} className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-extrabold px-6 py-5 rounded-xl transition-all">
                    {isUpdating ? "در حال ثبت تغییرات..." : "ثبت و بروزرسانی تغییرات"}
                  </Button>
                </form>
              </div>
            )}

          </div>

        </div>
      </div>
    </div>
  );
}
