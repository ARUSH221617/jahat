"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
          label: "دستیار هوش مصنوعی",
          icon: MessageSquare,
          href: "/chat",
          active: pathname.startsWith("/chat"),
          perm: null,
        },
      ],
    },
    {
      groupLabel: "محتوا و آموزش",
      items: [
        {
          label: "دوره‌های آموزشی",
          icon: GraduationCap,
          href: "/admin/courses",
          active: pathname.startsWith("/admin/courses"),
          perm: "courses.access",
        },
        {
          label: "کتاب‌ها",
          icon: BookOpen,
          href: "/admin/books",
          active: pathname.startsWith("/admin/books"),
          perm: "books.access",
        },
        {
          label: "پادکست‌ها",
          icon: Headphones,
          href: "/admin/podcasts",
          active: pathname.startsWith("/admin/podcasts"),
          perm: "podcasts.access",
        },
        {
          label: "دسته‌بندی‌ها",
          icon: BookOpen,
          href: "/admin/content-categories",
          active: pathname.startsWith("/admin/content-categories"),
          perm: "contentCategories.access",
        },
        {
          label: "وبلاگ و مقالات",
          icon: BookOpen,
          href: "/admin/blog",
          active: pathname === "/admin/blog" || pathname.startsWith("/admin/blog/new") || !!pathname.match(/^\/admin\/blog\/[^/]+\/edit$/),
          perm: "blog.create",
        },
        {
          label: "درخواست‌های انتشار",
          icon: BookOpen,
          href: "/admin/blog/actions",
          active: pathname.startsWith("/admin/blog/actions"),
          perm: "blog.approveActions",
        },
        {
          label: "کتابخانه رسانه‌ها",
          icon: Image,
          href: "/admin/media",
          active: pathname === "/admin/media",
          perm: "media.access",
        },
        {
          label: "درخواست‌های رسانه",
          icon: ShieldCheck,
          href: "/admin/media/requests",
          active:
            pathname.startsWith("/admin/media/requests") ||
            pathname.startsWith("/admin/media/approvals"),
          perm: "media.access",
        },
        {
          label: "رهگیری انکودینگ ویدیو",
          icon: Film,
          href: "/admin/media/encoding",
          active: pathname.startsWith("/admin/media/encoding"),
          perm: "media.access",
        },
      ],
    },
    {
      groupLabel: "فروش و مالی",
      items: [
        {
          label: "محصولات",
          icon: ShoppingBag,
          href: "/admin/products",
          active: pathname.startsWith("/admin/products"),
          perm: "products.access",
        },
        {
          label: "کدهای تخفیف",
          icon: Award,
          href: "/admin/coupons",
          active: pathname.startsWith("/admin/coupons"),
          perm: "coupons.access",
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
      groupLabel: "سیستم و هوش مصنوعی",
      items: [
        {
          label: "رصدخانه فرایندها",
          icon: BrainCircuit,
          href: "/admin/ai/runs",
          active: pathname.startsWith("/admin/ai/runs"),
          perm: null as string | null,
        },
        {
          label: "هوش و استراتژی محتوا",
          icon: LayoutDashboard,
          href: "/admin/blog/intelligence",
          active: pathname.startsWith("/admin/blog/intelligence"),
          perm: null as string | null,
        },
        {
          label: "پلنر تولید محتوا",
          icon: Calendar,
          href: "/admin/planner",
          active: pathname.startsWith("/admin/planner"),
          perm: null as string | null,
        },
        {
          label: "ماتریس مدل‌های AI",
          icon: Server,
          href: "/admin/settings/models",
          active: pathname.startsWith("/admin/settings/models"),
          perm: null as string | null,
        },
        {
          label: "استودیو الگوها (پرامپت)",
          icon: FileText,
          href: "/admin/presets",
          active: pathname.startsWith("/admin/presets"),
          perm: null as string | null,
        },
        {
          label: "حافظه و RAG برند",
          icon: BrainCircuit,
          href: "/admin/memory",
          active: pathname.startsWith("/admin/memory"),
          perm: null as string | null,
        },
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
          label: "سرورهای MCP",
          icon: Server,
          href: "/admin/settings/mcp",
          active: pathname.startsWith("/admin/settings/mcp"),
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
      if (isAgent && item.href === "/chat") return true;
      return false;
    });
    return { ...group, items: filteredItems };
  }).filter(group => group.items.length > 0);

  return (
    <div className={cn("h-full border-l bg-background flex flex-col justify-between", className)}>
      <div className={cn("py-4 flex items-center justify-between border-b shrink-0 transition-all", isCollapsed ? "px-2" : "px-4")}>
        {!isCollapsed && (
          <h2 className="text-lg font-bold tracking-tight whitespace-nowrap overflow-hidden px-1">
            پنل مدیریت جهت
          </h2>
        )}
        {toggleCollapse && (
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-6 w-6", isCollapsed ? "mx-auto" : "mr-auto")}
            onClick={toggleCollapse}
          >
            {isCollapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <div className={cn("flex-1 overflow-y-auto py-4 space-y-6 transition-all", isCollapsed ? "px-2" : "px-4")}>
        {filteredGroups.map((group, groupIdx) => {
          const isGroupCollapsed = !isCollapsed && collapsedGroups[group.groupLabel];

          return (
            <div key={group.groupLabel || groupIdx} className="space-y-1">
              {!isCollapsed && group.groupLabel && (
                <button
                  onClick={() => toggleGroup(group.groupLabel)}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase opacity-75 hover:opacity-100 hover:bg-muted/40 rounded-md transition-all text-left"
                >
                  <span>{group.groupLabel}</span>
                  {isGroupCollapsed ? (
                    <ChevronRight className="h-3 w-3 shrink-0" />
                  ) : (
                    <ChevronDown className="h-3 w-3 shrink-0" />
                  )}
                </button>
              )}
              {isCollapsed && groupIdx > 0 && (
                <div className="my-2 border-t border-muted/50" />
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
                              variant={isActive ? "secondary" : "ghost"}
                              className="w-full justify-center px-2"
                              asChild
                            >
                              <Link href={route.href}>
                                <route.icon className={cn("h-4 w-4", isActive && "text-primary")} />
                                <span className="sr-only">{route.label}</span>
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            {route.label}
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    return (
                      <Button
                        key={route.href}
                        variant={isActive ? "secondary" : "ghost"}
                        className="w-full justify-start h-9"
                        asChild
                      >
                        <Link href={route.href}>
                          <route.icon className="mr-2 h-4 w-4" />
                          {route.label}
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

      <div className={cn("py-4 border-t shrink-0 transition-all", isCollapsed ? "px-2" : "px-4")}>
        {isCollapsed ? (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-center px-2 text-red-500 hover:text-red-600 hover:bg-red-50"
                onClick={() => signOut({ callbackUrl: "/" })}
              >
                <LogOut className="h-4 w-4" />
                <span className="sr-only">Sign out</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              Sign out
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button
            variant="ghost"
            className="w-full justify-start text-red-500 hover:text-red-600 hover:bg-red-50"
            onClick={() => signOut({ callbackUrl: "/" })}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </Button>
        )}
      </div>
    </div>
  );
}
