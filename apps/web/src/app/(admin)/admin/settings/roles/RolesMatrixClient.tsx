"use client";

import React, { useState, useMemo } from "react";
import { toast } from "sonner";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Save,
  RotateCcw,
  Search,
  Check,
  X,
  Sparkles,
  Layers,
  LayoutGrid,
  Table as TableIcon,
  FileText,
  GraduationCap,
  Users,
  Sliders,
  CheckCheck,
  XCircle,
  AlertTriangle,
  Lock,
  ArrowRight,
  ChevronLeft,
  Settings,
  Bot,
  BrainCircuit,
  Server,
  FileCheck2,
  FolderTree,
} from "lucide-react";
import Link from "next/link";
import { Switch } from "@/components/ui/admin/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/admin/alert-dialog";
import type { PermissionKey, PermissionMap } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface PermissionItem {
  key: PermissionKey;
  label: string;
  description: string;
  badge?: string;
  riskLevel?: "low" | "medium" | "high";
}

interface PermissionCategory {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  accentBg: string;
  permissions: PermissionItem[];
}

const CATEGORIES: PermissionCategory[] = [
  {
    id: "blog",
    title: "مدیریت مقالات و انتشار محتوا",
    description: "کنترل کامل چرخه حیات مقالات وبلاگ، رسانه‌ها و گردش کار بازبینی",
    icon: FileText,
    accentColor: "text-[#0381fe]",
    accentBg: "bg-[#0381fe]/10 border-[#0381fe]/20",
    permissions: [
      {
        key: "blog.create",
        label: "ایجاد و نگارش مقاله",
        description: "دسترسی به ادیتور مقالات و ایجاد پیش‌نویس یا پست جدید در وبلاگ",
        riskLevel: "low",
      },
      {
        key: "blog.edit",
        label: "ویرایش مقالات وبلاگ",
        description: "امکان تغییر متن، سرفصل‌ها، برچسب‌ها و تنظیمات مقالات موجود",
        riskLevel: "medium",
      },
      {
        key: "blog.delete",
        label: "حذف مقالات وبلاگ",
        description: "امکان حذف دائم یا انتقال مقالات وبلاگ به زباله‌دان",
        riskLevel: "high",
      },
      {
        key: "blog.needsApproval",
        label: "نیاز به تأیید مدیر (Workflow Approval)",
        description: "در صورت فعال بودن، مقالات این نقش پیش از انتشار عمومی باید به تأیید مدیر برسند",
        badge: "گردش کار",
        riskLevel: "low",
      },
      {
        key: "blog.approveActions",
        label: "تأیید یا رد مقالات نویسندگان",
        description: "اختیار بازبینی، تایید نهایی یا رد مقالات ارسالی از سوی سایر نویسندگان",
        riskLevel: "medium",
      },
      {
        key: "media.access",
        label: "دسترسی به کتابخانه رسانه‌ها",
        description: "دسترسی به فایل‌منیجر، آپلود فایل و انتخاب رسانه در بخش‌های مختلف",
        riskLevel: "low",
      },
      {
        key: "media.viewAll",
        label: "مشاهده تمام رسانه‌ها (سراسری)",
        description: "در صورت غیرفعال بودن، نویسنده فقط رسانه‌های آپلود شده توسط خودش را می‌بیند",
        riskLevel: "medium",
        badge: "جداسازی داده",
      },
      {
        key: "media.deleteDirect",
        label: "حذف مستقیم رسانه‌ها",
        description: "امکان حذف مستقیم فایل‌ها از سرور بدون نیاز به تایید مدیر",
        riskLevel: "high",
      },
      {
        key: "media.editDirect",
        label: "ویرایش و تغییر نام مستقیم رسانه‌ها",
        description: "امکان بهینه‌سازی، تغییر نام و ویرایش مستقیم فایل‌ها بدون نیاز به تایید",
        riskLevel: "medium",
      },
      {
        key: "media.requestApproval",
        label: "ثبت درخواست تغییر یا حذف رسانه",
        description: "امکان ارسال درخواست حذف یا ویرایش رسانه به صف تایید مدیران",
        badge: "گردش کار",
        riskLevel: "low",
      },
      {
        key: "media.approveActions",
        label: "تایید یا رد درخواست‌های رسانه",
        description: "اختیار بازبینی، تایید یا رد درخواست‌های حذف و ویرایش سایر کاربران",
        riskLevel: "medium",
      },
    ],
  },
  {
    id: "learning",
    title: "دوره‌ها، محصولات آموزشی و آزمون‌ها",
    description: "اختیارات مربوط به دوره‌های آموزشی، سرفصل‌ها، آزمون‌ها، کتاب‌ها و فروشگاه",
    icon: GraduationCap,
    accentColor: "text-[#00c9a7]",
    accentBg: "bg-[#00c9a7]/10 border-[#00c9a7]/20",
    permissions: [
      {
        key: "contentCategories.access",
        label: "مدیریت دسته‌بندی‌ها و ساختار موضوعی",
        description: "ایجاد و سازماندهی دسته‌های محتوایی و تگ‌های سراسری سامانه",
        riskLevel: "medium",
      },
      {
        key: "courses.access",
        label: "مدیریت دوره‌های آموزشی",
        description: "ایجاد و ویرایش دوره‌ها، سرفصل‌ها، نقشه‌های راه و ویدئوهای آموزشی",
        riskLevel: "medium",
      },
      {
        key: "exams.access",
        label: "مدیریت آزمون‌ها و تصحیح برگه",
        description: "طراحی سوالات آزمون، تنظیم امتیازها، باس‌بتل‌ها و ارزیابی پاسخنامه‌ها",
        riskLevel: "medium",
      },
      {
        key: "achievements.access",
        label: "مدیریت دستاوردها و نشان‌ها",
        description: "ایجاد، ویرایش و پاداش‌دهی نشان‌های گیمیفیکیشن و دستاوردهای دانش‌آموزان",
        riskLevel: "medium",
      },
      {
        key: "books.access",
        label: "مدیریت کتاب‌ها و جزوات",
        description: "آپلود فایل‌های PDF، تصاویر جلد و مدیریت کتاب‌های آموزشی",
        riskLevel: "low",
      },
      {
        key: "podcasts.access",
        label: "مدیریت پادکست‌ها و فایل صوتی",
        description: "ایجاد قسمت‌های پادکست، آپلود صوت و تنظیم جزئیات اپیزودها",
        riskLevel: "low",
      },
      {
        key: "products.access",
        label: "مدیریت محصولات فروشگاه",
        description: "افزودن و تغییر محصولات فیزیکی یا دانلودی و موجودی آن‌ها",
        riskLevel: "medium",
      },
      {
        key: "coupons.access",
        label: "مدیریت کدهای تخفیف",
        description: "تعریف کدهای تخفیف درصدی و ریالی و تنظیم سقف استفاده",
        riskLevel: "high",
      },
    ],
  },
  {
    id: "ai_intelligence",
    title: "مرکز هوش مصنوعی، برنامه‌ریز و عامل‌ها",
    description: "ابزارهای تولید محتوا، گردش کارهای اتوماتیک، زمان‌بندی و حافظه سیستم",
    icon: BrainCircuit,
    accentColor: "text-[#7122fa]",
    accentBg: "bg-[#7122fa]/10 border-[#7122fa]/20",
    permissions: [
      {
        key: "ai.access",
        label: "دسترسی به مرکز هوش مصنوعی (AI Studio)",
        description: "استفاده از مدل‌های هوش مصنوعی، ایجاد جریان‌های تولید و مشاهده گزارش‌ها",
        riskLevel: "low",
      },
      {
        key: "planner.access",
        label: "برنامه‌ریز و تقویم انتشار محتوا",
        description: "زمان‌بندی هوشمند پست‌ها، ایجاد صف اجرای خودکار و مشاهده تقویم محتوایی",
        riskLevel: "medium",
      },
      {
        key: "planner.flow.create",
        label: "طراحی و ایجاد جریان محتوا (Flow Creator)",
        description: "ایجاد و ترسیم زنجیره‌های محتوایی و چرخه‌های مقالات در بوم هوشمند",
        riskLevel: "medium",
      },
      {
        key: "planner.flow.delete",
        label: "حذف و پاک‌سازی زنجیره‌های محتوا",
        description: "اختیار حذف کارت‌ها یا جریان‌های محتوایی ایجادشده",
        riskLevel: "high",
      },
      {
        key: "planner.flow.execute",
        label: "ارسال و اجرای جریان در وبلاگ خودکار",
        description: "تبدیل و اجرای مستقیم زنجیره مقالات در پایپ‌لاین تولید خودکار محتوا",
        riskLevel: "high",
      },
      {
        key: "planner.flow.export",
        label: "خروجی و بارگذاری پشتیبان جریان (Export/Import)",
        description: "دانلود فایل JSON یا مارک‌داون جریان‌ها و بارگذاری فایل‌های پشتیبان",
        riskLevel: "low",
      },
      {
        key: "presets.access",
        label: "مدیریت پرامپت‌ها و پیش‌تنظیمات مدل‌ها",
        description: "مشاهده و اصلاح قالب پرامپت‌ها و ورژن‌های رفتاری عامل‌های هوشمند",
        riskLevel: "medium",
      },
      {
        key: "memory.access",
        label: "حافظه برند و گراف دانش عامل",
        description: "دسترسی به حافظه سازمانی، راهنماهای لحن و داده‌های مفهومی سامانه",
        riskLevel: "high",
      },
    ],
  },
  {
    id: "users_finance",
    title: "کاربران، تراکنش‌ها و امور مالی",
    description: "اطلاعات حساس مالی، فاکتورها و فهرست کاربران سامانه",
    icon: Users,
    accentColor: "text-[#0381fe]",
    accentBg: "bg-[#0381fe]/10 border-[#0381fe]/20",
    permissions: [
      {
        key: "transactions.access",
        label: "مشاهده تراکنش‌ها و سفارشات",
        description: "دسترسی به تاریخچه پرداخت‌های زرین‌پال، مبالغ خرید و فاکتورها",
        riskLevel: "high",
      },
      {
        key: "users.access",
        label: "مدیریت و مشاهده کاربران",
        description: "مشاهده لیست شماره تماس و مشخصات اعضا و مدیریت دسترسی‌های حساب",
        riskLevel: "high",
      },
    ],
  },
  {
    id: "system",
    title: "سیستم، پیام‌ها، پروتکل MCP و تنظیمات",
    description: "ارسال اعلان‌ها، پیام‌های دریافتی، پروتکل ارتباط عامل‌ها و پیکربندی کلان",
    icon: Sliders,
    accentColor: "text-[#ffa100]",
    accentBg: "bg-[#ffa100]/10 border-[#ffa100]/20",
    permissions: [
      {
        key: "notifications.access",
        label: "ارسال و مدیریت اعلان‌ها",
        description: "ارسال پوش نوتیفیکیشن و پیام‌های همگانی در داشبورد کاربران",
        riskLevel: "medium",
      },
      {
        key: "contacts.access",
        label: "مشاهده پیام‌های تماس با ما",
        description: "بررسی پیام‌های ارسالی از فرم تماس و درخواست‌های پشتیبانی",
        riskLevel: "low",
      },
      {
        key: "testimonials.access",
        label: "مدیریت نظرات و رضایت‌ها",
        description: "تایید، ویرایش یا رد بازخوردهای ارسالی دانشجویان در سایت",
        riskLevel: "low",
      },
      {
        key: "mcp.access",
        label: "مدیریت سرورها و پروتکل MCP",
        description: "پیکربندی سرورهای Model Context Protocol برای عامل‌های متصل به سیستم",
        riskLevel: "high",
      },
      {
        key: "settings.access",
        label: "دسترسی به تنظیمات کلان ادمین",
        description: "تنظیمات درگاه، کلیدهای API، ردیس، سرویس پیامک و فضاهای ذخیره‌سازی",
        riskLevel: "high",
      },
    ],
  },
];

const ROLES_INFO = [
  {
    id: "ADMIN",
    title: "مدیر ارشد سامانه",
    subtitle: "دسترسی نامحدود و سیستمی به تمامی امکانات",
    badge: "سیستمی",
    editable: false,
    color: "bg-[#ff647c]/5 border-[#ff647c]/20",
    accent: "text-[#ff647c]",
    accentBg: "bg-[#ff647c]/10",
  },
  {
    id: "SUPER_WRITER",
    title: "سوپر نویسنده (سردبیر)",
    subtitle: "اختیار انتشار و تایید مقالات با دسترسی‌های گسترده",
    badge: "قابل ویرایش",
    editable: true,
    color: "bg-[#0381fe]/5 border-[#0381fe]/20",
    accent: "text-[#0381fe]",
    accentBg: "bg-[#0381fe]/10",
  },
  {
    id: "WRITER",
    title: "نویسنده عادی",
    subtitle: "نگارش محتوا با امکان نظارت و تایید قبل از انتشار",
    badge: "قابل ویرایش",
    editable: true,
    color: "bg-[#00c9a7]/5 border-[#00c9a7]/20",
    accent: "text-[#00c9a7]",
    accentBg: "bg-[#00c9a7]/10",
  },
  {
    id: "AGENT",
    title: "عامل هوش مصنوعی (AI Agent)",
    subtitle: "دسترسی ابزارهای MCP و اتوماسیون‌های هوشمند به پنل",
    badge: "عامل هوشمند",
    editable: true,
    color: "bg-[#7122fa]/5 border-[#7122fa]/20",
    accent: "text-[#7122fa]",
    accentBg: "bg-[#7122fa]/10",
  },
];

interface RolesMatrixClientProps {
  initialPermissions: PermissionMap;
  defaultPermissions: PermissionMap;
}

export function RolesMatrixClient({
  initialPermissions,
  defaultPermissions,
}: RolesMatrixClientProps) {
  const [permissions, setPermissions] = useState<PermissionMap>(initialPermissions);
  const [savedPermissions, setSavedPermissions] = useState<PermissionMap>(initialPermissions);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const hasChanges = useMemo(() => {
    return JSON.stringify(permissions) !== JSON.stringify(savedPermissions);
  }, [permissions, savedPermissions]);

  const stats = useMemo(() => {
    const totalPerms = CATEGORIES.flatMap((c) => c.permissions).length;
    const calcActive = (role: string) => {
      if (role === "ADMIN") return totalPerms;
      return Object.values(permissions[role] || {}).filter(Boolean).length;
    };
    return {
      total: totalPerms,
      admin: totalPerms,
      superWriter: calcActive("SUPER_WRITER"),
      writer: calcActive("WRITER"),
      agent: calcActive("AGENT"),
    };
  }, [permissions]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return CATEGORIES.map((cat) => {
      if (selectedCategory !== "all" && cat.id !== selectedCategory) {
        return null;
      }

      const matchingPerms = cat.permissions.filter((p) => {
        if (!query) return true;
        return (
          p.label.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.key.toLowerCase().includes(query)
        );
      });

      if (matchingPerms.length === 0) return null;

      return {
        ...cat,
        permissions: matchingPerms,
      };
    }).filter(Boolean) as PermissionCategory[];
  }, [searchQuery, selectedCategory]);

  const togglePermission = (role: string, permKey: PermissionKey) => {
    setPermissions((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [permKey]: !prev[role]?.[permKey],
      },
    }));
  };

  const handleGrantAllRole = (role: string, grant: boolean) => {
    const allKeys = CATEGORIES.flatMap((c) => c.permissions).map((p) => p.key);
    const updatedRolePerms = { ...(permissions[role] || {}) };
    for (const key of allKeys) {
      updatedRolePerms[key] = grant;
    }
    setPermissions((prev) => ({
      ...prev,
      [role]: updatedRolePerms,
    }));
    const roleTitle =
      role === "SUPER_WRITER"
        ? "سوپر نویسنده"
        : role === "WRITER"
        ? "نویسنده"
        : role === "AGENT"
        ? "عامل هوش مصنوعی (Agent)"
        : role;
    toast.info(
      grant
        ? `تمامی دسترسی‌ها برای نقش ${roleTitle} فعال شد.`
        : `تمامی دسترسی‌ها برای نقش ${roleTitle} غیرفعال شد.`
    );
  };

  const handleResetToDefaults = () => {
    setPermissions(JSON.parse(JSON.stringify(defaultPermissions)));
    toast.success("ماتریس دسترسی‌ها به تنظیمات پیش‌فرض کارخانه بازنشانی شد.");
  };

  const handleDiscardChanges = () => {
    setPermissions(JSON.parse(JSON.stringify(savedPermissions)));
    toast.info("تغییرات ذخیره‌نشده لغو شد.");
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await fetch("/api/admin/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions }),
      });

      if (!response.ok) {
        throw new Error("خطا در ذخیره‌سازی اطلاعات روی سرور");
      }

      setSavedPermissions(JSON.parse(JSON.stringify(permissions)));
      toast.success("ماتریس سطوح دسترسی (RBAC) با موفقیت ذخیره شد.");
    } catch (error: any) {
      console.error("Save permissions error:", error);
      toast.error(error.message || "خطا در برقراری ارتباط با سرور");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto font-sans text-right" dir="rtl">
      {/* Breadcrumb Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <Link href="/admin/settings" className="hover:text-[#0381fe] transition flex items-center gap-1.5">
            <Settings className="w-3.5 h-3.5 text-[#0381fe]" />
            <span>تنظیمات سامانه</span>
          </Link>
          <span>/</span>
          <span className="text-foreground">ماتریس دسترسی‌ها (RBAC)</span>
        </div>

        <Link href="/admin/settings">
          <button
            type="button"
            className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به تنظیمات سامانه</span>
          </button>
        </Link>
      </div>

      {/* Samsung One UI Header / Hero Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              <Link
                href="/admin/settings"
                className="hover:underline text-muted-foreground hover:text-[#0381fe] transition"
              >
                تنظیمات سیستم
              </Link>
              <span>•</span>
              <span>Role-Based Access Control (RBAC)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
                <ShieldCheck className="w-7 h-7" />
              </div>
              ماتریس سطوح دسترسی نقش‌ها و عامل‌های هوشمند
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              تعیین دقیق اختیارات برای نقش‌های نویسنده عادی (<code className="font-mono text-xs">WRITER</code>)، سوپر نویسنده (<code className="font-mono text-xs">SUPER_WRITER</code>) و عامل‌های هوش مصنوعی (<code className="font-mono text-xs text-[#7122fa]">AGENT</code>) جهت بهره‌برداری از ابزارهای MCP و دسترسی‌های پنل مدیریت.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4 text-muted-foreground" />
                  <span>بازنشانی به پیش‌فرض</span>
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent dir="rtl" className="text-right rounded-[28px] border-border/80">
                <AlertDialogHeader className="text-right sm:text-right">
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-[18px] bg-[#ffa100]/10 text-[#ffa100]">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <AlertDialogTitle className="text-base font-bold">بازنشانی سطوح دسترسی</AlertDialogTitle>
                  <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                    آیا از بازنشانی کلیه سطوح دسترسی نقش‌ها به تنظیمات استاندارد و اولیه سامانه اطمینان دارید؟
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="gap-2 sm:justify-start">
                  <AlertDialogAction
                    onClick={handleResetToDefaults}
                    className="rounded-[20px] bg-[#ff647c] hover:bg-[#e0536a] text-white text-xs font-bold"
                  >
                    بله، بازنشانی شود
                  </AlertDialogAction>
                  <AlertDialogCancel className="rounded-[20px] text-xs font-bold">انصراف</AlertDialogCancel>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !hasChanges}
              className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? "در حال ذخیره‌سازی..." : "ذخیره تغییرات ماتریس"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Role Summary KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {ROLES_INFO.map((role) => {
          const activeCount =
            role.id === "ADMIN"
              ? stats.admin
              : role.id === "SUPER_WRITER"
              ? stats.superWriter
              : role.id === "WRITER"
              ? stats.writer
              : stats.agent;
          const percentage = Math.round((activeCount / stats.total) * 100);

          return (
            <div
              key={role.id}
              className={`rounded-[28px] border p-6 shadow-xs ${role.color} flex flex-col justify-between space-y-4`}
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-base text-foreground">{role.title}</h2>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-background/80 border border-border/60">
                        {role.badge}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {role.subtitle}
                    </p>
                  </div>
                  <div className={`p-3 rounded-[20px] ${role.accentBg} ${role.accent} shadow-xs`}>
                    {role.id === "ADMIN" ? (
                      <Lock className="w-5 h-5" />
                    ) : role.id === "AGENT" ? (
                      <Bot className="w-5 h-5" />
                    ) : (
                      <Shield className="w-5 h-5" />
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <span className="text-2xl font-black text-foreground">{activeCount.toLocaleString("fa-IR")}</span>
                    <span className="mr-1.5 text-xs text-muted-foreground">
                      از {stats.total.toLocaleString("fa-IR")} مجوز فعال
                    </span>
                  </div>
                  <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-full bg-background/80 border border-border/60 text-foreground">
                    {percentage.toLocaleString("fa-IR")}%
                  </span>
                </div>
              </div>

              {role.editable && (
                <div className="pt-3 border-t border-border/40 flex items-center gap-2">
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-[16px] bg-background/80 hover:bg-background border border-border/60 text-[11px] font-bold text-[#00c9a7] flex items-center gap-1.5 transition"
                    onClick={() => handleGrantAllRole(role.id, true)}
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    فعال‌سازی همه
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-[16px] bg-background/80 hover:bg-background border border-border/60 text-[11px] font-bold text-[#ff647c] flex items-center gap-1.5 transition"
                    onClick={() => handleGrantAllRole(role.id, false)}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    سلب همه
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Filter and Search Toolbar */}
      <section className="rounded-[28px] bg-card border border-border/70 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی عنوان دسترسی، کلیدواژه یا شناسه..."
            className="w-full pr-10 pl-8 p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-xs outline-none transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-[22px] bg-muted/40 p-1 border border-border/50">
            <button
              type="button"
              className={cn(
                "px-3.5 py-1.5 rounded-[18px] text-xs font-bold transition",
                selectedCategory === "all"
                  ? "bg-[#0381fe] text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setSelectedCategory("all")}
            >
              همه ({CATEGORIES.flatMap((c) => c.permissions).length})
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={cn(
                  "px-3 py-1.5 rounded-[18px] text-xs font-bold transition flex items-center gap-1.5",
                  selectedCategory === cat.id
                    ? "bg-[#0381fe] text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setSelectedCategory(cat.id)}
              >
                <cat.icon className="w-3.5 h-3.5" />
                <span>{cat.title.split(" ")[0]}</span>
              </button>
            ))}
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center rounded-[20px] bg-muted/40 p-1 border border-border/50">
            <button
              type="button"
              className={cn(
                "p-2 rounded-[16px] transition",
                viewMode === "cards" ? "bg-card text-[#0381fe] shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setViewMode("cards")}
              title="نمای کارت‌های دسته‌بندی‌شده"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              className={cn(
                "p-2 rounded-[16px] transition",
                viewMode === "table" ? "bg-card text-[#0381fe] shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setViewMode("table")}
              title="نمای ماتریس جدولی"
            >
              <TableIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Main Permissions Content */}
      {filteredCategories.length === 0 ? (
        <div className="rounded-[28px] bg-card border border-dashed border-border/80 p-12 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[22px] bg-muted text-muted-foreground">
            <Search className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-foreground">هیچ مجوزی یافت نشد</h3>
          <p className="text-xs text-muted-foreground">
            عبارت جستجو شده با هیچ یک از مجوزهای سامانه مطابقت ندارد.
          </p>
          <button
            type="button"
            className="px-4 py-2 rounded-[20px] bg-muted hover:bg-muted/80 text-xs font-bold text-foreground transition"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("all");
            }}
          >
            پاکسازی فیلترها
          </button>
        </div>
      ) : viewMode === "cards" ? (
        <div className="space-y-6">
          {filteredCategories.map((category) => (
            <div
              key={category.id}
              className="rounded-[28px] bg-card border border-border/70 overflow-hidden shadow-xs"
            >
              <div className="bg-muted/20 border-b border-border/40 p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className={`p-3 rounded-[20px] ${category.accentBg} ${category.accentColor}`}>
                    <category.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground">{category.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{category.description}</p>
                  </div>
                </div>

                <span className="text-xs font-bold px-3 py-1 rounded-full bg-muted/60 text-muted-foreground border border-border/50 self-start sm:self-auto">
                  {category.permissions.length.toLocaleString("fa-IR")} دسترسی
                </span>
              </div>

              <div className="divide-y divide-border/30">
                {category.permissions.map((perm) => {
                  const superWriterChecked = permissions["SUPER_WRITER"]?.[perm.key] ?? false;
                  const writerChecked = permissions["WRITER"]?.[perm.key] ?? false;
                  const agentChecked = permissions["AGENT"]?.[perm.key] ?? false;

                  return (
                    <div
                      key={perm.key}
                      className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-muted/10 transition"
                    >
                      <div className="space-y-1 max-w-xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-foreground">{perm.label}</span>
                          <code className="px-2 py-0.5 rounded-[10px] bg-muted text-[10px] font-mono text-muted-foreground">
                            {perm.key}
                          </code>
                          {perm.badge && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0381fe]/10 text-[#0381fe] border border-[#0381fe]/20">
                              {perm.badge}
                            </span>
                          )}
                          {perm.riskLevel === "high" && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ff647c]/10 text-[#ff647c] border border-[#ff647c]/20">
                              حساس
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {perm.description}
                        </p>
                      </div>

                      {/* Switches for Roles */}
                      <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
                        {/* Super Writer Switch */}
                        <div className="flex items-center gap-2 p-2 px-3 rounded-[18px] bg-muted/20 border border-border/40">
                          <span className="text-xs font-bold text-[#0381fe]">
                            سردبیر:
                          </span>
                          <Switch
                            checked={superWriterChecked}
                            onCheckedChange={() => togglePermission("SUPER_WRITER", perm.key)}
                          />
                        </div>

                        {/* Writer Switch */}
                        <div className="flex items-center gap-2 p-2 px-3 rounded-[18px] bg-muted/20 border border-border/40">
                          <span className="text-xs font-bold text-[#00c9a7]">
                            نویسنده:
                          </span>
                          <Switch
                            checked={writerChecked}
                            onCheckedChange={() => togglePermission("WRITER", perm.key)}
                          />
                        </div>

                        {/* Agent Switch */}
                        <div className="flex items-center gap-2 p-2 px-3 rounded-[18px] bg-muted/20 border border-[#7122fa]/30 bg-[#7122fa]/5">
                          <span className="text-xs font-bold text-[#7122fa] flex items-center gap-1">
                            <Bot className="w-3.5 h-3.5" />
                            عامل:
                          </span>
                          <Switch
                            checked={agentChecked}
                            onCheckedChange={() => togglePermission("AGENT", perm.key)}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Full Matrix Table View */
        <div className="rounded-[28px] bg-card border border-border/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-border/50 bg-muted/40 text-xs text-muted-foreground">
                  <th className="p-4 sm:px-6 font-bold w-2/5">بخش و عنوان دسترسی</th>
                  <th className="p-4 font-bold text-center w-28">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-foreground">مدیر کل</span>
                      <span className="text-[10px] text-muted-foreground">ADMIN</span>
                    </div>
                  </th>
                  <th className="p-4 font-bold text-center w-28">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-[#0381fe]">سردبیر</span>
                      <span className="text-[10px] text-muted-foreground">SUPER_WRITER</span>
                    </div>
                  </th>
                  <th className="p-4 font-bold text-center w-28">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-[#00c9a7]">نویسنده عادی</span>
                      <span className="text-[10px] text-muted-foreground">WRITER</span>
                    </div>
                  </th>
                  <th className="p-4 font-bold text-center w-32">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-[#7122fa] flex items-center gap-1">
                        <Bot className="w-3.5 h-3.5" />
                        عامل هوشمند
                      </span>
                      <span className="text-[10px] text-muted-foreground">AGENT</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {filteredCategories.map((category) => (
                  <React.Fragment key={category.id}>
                    <tr className="bg-muted/20">
                      <td colSpan={5} className="p-3.5 sm:px-6 text-xs font-bold text-foreground">
                        <div className="flex items-center gap-2">
                          <category.icon className={`w-4 h-4 ${category.accentColor}`} />
                          <span>{category.title}</span>
                          <span className="text-muted-foreground text-[11px] font-normal">
                            ({category.permissions.length} مورد)
                          </span>
                        </div>
                      </td>
                    </tr>
                    {category.permissions.map((perm) => (
                      <tr key={perm.key} className="hover:bg-muted/10 transition">
                        <td className="p-4 sm:px-6">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-foreground text-xs sm:text-sm">{perm.label}</span>
                            <code className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-muted">
                              {perm.key}
                            </code>
                            {perm.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0381fe]/10 text-[#0381fe] border border-[#0381fe]/20">
                                {perm.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{perm.description}</p>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex justify-center">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#ff647c]/10 text-[#ff647c]">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex justify-center">
                            <Switch
                              checked={permissions["SUPER_WRITER"]?.[perm.key] ?? false}
                              onCheckedChange={() => togglePermission("SUPER_WRITER", perm.key)}
                            />
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex justify-center">
                            <Switch
                              checked={permissions["WRITER"]?.[perm.key] ?? false}
                              onCheckedChange={() => togglePermission("WRITER", perm.key)}
                            />
                          </div>
                        </td>
                        <td className="p-4 text-center bg-[#7122fa]/5">
                          <div className="flex justify-center">
                            <Switch
                              checked={permissions["AGENT"]?.[perm.key] ?? false}
                              onCheckedChange={() => togglePermission("AGENT", perm.key)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Floating Save Toolbar when changes exist */}
      {hasChanges && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col sm:flex-row items-center gap-3 rounded-[24px] border border-[#0381fe]/30 bg-card/95 p-3.5 px-5 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5 w-[92vw] sm:w-auto max-w-md">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0381fe] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0381fe]"></span>
            </span>
            <span className="text-xs font-bold text-foreground text-center sm:text-right">
              تغییرات جدید ذخیره نشده است
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              className="px-4 py-2 rounded-[18px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition flex-1 sm:flex-initial"
              onClick={handleDiscardChanges}
              disabled={isSaving}
            >
              لغو
            </button>
            <button
              type="button"
              className="px-5 py-2 rounded-[18px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex-1 sm:flex-initial"
              onClick={handleSave}
              disabled={isSaving}
            >
              ذخیره تغییرات
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
