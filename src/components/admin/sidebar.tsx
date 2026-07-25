"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { signOut, useSession } from "next-auth/react";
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
  Image,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  BookOpen,
  ShoppingBag,
  Headphones,
  CreditCard
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> {
  isCollapsed?: boolean;
  toggleCollapse?: () => void;
}

export function Sidebar({ className, isCollapsed = false, toggleCollapse }: SidebarProps) {
  const pathname = usePathname();
  const sessionData = useSession();
  const session = sessionData?.data;
  const role = (session?.user as any)?.role?.toUpperCase() || "";
  const isSuperWriter = role === "SUPER_WRITER";
  const isWriter = role === "WRITER";
  const isAdmin = role === "ADMIN" || role === "admin";
  const isAgent = role === "AGENT";
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupLabel: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupLabel]: !prev[groupLabel],
    }));
  };

  const groups = [
    {
      groupLabel: "Overview",
      items: [
        {
          label: "Dashboard",
          icon: LayoutDashboard,
          href: "/admin",
          active: pathname === "/admin",
        },
        {
          label: "AI Agent",
          icon: MessageSquare,
          href: "/chat",
          active: pathname.startsWith("/chat"),
        },
      ],
    },
    {
      groupLabel: "Content",
      items: [
        {
          label: "Courses",
          icon: GraduationCap,
          href: "/admin/courses",
          active: pathname.startsWith("/admin/courses"),
        },
        {
          label: "Books",
          icon: BookOpen,
          href: "/admin/books",
          active: pathname.startsWith("/admin/books"),
        },
        {
          label: "Podcasts",
          icon: Headphones,
          href: "/admin/podcasts",
          active: pathname.startsWith("/admin/podcasts"),
        },
        {
          label: "Blog",
          icon: BookOpen,
          href: "/admin/blog",
          active: pathname === "/admin/blog" || pathname.startsWith("/admin/blog/new") || pathname.match(/^\/admin\/blog\/[^/]+\/edit$/),
        },
        {
          label: "Blog Actions",
          icon: BookOpen,
          href: "/admin/blog/actions",
          active: pathname.startsWith("/admin/blog/actions"),
        },
        {
          label: "Media",
          icon: Image,
          href: "/admin/media",
          active: pathname.startsWith("/admin/media"),
        },
      ],
    },
    {
      groupLabel: "Sales",
      items: [
        {
          label: "Products",
          icon: ShoppingBag,
          href: "/admin/products",
          active: pathname.startsWith("/admin/products"),
        },
        {
          label: "Coupons",
          icon: Award,
          href: "/admin/coupons",
          active: pathname.startsWith("/admin/coupons"),
        },
        {
          label: "Transactions",
          icon: CreditCard,
          href: "/admin/transactions",
          active: pathname.startsWith("/admin/transactions"),
        },
      ],
    },
    {
      groupLabel: "Management",
      items: [
        {
          label: "Users",
          icon: Users,
          href: "/admin/users",
          active: pathname.startsWith("/admin/users"),
        },
        {
          label: "Notifications",
          icon: Bell,
          href: "/admin/notifications",
          active: pathname.startsWith("/admin/notifications"),
        },
        {
          label: "Contacts",
          icon: Mail,
          href: "/admin/contacts",
          active: pathname.startsWith("/admin/contacts"),
        },
        {
          label: "Testimonials",
          icon: MessageSquare,
          href: "/admin/testimonials",
          active: pathname.startsWith("/admin/testimonials"),
        },
      ],
    },
    {
      groupLabel: "System",
      items: [
        {
          label: "Settings",
          icon: Settings,
          href: "/admin/settings",
          active: pathname.startsWith("/admin/settings"),
        },
      ],
    },
  ];

  const filteredGroups = groups.map(group => {
    const filteredItems = group.items.filter(item => {
      if (isAdmin) return true;
      if ((isSuperWriter || isWriter) && (item.href === "/admin" || item.href.startsWith("/admin/blog") || item.href.startsWith("/admin/categories") || item.href.startsWith("/admin/media"))) return true;
      if (isAgent && item.href === "/chat") return true;
      return false;
    });
    return { ...group, items: filteredItems };
  }).filter(group => group.items.length > 0);


  return (
    <div className={cn("h-full border-r bg-background flex flex-col justify-between", className)}>
      <div className={cn("py-4 flex items-center justify-between border-b shrink-0 transition-all", isCollapsed ? "px-2" : "px-4")}>
        {!isCollapsed && (
          <h2 className="text-lg font-semibold tracking-tight whitespace-nowrap overflow-hidden px-1">
            Jahat Admin
          </h2>
        )}
        {toggleCollapse && (
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-6 w-6", isCollapsed ? "mx-auto" : "ml-auto")}
            onClick={toggleCollapse}
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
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


