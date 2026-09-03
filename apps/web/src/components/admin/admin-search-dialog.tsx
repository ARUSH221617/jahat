"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAdminSearch } from "./admin-search-context";
import {
  Search,
  X,
  Loader2,
  LayoutDashboard,
  Sparkles,
  BookOpen,
  FileCheck2,
  Image,
  ShoppingBag,
  CreditCard,
  Users,
  Bell,
  Mail,
  MessageSquare,
  ShieldCheck,
  Settings,
  GraduationCap,
  Headphones,
  Tag,
  ChevronLeft,
  CornerDownLeft,
  FileText,
  Sliders,
  Database,
  Calendar,
  Ticket,
  ExternalLink,
  Layers,
  ArrowRight,
} from "lucide-react";

interface StaticRoute {
  title: string;
  href: string;
  category: "pages" | "actions";
  description: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const STATIC_ADMIN_ROUTES: StaticRoute[] = [
  // Dashboard & AI
  {
    title: "داشبورد اصلی",
    href: "/admin",
    category: "pages",
    description: "نمای کلی آمار، کاربران و فعالیت‌های سامانه",
    keywords: ["داشبورد", "dashboard", "آمار", "اصلی", "خانه", "home"],
    icon: LayoutDashboard,
  },
  {
    title: "مرکز هوش مصنوعی",
    href: "/admin/ai",
    category: "pages",
    description: "داشبورد مدیریت ایجنت‌ها، اجرای مدل‌ها و تولید محتوا",
    keywords: ["هوش مصنوعی", "ai", "ایجنت", "agent", "مدل", "تولید محتوا"],
    icon: Sparkles,
  },
  {
    title: "تاریخچه اجرای هوش مصنوعی (AI Runs)",
    href: "/admin/ai/runs",
    category: "pages",
    description: "مشاهده لاگ‌ها و اجراهای پایپ‌لاین‌های هوش مصنوعی",
    keywords: ["اجرا", "runs", "لاگ", "هوش مصنوعی", "logs"],
    icon: Sparkles,
  },
  {
    title: "پلنر محتوا و زمان‌بندی",
    href: "/admin/planner",
    category: "pages",
    description: "برنامه‌ریزی، تقویم و اتوماسیون انتشار پست‌های وبلاگ",
    keywords: ["پلنر", "برنامه ریزی", "تقویم", "planner", "زمان‌بندی", "schedule"],
    icon: Calendar,
  },
  {
    title: "پیش‌تنظیمات پرامپت‌ها (Presets)",
    href: "/admin/presets",
    category: "pages",
    description: "مدیریت پرامپت‌های سیستمی و الگوهای آماده هوش مصنوعی",
    keywords: ["پرامپت", "preset", "الگو", "prompt", "قالب"],
    icon: Sliders,
  },
  {
    title: "حافظه و دانش برند (Brand Memory)",
    href: "/admin/memory",
    category: "pages",
    description: "پایگاه دانش، شخصیت و زمینه یادگیری هوش مصنوعی",
    keywords: ["حافظه", "memory", "دانش", "برند", "شخصیت", "context"],
    icon: Database,
  },
  {
    title: "تنظیمات مدل‌ها و مسیریابی هوش مصنوعی",
    href: "/admin/settings/models",
    category: "pages",
    description: "انتخاب مدل‌های زبانی (OpenAI, DeepSeek, Claude) برای هر مرحله",
    keywords: ["مدل", "models", "openrouter", "openai", "deepseek", "مسیریابی"],
    icon: Settings,
  },
  {
    title: "تنظیمات سرورهای MCP",
    href: "/admin/settings/mcp",
    category: "pages",
    description: "پیکربندی Model Context Protocol و ابزارهای متصل",
    keywords: ["mcp", "سرور", "پروتکل", "tools", "ابزار"],
    icon: Settings,
  },

  // Content & Education
  {
    title: "وبلاگ و مقالات",
    href: "/admin/blog",
    category: "pages",
    description: "مدیریت و مشاهده تمامی مقالات آموزشی و بلاگ",
    keywords: ["وبلاگ", "مقاله", "blog", "posts", "پست", "محتوا"],
    icon: BookOpen,
  },
  {
    title: "نوشتن مقاله جدید",
    href: "/admin/blog/new",
    category: "actions",
    description: "ایجاد و انتشار مقاله جدید در وبلاگ با ویرایشگر هوشمند",
    keywords: ["مقاله جدید", "پست جدید", "new post", "ایجاد مقاله", "بلاگ جدید"],
    icon: FileText,
  },
  {
    title: "تایید و بررسی مقالات (Blog Actions)",
    href: "/admin/blog/actions",
    category: "pages",
    description: "بررسی و تایید مقالات ایجاد شده یا در انتظار انتشار",
    keywords: ["تایید", "بررسی", "actions", "مقالات", "workflow"],
    icon: FileCheck2,
  },
  {
    title: "هوش تحلیلی وبلاگ (Intelligence)",
    href: "/admin/blog/intelligence",
    category: "pages",
    description: "تحلیل کیفیت، سئو و عملکرد هوشمند مقالات",
    keywords: ["تحلیل", "سئو", "seo", "کیفیت", "intelligence", "آنالیز"],
    icon: Sparkles,
  },
  {
    title: "دسته‌بندی‌های سامانه",
    href: "/admin/content-categories",
    category: "pages",
    description: "دسته‌بندی‌های موضوعی دوره‌ها، کتاب‌ها و محصولات",
    keywords: ["دسته بندی", "categories", "موضوع", "دسته", "گروه"],
    icon: Tag,
  },
  {
    title: "ایجاد دسته‌بندی جدید",
    href: "/admin/content-categories/new",
    category: "actions",
    description: "تعریف دسته‌بندی جدید در سیستم",
    keywords: ["دسته جدید", "دسته بندی جدید", "new category"],
    icon: Tag,
  },
  {
    title: "آزمون‌ها و تصحیح برگه",
    href: "/admin/exams",
    category: "pages",
    description: "مدیریت آزمون‌های مینی، فصلی، غول‌آخر و پایانی",
    keywords: ["آزمون", "امتحان", "exam", "تست", "کوییز", "تصحیح"],
    icon: FileCheck2,
  },
  {
    title: "پاسخ‌ها و ارسال‌های آزمون",
    href: "/admin/exams/submissions",
    category: "pages",
    description: "بررسی برگه‌های پاسخ ارسالی دانشجویان و نمره‌دهی",
    keywords: ["برگه", "پاسخ", "تصحیح", "submissions", "نمره", "ارسال آزمون"],
    icon: FileCheck2,
  },
  {
    title: "ساخت آزمون جدید",
    href: "/admin/exams/new",
    category: "actions",
    description: "طراحی و تعریف آزمون جدید برای دوره‌ها",
    keywords: ["آزمون جدید", "new exam", "امتحان جدید"],
    icon: FileCheck2,
  },
  {
    title: "کتابخانه رسانه‌ها (Media)",
    href: "/admin/media",
    category: "pages",
    description: "آپلود و مدیریت ویدیوها، تصاویر و فایل‌های چندرسانه‌ای",
    keywords: ["رسانه", "عکس", "فیلم", "ویدیو", "media", "تصویر", "آپلود"],
    icon: Image,
  },
  {
    title: "تایید و صف رسانه‌ها",
    href: "/admin/media/approvals",
    category: "pages",
    description: "صف بررسی و اعتبارسنجی ویدیوها و مدیاهای جدید",
    keywords: ["تایید رسانه", "صف مدیا", "media approvals"],
    icon: Image,
  },

  // Products & Commerce
  {
    title: "کاتالوگ و لیست محصولات",
    href: "/admin/products",
    category: "pages",
    description: "مشاهده و مدیریت تمامی محصولات، پکیج‌ها و خدمات",
    keywords: ["محصولات", "محصول", "products", "کاتالوگ", "فروشگاه"],
    icon: ShoppingBag,
  },
  {
    title: "تعریف محصول جدید",
    href: "/admin/products/new",
    category: "actions",
    description: "افزودن محصول جدید به سامانه فروش",
    keywords: ["محصول جدید", "new product", "افزودن محصول"],
    icon: ShoppingBag,
  },
  {
    title: "مدیریت دوره‌های آموزشی",
    href: "/admin/courses",
    category: "pages",
    description: "فهرست دوره‌ها، سرفصل‌ها و درس‌های تعاملی",
    keywords: ["دوره", "آموزش", "courses", "درس", "ویدیو آموزشی", "سرفصل"],
    icon: GraduationCap,
  },
  {
    title: "ایجاد دوره آموزشی جدید",
    href: "/admin/courses/new",
    category: "actions",
    description: "تعریف دوره جدید همراه با مدرس و سرفصل‌ها",
    keywords: ["دوره جدید", "new course", "ایجاد دوره"],
    icon: GraduationCap,
  },
  {
    title: "مدیریت کتاب‌های الکترونیکی",
    href: "/admin/books",
    category: "pages",
    description: "کتاب‌ها، جزوات PDF و راهنماهای متنی",
    keywords: ["کتاب", "کتابها", "books", "pdf", "جزوه"],
    icon: BookOpen,
  },
  {
    title: "افزودن کتاب جدید",
    href: "/admin/books/new",
    category: "actions",
    description: "ثبت کتاب الکترونیکی جدید",
    keywords: ["کتاب جدید", "new book"],
    icon: BookOpen,
  },
  {
    title: "مدیریت پادکست‌های صوتی",
    href: "/admin/podcasts",
    category: "pages",
    description: "فهرست پادکست‌ها، اپیزودهای صوتی و مصاحبه‌ها",
    keywords: ["پادکست", "صوت", "podcasts", "صدا", "audio"],
    icon: Headphones,
  },
  {
    title: "افزودن پادکست جدید",
    href: "/admin/podcasts/new",
    category: "actions",
    description: "بارگذاری اپیزود پادکست جدید",
    keywords: ["پادکست جدید", "new podcast"],
    icon: Headphones,
  },
  {
    title: "پایه‌ها و مقاطع تحصیلی",
    href: "/admin/grades",
    category: "pages",
    description: "مدیریت مقاطع، پایه‌های کنکور و پایه‌های تحصیلی",
    keywords: ["پایه", "مقطع", "grades", "کنکور", "پایه تحصیلی"],
    icon: Layers,
  },
  {
    title: "کدهای تخفیف و کوپن‌ها",
    href: "/admin/coupons",
    category: "pages",
    description: "ایجاد و مدیریت کدهای تخفیف، درصدی و تاریخ انقضا",
    keywords: ["تخفیف", "کوپن", "کد تخفیف", "coupons", "کد"],
    icon: Ticket,
  },
  {
    title: "ایجاد کد تخفیف جدید",
    href: "/admin/coupons/new",
    category: "actions",
    description: "تعریف کد تخفیف جدید با سقف استفاده و درصد مشخص",
    keywords: ["تخفیف جدید", "کوپن جدید", "new coupon"],
    icon: Ticket,
  },
  {
    title: "تراکنش‌ها و سفارشات مالی",
    href: "/admin/transactions",
    category: "pages",
    description: "فهرست پرداخت‌ها، سفارش‌های ثبت شده و فاکتورها",
    keywords: ["تراکنش", "سفارش", "پرداخت", "transactions", "مالی", "فاکتور"],
    icon: CreditCard,
  },

  // Users & Communication
  {
    title: "مدیریت کاربران",
    href: "/admin/users",
    category: "pages",
    description: "فهرست کاربران، شماره تماس، وضعیت و نقش‌های کاربری",
    keywords: ["کاربر", "کاربران", "users", "دانش آموز", "مشتری"],
    icon: Users,
  },
  {
    title: "ثبت کاربر جدید",
    href: "/admin/users/new",
    category: "actions",
    description: "افزودن دستی کاربر جدید به سامانه",
    keywords: ["کاربر جدید", "new user", "ثبت نام کاربر"],
    icon: Users,
  },
  {
    title: "اعلانات و پیام‌های سیستمی",
    href: "/admin/notifications",
    category: "pages",
    description: "ارسال نوتیفیکیشن و پیام‌های همگانی به کاربران",
    keywords: ["اعلان", "پیام", "نوتیفیکیشن", "notifications", "اطلاعیه"],
    icon: Bell,
  },
  {
    title: "ارسال اعلان جدید",
    href: "/admin/notifications/new",
    category: "actions",
    description: "ارسال نوتیفیکیشن جدید به مخاطبین",
    keywords: ["اعلان جدید", "ارسال پیام", "new notification"],
    icon: Bell,
  },
  {
    title: "پیام‌های تماس با ما",
    href: "/admin/contacts",
    category: "pages",
    description: "پیام‌های ارسالی کاربران از فرم‌های تماس وب‌سایت",
    keywords: ["تماس", "پیام تماس", "contacts", "فرم تماس", "ارتباط با ما"],
    icon: Mail,
  },
  {
    title: "نظرات و رضایت‌مندی‌ها",
    href: "/admin/testimonials",
    category: "pages",
    description: "مدیریت بازخوردها و نظرات نمایش داده شده در سایت",
    keywords: ["نظرات", "رضایت", "testimonials", "کامنت", "دیدگاه"],
    icon: MessageSquare,
  },

  // System & Settings
  {
    title: "ماتریس دسترسی‌ها و نقش‌ها (RBAC)",
    href: "/admin/settings/roles",
    category: "pages",
    description: "تنظیم سطح دسترسی نقش‌های مختلف به امکانات پنل",
    keywords: ["نقش", "دسترسی", "مجوز", "rbac", "permissions", "roles"],
    icon: ShieldCheck,
  },
  {
    title: "تنظیمات عمومی سامانه",
    href: "/admin/settings",
    category: "pages",
    description: "تنظیمات درگاه پرداخت، عنوان، واحد پول و مشخصات سایت",
    keywords: ["تنظیمات", "settings", "درگاه", "زرین پال", "پیکربندی"],
    icon: Settings,
  },
];

interface SearchResultItem {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  type: "page" | "post" | "product" | "user" | "category" | "exam" | "coupon";
  productType?: string;
  status?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export function AdminSearchDialog() {
  const { isOpen, setIsOpen, closeSearch } = useAdminSearch();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "pages" | "posts" | "products" | "users">("all");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [apiData, setApiData] = useState<{
    posts: SearchResultItem[];
    products: SearchResultItem[];
    users: SearchResultItem[];
    categories: SearchResultItem[];
    exams: SearchResultItem[];
    coupons: SearchResultItem[];
  }>({
    posts: [],
    products: [],
    users: [],
    categories: [],
    exams: [],
    coupons: [],
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Focus input when dialog opens
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setActiveTab("all");
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Debounced API search
  useEffect(() => {
    const trimmed = query.trim();

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!trimmed) {
      setApiData({
        posts: [],
        products: [],
        users: [],
        categories: [],
        exams: [],
        coupons: [],
      });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    debounceTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setApiData(data);
        }
      } catch (err) {
        console.error("Search API error:", err);
      } finally {
        setIsLoading(false);
      }
    }, 220);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query]);

  // Filter static routes locally
  const matchingStaticRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Return top quick access links when query is empty
      return STATIC_ADMIN_ROUTES.slice(0, 8).map((route) => ({
        id: route.href,
        title: route.title,
        subtitle: route.description,
        href: route.href,
        type: "page" as const,
        icon: route.icon,
      }));
    }

    return STATIC_ADMIN_ROUTES.filter((route) => {
      const matchTitle = route.title.toLowerCase().includes(q);
      const matchDesc = route.description.toLowerCase().includes(q);
      const matchKeywords = route.keywords.some((kw) => kw.toLowerCase().includes(q));
      const matchHref = route.href.toLowerCase().includes(q);
      return matchTitle || matchDesc || matchKeywords || matchHref;
    }).map((route) => ({
      id: route.href,
      title: route.title,
      subtitle: route.description,
      href: route.href,
      type: "page" as const,
      icon: route.icon,
    }));
  }, [query]);

  // Combine and organize flat visible list based on active tab
  const visibleItems = useMemo(() => {
    let items: SearchResultItem[] = [];

    if (activeTab === "all" || activeTab === "pages") {
      items = items.concat(matchingStaticRoutes);
    }
    if (activeTab === "all" || activeTab === "posts") {
      items = items.concat(apiData.posts);
    }
    if (activeTab === "all" || activeTab === "products") {
      items = items.concat(apiData.products);
    }
    if (activeTab === "all" || activeTab === "users") {
      items = items.concat(apiData.users);
    }
    if (activeTab === "all") {
      items = items.concat(apiData.categories);
      items = items.concat(apiData.exams);
      items = items.concat(apiData.coupons);
    }

    return items;
  }, [activeTab, matchingStaticRoutes, apiData]);

  // Clamp selectedIndex when items change
  useEffect(() => {
    setSelectedIndex((prev) => {
      if (visibleItems.length === 0) return 0;
      return Math.min(prev, visibleItems.length - 1);
    });
  }, [visibleItems.length]);

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex]);

  const handleSelect = useCallback(
    (href: string) => {
      closeSearch();
      router.push(href);
    },
    [closeSearch, router]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (visibleItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % visibleItems.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (visibleItems.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = visibleItems[selectedIndex];
      if (target) {
        handleSelect(target.href);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
    }
  };

  const getItemIcon = (item: SearchResultItem) => {
    if (item.icon) {
      const Icon = item.icon;
      return <Icon className="w-4 h-4 shrink-0" />;
    }
    switch (item.type) {
      case "post":
        return <FileText className="w-4 h-4 shrink-0 text-blue-500" />;
      case "product":
        if (item.productType === "COURSE") {
          return <GraduationCap className="w-4 h-4 shrink-0 text-emerald-500" />;
        }
        if (item.productType === "BOOK") {
          return <BookOpen className="w-4 h-4 shrink-0 text-amber-500" />;
        }
        if (item.productType === "PODCAST") {
          return <Headphones className="w-4 h-4 shrink-0 text-purple-500" />;
        }
        return <ShoppingBag className="w-4 h-4 shrink-0 text-[#0381fe]" />;
      case "user":
        return <Users className="w-4 h-4 shrink-0 text-indigo-500" />;
      case "category":
        return <Tag className="w-4 h-4 shrink-0 text-cyan-500" />;
      case "exam":
        return <FileCheck2 className="w-4 h-4 shrink-0 text-pink-500" />;
      case "coupon":
        return <Ticket className="w-4 h-4 shrink-0 text-orange-500" />;
      default:
        return <LayoutDashboard className="w-4 h-4 shrink-0 text-muted-foreground" />;
    }
  };

  const getTypeBadge = (item: SearchResultItem) => {
    switch (item.type) {
      case "page":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-muted text-muted-foreground border border-border/50">
            صفحه
          </span>
        );
      case "post":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-blue-500/10 text-blue-500 border border-blue-500/20">
            مقاله وبلاگ
          </span>
        );
      case "product":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            محصول
          </span>
        );
      case "user":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
            کاربر
          </span>
        );
      case "category":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
            دسته‌بندی
          </span>
        );
      case "exam":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-pink-500/10 text-pink-500 border border-pink-500/20">
            آزمون
          </span>
        );
      case "coupon":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-orange-500/10 text-orange-500 border border-orange-500/20">
            کد تخفیف
          </span>
        );
    }
  };

  // Group items for display
  const renderItem = (item: SearchResultItem, index: number) => {
    const isSelected = selectedIndex === index;

    return (
      <div
        key={`${item.type}-${item.id}`}
        data-index={index}
        onClick={() => handleSelect(item.href)}
        onMouseEnter={() => setSelectedIndex(index)}
        className={cn(
          "group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[18px] cursor-pointer transition-all duration-150 select-none",
          isSelected
            ? "bg-[#0381fe]/10 text-foreground border border-[#0381fe]/30 shadow-xs"
            : "text-foreground hover:bg-muted/50 border border-transparent"
        )}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "w-8 h-8 rounded-[12px] flex items-center justify-center shrink-0 transition-colors",
              isSelected
                ? "bg-[#0381fe] text-white shadow-xs"
                : "bg-muted text-muted-foreground group-hover:text-foreground"
            )}
          >
            {getItemIcon(item)}
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold truncate text-foreground">
                {item.title}
              </span>
              {getTypeBadge(item)}
            </div>
            {item.subtitle && (
              <span className="text-[11px] text-muted-foreground truncate mt-0.5">
                {item.subtitle}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isSelected && (
            <kbd className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] bg-background/90 text-muted-foreground px-1.5 py-0.5 rounded-[8px] border border-border/80 shadow-2xs">
              <span>ورود</span>
              <CornerDownLeft className="w-3 h-3" />
            </kbd>
          )}
          <ChevronLeft
            className={cn(
              "w-4 h-4 text-muted-foreground/50 transition-transform",
              isSelected && "text-[#0381fe] -translate-x-0.5"
            )}
          />
        </div>
      </div>
    );
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={setIsOpen}>
      <DialogPrimitive.Portal>
        {/* Blur & Black Background Overlay */}
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 transition-all duration-200"
        />

        {/* Centered Search Palette Content */}
        <DialogPrimitive.Content
          dir="rtl"
          onKeyDown={handleKeyDown}
          className="fixed left-[50%] top-[50%] z-50 w-[94vw] max-w-2xl max-h-[85vh] -translate-x-1/2 -translate-y-1/2 rounded-[28px] border border-border/80 bg-background/95 dark:bg-[#12141a]/95 text-foreground shadow-2xl backdrop-blur-xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 flex flex-col overflow-hidden outline-none"
        >
          {/* Top Search Input Bar */}
          <div className="relative flex items-center h-16 px-4 sm:px-5 border-b border-border/60 shrink-0 gap-3">
            <div className="text-[#0381fe] shrink-0">
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#0381fe]" />
              ) : (
                <Search className="w-5 h-5" />
              )}
            </div>

            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در صفحات، وبلاگ، محصولات، کاربران، آزمون‌ها و..."
              className="flex-1 bg-transparent text-sm sm:text-base font-medium placeholder:text-muted-foreground outline-none text-foreground"
            />

            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
                <span className="sr-only">پاک کردن جستجو</span>
              </button>
            )}

            <button
              type="button"
              onClick={closeSearch}
              className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-1 rounded-[10px] bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/60 transition-colors"
            >
              <span>ESC</span>
            </button>
          </div>

          {/* Filter Categories Chips */}
          <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-border/40 bg-muted/20 overflow-x-auto scrollbar-none shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={cn(
                "text-xs font-semibold px-3 py-1 rounded-[14px] transition-colors whitespace-nowrap",
                activeTab === "all"
                  ? "bg-[#0381fe] text-white shadow-xs"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              همه نتایج
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("pages")}
              className={cn(
                "text-xs font-semibold px-3 py-1 rounded-[14px] transition-colors whitespace-nowrap flex items-center gap-1.5",
                activeTab === "pages"
                  ? "bg-[#0381fe] text-white shadow-xs"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>صفحات پنل ({matchingStaticRoutes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("posts")}
              className={cn(
                "text-xs font-semibold px-3 py-1 rounded-[14px] transition-colors whitespace-nowrap flex items-center gap-1.5",
                activeTab === "posts"
                  ? "bg-[#0381fe] text-white shadow-xs"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>وبلاگ ({apiData.posts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("products")}
              className={cn(
                "text-xs font-semibold px-3 py-1 rounded-[14px] transition-colors whitespace-nowrap flex items-center gap-1.5",
                activeTab === "products"
                  ? "bg-[#0381fe] text-white shadow-xs"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>محصولات ({apiData.products.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={cn(
                "text-xs font-semibold px-3 py-1 rounded-[14px] transition-colors whitespace-nowrap flex items-center gap-1.5",
                activeTab === "users"
                  ? "bg-[#0381fe] text-white shadow-xs"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <Users className="w-3.5 h-3.5" />
              <span>کاربران ({apiData.users.length})</span>
            </button>
          </div>

          {/* Results List */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto p-3 space-y-1 max-h-[50vh] min-h-[160px] scrollbar-thin"
          >
            {visibleItems.length > 0 ? (
              <>
                {!query.trim() && (
                  <div className="px-3 py-1 text-[11px] font-bold text-muted-foreground/80">
                    دسترسی سریع و صفحات پرکاربرد
                  </div>
                )}
                {visibleItems.map((item, idx) => renderItem(item, idx))}
              </>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 rounded-[20px] bg-muted/60 flex items-center justify-center text-muted-foreground mb-3">
                  <Search className="w-6 h-6 opacity-40" />
                </div>
                <h4 className="text-sm font-bold text-foreground">
                  نتیجه‌ای برای «{query}» پیدا نشد
                </h4>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm leading-relaxed">
                  می‌توانید عنوان مقاله، دوره، نام کاربر، شماره تلفن یا صفحه مورد نظر خود را جستجو کنید.
                </p>
              </div>
            )}
          </div>

          {/* Footer Controls & Shortkeys */}
          <div className="h-11 px-4 border-t border-border/60 bg-muted/30 flex items-center justify-between text-[11px] text-muted-foreground shrink-0 select-none">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded-[6px] bg-background border border-border/70 font-mono text-[10px]">
                  ↑
                </kbd>
                <kbd className="px-1.5 py-0.5 rounded-[6px] bg-background border border-border/70 font-mono text-[10px]">
                  ↓
                </kbd>
                <span>پیمایش</span>
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded-[6px] bg-background border border-border/70 font-mono text-[10px]">
                  ↵
                </kbd>
                <span>انتخاب</span>
              </span>
              <span className="hidden sm:flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded-[6px] bg-background border border-border/70 font-mono text-[10px]">
                  ESC
                </kbd>
                <span>بستن</span>
              </span>
            </div>

            <div className="font-medium text-[10px]">
              {visibleItems.length > 0 ? `${visibleItems.length} مورد یافت شد` : ""}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
