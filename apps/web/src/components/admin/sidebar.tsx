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
  ShieldAlert,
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
          perm: "ai.access",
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
          perm: "exams.access",
        },
        {
          label: "دستاوردها و نشان‌ها",
          icon: Award,
          href: "/admin/achievements",
          active: pathname.startsWith("/admin/achievements"),
          perm: "achievements.access",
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
      groupLabel: "تنظیمات و پیکربندی",
      items: [
        {
          label: "تنظیمات سامانه",
          icon: Settings,
          href: "/admin/settings",
          active:
            pathname === "/admin/settings" ||
            pathname.startsWith("/admin/settings/roles") ||
            pathname.startsWith("/admin/settings/rbac"),
          perm: "settings.access",
        },
        {
          label: "پشتیبان‌گیری و تاب‌آوری (DR)",
          icon: ShieldAlert,
          href: "/admin/settings/backups",
          active: pathname.startsWith("/admin/settings/backups"),
          perm: "backups.view",
        },
      ],
    },
  ];

  const filteredGroups = groups.map(group => {
    const filteredItems = group.items.filter(item => {
      if (isAdmin) return true;
      if (item.perm) return hasPerm(item.perm);
      if (item.href === "/admin") return role === "SUPER_WRITER" || role === "WRITER" || isAgent;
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
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleCollapse}
          className="h-8 w-8 rounded-[12px] hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          {isCollapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <span className="sr-only">تغییر وضعیت نوار کناری</span>
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {filteredGroups.map((group, groupIndex) => {
          const isGroupCollapsed = collapsedGroups[group.groupLabel];

          return (
            <div key={groupIndex} className="space-y-1.5">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.groupLabel)}
                  className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-bold tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors"
                >
                  <span>{group.groupLabel}</span>
                  <ChevronDown
                    className={cn(
                      "w-3.5 h-3.5 transition-transform duration-200 opacity-60",
                      isGroupCollapsed && "rotate-90"
                    )}
                  />
                </button>
              )}

              {!isGroupCollapsed && (
                <nav className="space-y-1">
                  {group.items.map((item, itemIndex) => {
                    const buttonContent = (
                      <Link
                        key={itemIndex}
                        href={item.href}
                        className={cn(
                          "flex items-center gap-3 rounded-[16px] px-3.5 py-2.5 text-xs font-semibold transition-all duration-200 select-none",
                          item.active
                            ? "bg-[#0381fe] text-white shadow-xs font-bold"
                            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          isCollapsed && "justify-center px-0 py-2.5 w-10 mx-auto"
                        )}
                      >
                        <item.icon className={cn("shrink-0", isCollapsed ? "h-5 w-5" : "h-4 w-4", item.active ? "text-white" : "text-muted-foreground")} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    );

                    if (isCollapsed) {
                      return (
                        <Tooltip key={itemIndex} delayDuration={0}>
                          <TooltipTrigger asChild>
                            {buttonContent}
                          </TooltipTrigger>
                          <TooltipContent side="left" className="font-sans text-xs font-bold rounded-[10px] px-2.5 py-1.5 shadow-md">
                            {item.label}
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    return buttonContent;
                  })}
                </nav>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-border/60 shrink-0 bg-background/50 backdrop-blur-xs space-y-2">
        {!isCollapsed && session?.user && (
          <div className="p-2.5 rounded-[18px] bg-muted/40 border border-border/40 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[12px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center font-bold text-xs shrink-0">
              {session.user.name ? session.user.name[0] : (session.user as any).role?.[0] || "U"}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-xs font-bold text-foreground truncate">
                {session.user.name || session.user.mobile || "کاربر"}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                {(session.user as any).role || "USER"}
              </span>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          className={cn(
            "w-full rounded-[16px] text-muted-foreground hover:bg-[#ff647c]/10 hover:text-[#ff647c] transition-colors text-xs font-semibold justify-start",
            isCollapsed && "justify-center px-0 w-10 mx-auto"
          )}
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className={cn("shrink-0", isCollapsed ? "h-5 w-5" : "h-4 w-4 ml-2")} />
          {!isCollapsed && <span>خروج از حساب کاربری</span>}
        </Button>
      </div>
    </div>
  );
}
