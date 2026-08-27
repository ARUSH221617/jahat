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
  Info,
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
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
} from "@/components/ui/alert-dialog";
import type { PermissionKey, PermissionMap } from "@/lib/permissions";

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
  bgLight: string;
  permissions: PermissionItem[];
}

const CATEGORIES: PermissionCategory[] = [
  {
    id: "blog",
    title: "مدیریت مقالات و انتشار محتوا",
    description: "کنترل کامل چرخه حیات مقالات وبلاگ، رسانه‌ها و گردش کار بازبینی",
    icon: FileText,
    accentColor: "text-blue-500",
    bgLight: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50",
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
    title: "دوره‌ها و محصولات آموزشی",
    description: "اختیارات مربوط به دوره‌های آموزشی، کتاب‌ها، پادکست‌ها و فروشگاه",
    icon: GraduationCap,
    accentColor: "text-emerald-500",
    bgLight: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50",
    permissions: [
      {
        key: "courses.access",
        label: "مدیریت دوره‌های آموزشی",
        description: "ایجاد و ویرایش دوره‌ها، سرفصل‌ها، ویدئوها و جلسات آموزشی",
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
        description: "افزودن و تغییر محصولات فیزیکی یا دانلودی و موجودی آنها",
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
    id: "users_finance",
    title: "کاربران، تراکنش‌ها و امور مالی",
    description: "اطلاعات حساس مالی، فاکتورها و فهرست کاربران سامانه",
    icon: Users,
    accentColor: "text-violet-500",
    bgLight: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-900/50",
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
    title: "سیستم، پیام‌ها و تنظیمات کلان",
    description: "ارسال اعلان‌ها، پیام‌های دریافتی، نظرات و پیکربندی‌های اصلی",
    icon: Sliders,
    accentColor: "text-amber-500",
    bgLight: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50",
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
    badgeVariant: "default" as const,
    editable: false,
    color: "from-red-500/20 via-primary/10 to-transparent",
    accent: "text-primary",
  },
  {
    id: "SUPER_WRITER",
    title: "سوپر نویسنده (سردبیر)",
    subtitle: "اختیار انتشار و تایید مقالات با دسترسی‌های گسترده",
    badge: "قابل ویرایش",
    badgeVariant: "secondary" as const,
    editable: true,
    color: "from-blue-500/20 via-blue-500/5 to-transparent",
    accent: "text-blue-600 dark:text-blue-400",
  },
  {
    id: "WRITER",
    title: "نویسنده عادی",
    subtitle: "نگارش محتوا با امکان نظارت و تایید قبل از انتشار",
    badge: "قابل ویرایش",
    badgeVariant: "secondary" as const,
    editable: true,
    color: "from-emerald-500/20 via-emerald-500/5 to-transparent",
    accent: "text-emerald-600 dark:text-emerald-400",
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

  // Check if there are unsaved changes
  const hasChanges = useMemo(() => {
    return JSON.stringify(permissions) !== JSON.stringify(savedPermissions);
  }, [permissions, savedPermissions]);

  // Count active permissions per role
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
    };
  }, [permissions]);

  // Filtered categories and permissions based on search query & selected category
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
    toast.info(
      grant
        ? `تمامی دسترسی‌ها برای نقش ${role === "SUPER_WRITER" ? "سوپر نویسنده" : "نویسنده"} فعال شد.`
        : `تمامی دسترسی‌ها برای نقش ${role === "SUPER_WRITER" ? "سوپر نویسنده" : "نویسنده"} غیرفعال شد.`
    );
  };

  const handleToggleCategoryForRole = (
    role: string,
    categoryPerms: PermissionItem[],
    grant: boolean
  ) => {
    const updatedRolePerms = { ...(permissions[role] || {}) };
    for (const p of categoryPerms) {
      updatedRolePerms[p.key] = grant;
    }
    setPermissions((prev) => ({
      ...prev,
      [role]: updatedRolePerms,
    }));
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
    <div className="mx-auto max-w-7xl space-y-8 p-4 font-sans text-right sm:p-6 lg:p-8" dir="rtl">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-bl from-primary/10 via-card to-card p-6 shadow-sm sm:p-8">
        <div
          aria-hidden="true"
          className="absolute -left-20 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Link
                href="/admin/settings"
                className="flex items-center gap-1 hover:underline text-muted-foreground hover:text-primary transition-colors"
              >
                تنظیمات عمومی
                <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              </Link>
              <span>/</span>
              <span className="flex h-7 items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-primary">
                <ShieldCheck className="h-4 w-4" />
                کنترل دسترسی نقش‌ها (RBAC)
              </span>
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                ماتریس دسترسی نقش‌های نویسندگان
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                تعیین دقیق و گرانولار اختیارات برای نقش‌های نویسنده عادی (`WRITER`) و سوپر نویسنده (`SUPER_WRITER`) در بخش‌های مختلف پنل مدیریت و محتوا.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="gap-2 text-xs h-10">
                  <RotateCcw className="h-4 w-4 text-muted-foreground" />
                  بازنشانی به پیش‌فرض
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent dir="rtl" className="text-right sm:max-w-md">
                <AlertDialogHeader className="text-right sm:text-right">
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <AlertDialogTitle>بازنشانی سطوح دسترسی</AlertDialogTitle>
                  <AlertDialogDescription>
                    آیا از بازنشانی کلیه سطوح دسترسی نقش‌ها به تنظیمات استاندارد و اولیه سامانه اطمینان دارید؟
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="gap-2 sm:justify-start">
                  <AlertDialogAction onClick={handleResetToDefaults}>
                    بله، بازنشانی شود
                  </AlertDialogAction>
                  <AlertDialogCancel>انصراف</AlertDialogCancel>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Button
              onClick={handleSave}
              disabled={isSaving || !hasChanges}
              className="gap-2 text-xs font-semibold h-10 shadow-md shadow-primary/20"
            >
              <Save className="h-4 w-4" />
              {isSaving ? "در حال ذخیره‌سازی..." : "ذخیره تغییرات ماتریس"}
            </Button>
          </div>
        </div>
      </section>

      {/* Role Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {ROLES_INFO.map((role) => {
          const activeCount =
            role.id === "ADMIN"
              ? stats.admin
              : role.id === "SUPER_WRITER"
              ? stats.superWriter
              : stats.writer;
          const percentage = Math.round((activeCount / stats.total) * 100);

          return (
            <Card
              key={role.id}
              className={`relative overflow-hidden border-border/70 bg-gradient-to-b ${role.color} transition-all`}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-foreground">{role.title}</h2>
                      <Badge variant={role.badgeVariant} className="text-[10px] px-1.5 py-0.5">
                        {role.badge}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-1">
                      {role.subtitle}
                    </p>
                  </div>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl bg-background/80 shadow-sm ring-1 ring-border/50 ${role.accent}`}
                  >
                    {role.id === "ADMIN" ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      <Shield className="h-4 w-4" />
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <span className="text-2xl font-black">{activeCount.toLocaleString("fa-IR")}</span>
                    <span className="mr-1 text-xs text-muted-foreground">
                      از {stats.total.toLocaleString("fa-IR")} مجوز فعال
                    </span>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs">
                    {percentage.toLocaleString("fa-IR")}%
                  </Badge>
                </div>

                {role.editable && (
                  <div className="mt-4 flex items-center gap-2 border-t border-border/50 pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] gap-1 px-2 text-muted-foreground hover:text-foreground"
                      onClick={() => handleGrantAllRole(role.id, true)}
                    >
                      <CheckCheck className="h-3.5 w-3.5 text-emerald-500" />
                      فعال‌سازی همه
                    </Button>
                    <span className="text-border">|</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px] gap-1 px-2 text-muted-foreground hover:text-destructive"
                      onClick={() => handleGrantAllRole(role.id, false)}
                    >
                      <XCircle className="h-3.5 w-3.5 text-destructive" />
                      سلب همه
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Filter and Search Toolbar */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی عنوان دسترسی، کلیدواژه یا شناسه..."
            className="pr-9 text-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/40 p-1 border border-border/50">
            <Button
              variant={selectedCategory === "all" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 text-xs px-2.5"
              onClick={() => setSelectedCategory("all")}
            >
              همه ({CATEGORIES.flatMap((c) => c.permissions).length})
            </Button>
            {CATEGORIES.map((cat) => (
              <Button
                key={cat.id}
                variant={selectedCategory === cat.id ? "secondary" : "ghost"}
                size="sm"
                className="h-8 text-xs px-2.5 gap-1.5"
                onClick={() => setSelectedCategory(cat.id)}
              >
                <cat.icon className={`h-3.5 w-3.5 ${cat.accentColor}`} />
                {cat.title.split(" ")[0]}
              </Button>
            ))}
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center rounded-lg bg-muted/50 p-1 border border-border/50">
            <Button
              variant={viewMode === "cards" ? "secondary" : "ghost"}
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMode("cards")}
              title="نمای کارت‌های دسته‌بندی‌شده"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "table" ? "secondary" : "ghost"}
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMode("table")}
              title="نمای ماتریس جدولی"
            >
              <TableIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Main Permissions Content */}
      {filteredCategories.length === 0 ? (
        <Card className="border-dashed p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Search className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-base font-bold">هیچ مجوزی یافت نشد</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            عبارت جستجو شده با هیچ یک از مجوزهای سامانه مطابقت ندارد.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 text-xs"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("all");
            }}
          >
            پاکسازی فیلترها
          </Button>
        </Card>
      ) : viewMode === "cards" ? (
        <div className="space-y-6">
          {filteredCategories.map((category) => (
            <Card
              key={category.id}
              className="overflow-hidden border-border/70 shadow-sm transition-all"
            >
              <CardHeader className="bg-muted/30 border-b border-border/50 p-4 sm:px-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${category.bgLight}`}
                    >
                      <category.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold text-foreground">
                        {category.title}
                      </CardTitle>
                      <CardDescription className="text-xs text-muted-foreground">
                        {category.description}
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground font-medium">
                      {category.permissions.length.toLocaleString("fa-IR")} مجوز
                    </span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="divide-y divide-border/40">
                  {category.permissions.map((perm) => {
                    const superWriterChecked = permissions["SUPER_WRITER"]?.[perm.key] ?? false;
                    const writerChecked = permissions["WRITER"]?.[perm.key] ?? false;

                    return (
                      <div
                        key={perm.key}
                        className="flex flex-col gap-4 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                      >
                        <div className="space-y-1 max-w-xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-foreground">
                              {perm.label}
                            </span>
                            <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground">
                              {perm.key}
                            </code>
                            {perm.badge && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/5 text-primary border-primary/20">
                                {perm.badge}
                              </Badge>
                            )}
                            {perm.riskLevel === "high" && (
                              <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                                حساس
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {perm.description}
                          </p>
                        </div>

                        {/* Role Switches */}
                        <div className="flex items-center gap-6 self-end sm:self-center">
                          {/* Super Writer Switch */}
                          <div className="flex items-center gap-2.5">
                            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                              سوپر نویسنده:
                            </span>
                            <Switch
                              checked={superWriterChecked}
                              onCheckedChange={() => togglePermission("SUPER_WRITER", perm.key)}
                              aria-label={`دسترسی ${perm.label} برای سوپر نویسنده`}
                            />
                          </div>

                          {/* Writer Switch */}
                          <div className="flex items-center gap-2.5">
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              نویسنده عادی:
                            </span>
                            <Switch
                              checked={writerChecked}
                              onCheckedChange={() => togglePermission("WRITER", perm.key)}
                              aria-label={`دسترسی ${perm.label} برای نویسنده عادی`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        /* Full Matrix Table View */
        <Card className="overflow-hidden border-border/70 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="border-b bg-muted/60 text-xs text-muted-foreground">
                  <th className="p-4 font-semibold w-1/2">بخش و عنوان مجوز</th>
                  <th className="p-4 font-semibold text-center w-36">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-foreground">مدیر کل (ADMIN)</span>
                      <span className="text-[10px] text-muted-foreground">دسترسی پیش‌فرض</span>
                    </div>
                  </th>
                  <th className="p-4 font-semibold text-center w-36">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-blue-600 dark:text-blue-400">سوپر نویسنده</span>
                      <span className="text-[10px] text-muted-foreground">SUPER_WRITER</span>
                    </div>
                  </th>
                  <th className="p-4 font-semibold text-center w-36">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">نویسنده عادی</span>
                      <span className="text-[10px] text-muted-foreground">WRITER</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredCategories.map((category) => (
                  <React.Fragment key={category.id}>
                    <tr className="bg-muted/30">
                      <td colSpan={4} className="p-3 text-xs font-bold text-foreground">
                        <div className="flex items-center gap-2">
                          <category.icon className={`h-4 w-4 ${category.accentColor}`} />
                          <span>{category.title}</span>
                          <span className="text-muted-foreground text-[11px] font-normal">
                            ({category.permissions.length} مورد)
                          </span>
                        </div>
                      </td>
                    </tr>
                    {category.permissions.map((perm) => (
                      <tr key={perm.key} className="hover:bg-muted/10 transition-colors">
                        <td className="p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">{perm.label}</span>
                            <code className="text-[10px] font-mono text-muted-foreground">
                              {perm.key}
                            </code>
                            {perm.badge && (
                              <Badge variant="outline" className="text-[10px] px-1 py-0">
                                {perm.badge}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{perm.description}</p>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex justify-center">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
                              <Check className="h-3.5 w-3.5" />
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
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Floating Save Toolbar when changes exist */}
      {hasChanges && (
        <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col sm:flex-row items-center gap-2 sm:gap-3 rounded-2xl border border-primary/30 bg-card/95 p-3 px-4 sm:px-5 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5 w-[92vw] sm:w-auto max-w-md">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
            </span>
            <span className="text-xs font-semibold text-foreground text-center sm:text-right">
              تغییرات جدید ذخیره نشده است
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs flex-1 sm:flex-initial"
              onClick={handleDiscardChanges}
              disabled={isSaving}
            >
              لغو تغییرات
            </Button>
            <Button
              size="sm"
              className="h-8 text-xs font-semibold gap-1.5 shadow-md shadow-primary/20 flex-1 sm:flex-initial"
              onClick={handleSave}
              disabled={isSaving}
            >
              <Save className="h-3.5 w-3.5" />
              {isSaving ? "در حال ذخیره..." : "ذخیره ماتریس"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
