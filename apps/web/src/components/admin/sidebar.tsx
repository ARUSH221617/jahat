"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/admin/button";
import { signOut, useSession } from "next-auth/react";
import useSWR from "swr";
import {
  LayoutDashboard,
  Users,
  Bell,
  GraduationCap,
  Award,
  Mail,
  MessageSquare,
  LogOut,
  Settings,
  Calendar,
  Server,
  FileText,
  BrainCircuit,
  Image,
  Film,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  BookOpen,
  ShoppingBag,
  Headphones,
  CreditCard,
  ShieldCheck,
  Sparkles,
  FileCheck2,
  Search,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/admin/tooltip";
import { useAdminSearch } from "./admin-search-context";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> {
  isCollapsed?: boolean;
  toggleCollapse?: () => void;
}

export function Sidebar({ className, isCollapsed = false, toggleCollapse }: SidebarProps) {
  const pathname = usePathname();
  const sessionData = useSession();
  const session = sessionData?.data;
  const role = (session?.user as any)?.role?.toUpperCase() || "";
  const isAdmin = role === "ADMIN";
  const isAgent = role === "AGENT";
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const { openSearch } = useAdminSearch();

  const { data: permData } = useSWR(
    session ? "/api/permissions" : null,
    fetcher,
    { revalidateOnFocus: false }
  );
  const perms: Record<string, boolean> = permData?.permissions || {};

  const hasPerm = (key: string): boolean => {
    if (isAdmin) return true;
    return perms[key] === true;
  };

  const toggleGroup = (groupLabel: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupLabel]: !prev[groupLabel],
    }));
  };

  const isAiActive =
    pathname === "/admin/ai" ||
    pathname.startsWith("/admin/ai/") ||
    pathname.startsWith("/admin/planner") ||
    pathname.startsWith("/admin/presets") ||
    pathname.startsWith("/admin/memory") ||
    pathname.startsWith("/admin/settings/models") ||
    pathname.startsWith("/admin/settings/mcp") ||
    pathname.startsWith("/admin/blog/intelligence");

  const groups = [
    {
      groupLabel: "نمای کلی",
      items: [
        {
          label: "داشبورد",
          icon: LayoutDashboard,
          href: "/admin",
          active: pathname === "/admin",
          perm: null,
        },
        {
          label: "مرکز هوش مصنوعی",
          icon: Sparkles,
          href: "/admin/ai",
          active: isAiActive,
          perm: "blog.create",
        },
      ],
    },
    {
      groupLabel: "محتوا و آموزش",
      items: [
        {
          label: "دسته‌بندی‌های سامانه",
          icon: BookOpen,
          href: "/admin/content-categories",
          active: pathname.startsWith("/admin/content-categories"),
          perm: "contentCategories.access",
        },
        {
          label: "آزمون‌ها و تصحیح برگه",
          icon: FileCheck2,
          href: "/admin/exams",
          active: pathname.startsWith("/admin/exams"),
          perm: "courses.access",
        },
        {
          label: "وبلاگ و مقالات",
          icon: BookOpen,
          href: "/admin/blog",
          active: pathname.startsWith("/admin/blog"),
          perm: "blog.create",
        },
        {
          label: "کتابخانه رسانه‌ها",
          icon: Image,
          href: "/admin/media",
          active: pathname.startsWith("/admin/media"),
          perm: "media.access",
        },
      ],
    },
    {
      groupLabel: "فروش و محصولات",
      items: [
        {
          label: "کاتالوگ و محصولات",
          icon: ShoppingBag,
          href: "/admin/products",
          active:
            pathname.startsWith("/admin/products") ||
            pathname.startsWith("/admin/courses") ||
            pathname.startsWith("/admin/books") ||
            pathname.startsWith("/admin/podcasts") ||
            pathname.startsWith("/admin/grades") ||
            pathname.startsWith("/admin/coupons"),
          perm: "products.access",
        },
        {
          label: "تراکنش‌ها و سفارشات",
          icon: CreditCard,
          href: "/admin/transactions",
          active: pathname.startsWith("/admin/transactions"),
          perm: "transactions.access",
        },
      ],
    },
    {
      groupLabel: "مدیریت کاربران",
      items: [
        {
          label: "کاربران",
          icon: Users,
          href: "/admin/users",
          active: pathname.startsWith("/admin/users"),
          perm: "users.access",
        },
        {
          label: "اعلان‌ها و پیام‌ها",
          icon: Bell,
          href: "/admin/notifications",
          active: pathname.startsWith("/admin/notifications"),
          perm: "notifications.access",
        },
        {
          label: "پیام‌های تماس با ما",
          icon: Mail,
          href: "/admin/contacts",
          active: pathname.startsWith("/admin/contacts"),
          perm: "contacts.access",
        },
        {
          label: "نظرات و رضایت‌ها",
          icon: MessageSquare,
          href: "/admin/testimonials",
          active: pathname.startsWith("/admin/testimonials"),
          perm: "testimonials.access",
        },
      ],
    },
    {
      groupLabel: "تنظیمات و دسترسی‌ها",
      items: [
        {
          label: "ماتریس دسترسی‌ها (RBAC)",
          icon: ShieldCheck,
          href: "/admin/settings/roles",
          active:
            pathname.startsWith("/admin/settings/roles") ||
            pathname.startsWith("/admin/settings/rbac"),
          perm: "settings.access",
        },
        {
          label: "تنظیمات عمومی",
          icon: Settings,
          href: "/admin/settings",
          active: pathname === "/admin/settings",
          perm: "settings.access",
        },
      ],
    },
  ];

  const filteredGroups = groups.map(group => {
    const filteredItems = group.items.filter(item => {
      if (isAdmin) return true;
      if (item.perm) return hasPerm(item.perm);
      if (item.href === "/admin") return role === "SUPER_WRITER" || role === "WRITER";
      if (isAgent && (item.href === "/chat" || item.href === "/admin/ai")) return true;
      return false;
    });
    return { ...group, items: filteredItems };
  }).filter(group => group.items.length > 0);

  return (
    <div className={cn("h-full border-l bg-background flex flex-col justify-between select-none", className)}>
      <div className={cn("py-4 flex items-center justify-between border-b border-border/60 shrink-0 transition-all", isCollapsed ? "px-2" : "px-4")}>
        {!isCollapsed && (
          <div className="flex items-center gap-2.5 px-1 overflow-hidden">
            <div className="w-8 h-8 rounded-[14px] bg-[#0381fe] flex items-center justify-center text-white shrink-0 shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <h2 className="text-sm font-extrabold tracking-tight whitespace-nowrap overflow-hidden text-foreground">
                پنل مدیریت جهت
              </h2>
            </div>
          </div>
        )}
        {toggleCollapse && (
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-8 w-8 rounded-xl hover:bg-[#0381fe]/10 hover:text-[#0381fe] transition-colors", isCollapsed ? "mx-auto" : "mr-auto")}
            onClick={toggleCollapse}
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      {/* Search trigger button in Sidebar */}
      <div className={cn("pt-3 pb-1 shrink-0 transition-all", isCollapsed ? "px-2" : "px-3")}>
        {isCollapsed ? (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-full justify-center h-10 rounded-[20px] hover:bg-[#0381fe]/10 hover:text-[#0381fe] text-muted-foreground transition-all"
                onClick={openSearch}
              >
                <Search className="h-4.5 w-4.5" />
                <span className="sr-only">جستجو در پنل (Ctrl+K)</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left" className="rounded-[14px] font-medium text-xs">
              جستجو در پنل (Ctrl+K)
            </TooltipContent>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={openSearch}
            className="w-full flex items-center justify-between px-3.5 h-10 rounded-[20px] bg-muted/40 hover:bg-muted/80 text-muted-foreground hover:text-foreground border border-border/50 hover:border-[#0381fe]/40 transition-all group shadow-2xs cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Search className="w-4 h-4 text-muted-foreground group-hover:text-[#0381fe] transition-colors shrink-0" />
              <span className="text-xs font-semibold truncate">جستجو در پنل...</span>
            </div>
            <kbd className="inline-flex items-center gap-0.5 font-mono text-[10px] bg-background/90 text-muted-foreground/80 px-1.5 py-0.5 rounded-[8px] border border-border/70 shadow-2xs">
              <span className="text-[9px]">⌘</span>K
            </kbd>
          </button>
        )}
      </div>

      <div className={cn("flex-1 overflow-y-auto py-2 space-y-5 transition-all scrollbar-none", isCollapsed ? "px-2" : "px-3")}>
        {filteredGroups.map((group, groupIdx) => {
          const isGroupCollapsed = !isCollapsed && collapsedGroups[group.groupLabel];

          return (
            <div key={group.groupLabel || groupIdx} className="space-y-1">
              {!isCollapsed && group.groupLabel && (
                <button
                  onClick={() => toggleGroup(group.groupLabel)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-muted-foreground/80 hover:text-foreground rounded-[14px] hover:bg-muted/50 transition-all text-right"
                >
                  <span>{group.groupLabel}</span>
                  {isGroupCollapsed ? (
                    <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  )}
                </button>
              )}
              {isCollapsed && groupIdx > 0 && (
                <div className="my-2 border-t border-border/40 mx-2" />
              )}
              {!isGroupCollapsed && (
                <div className="space-y-1">
                  {group.items.map((route) => {
                    const isActive = route.active;

                    if (isCollapsed) {
                      return (
                        <Tooltip key={route.href} delayDuration={0}>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              className={cn(
                                "w-full justify-center px-0 h-10 rounded-[20px] transition-all",
                                isActive
                                  ? "bg-[#0381fe]/10 text-[#0381fe] font-bold shadow-xs"
                                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                              )}
                              asChild
                            >
                              <Link href={route.href}>
                                <route.icon className={cn("h-5 w-5", isActive ? "text-[#0381fe]" : "text-muted-foreground")} />
                                <span className="sr-only">{route.label}</span>
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="left" className="rounded-[14px] font-medium text-xs">
                            {route.label}
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    return (
                      <Button
                        key={route.href}
                        variant="ghost"
                        className={cn(
                          "w-full justify-start h-10 px-3.5 text-xs font-semibold rounded-[20px] transition-all duration-200",
                          isActive
                            ? "bg-[#0381fe]/10 text-[#0381fe] font-bold shadow-xs"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                        )}
                        asChild
                      >
                        <Link href={route.href} className="flex items-center gap-3 w-full">
                          <route.icon className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive ? "text-[#0381fe]" : "text-muted-foreground")} />
                          <span className="truncate">{route.label}</span>
                        </Link>
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className={cn("py-3 border-t border-border/60 shrink-0 transition-all", isCollapsed ? "px-2" : "px-3")}>
        {isCollapsed ? (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-center px-0 h-10 rounded-[20px] text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-all"
                onClick={() => signOut({ callbackUrl: "/" })}
              >
                <LogOut className="h-5 w-5" />
                <span className="sr-only">خروج از حساب</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left" className="rounded-[14px] font-medium text-xs">
              خروج از حساب
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button
            variant="ghost"
            className="w-full justify-start h-10 px-3.5 rounded-[20px] text-xs font-semibold text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-all"
            onClick={() => signOut({ callbackUrl: "/" })}
          >
            <LogOut className="ml-2.5 h-4.5 w-4.5 shrink-0" />
            خروج از حساب
          </Button>
        )}
      </div>
    </div>
  );
}
