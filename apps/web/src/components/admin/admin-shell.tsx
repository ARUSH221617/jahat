"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Sidebar } from "./sidebar";
import { MobileNav } from "./mobile-nav";
import { AdminSearchProvider, useAdminSearch } from "./admin-search-context";
import { AdminSearchDialog } from "./admin-search-dialog";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/admin/button";

interface AdminShellProps {
  children: React.ReactNode;
}

function AdminShellContent({ children }: AdminShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { openSearch } = useAdminSearch();

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  return (
    <div className="flex min-h-screen relative w-full overflow-x-hidden" dir="rtl">
      {/* Desktop Sidebar (RTL: right side) */}
      <div
        className={cn(
          "hidden md:flex flex-col fixed inset-y-0 right-0 z-50 transition-all duration-300",
          isCollapsed ? "w-20" : "w-64"
        )}
      >
        <Sidebar
          isCollapsed={isCollapsed}
          toggleCollapse={toggleCollapse}
        />
      </div>

      {/* Main Content (RTL: padding on right side for sidebar) */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-all duration-300",
          isCollapsed ? "md:pr-20" : "md:pr-64"
        )}
      >
        {/* Header - available on desktop & mobile */}
        <header className="flex items-center justify-between h-16 border-b border-border/60 px-4 sm:px-6 md:px-8 shrink-0 bg-background/95 backdrop-blur sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <div className="md:hidden flex items-center">
              <MobileNav />
            </div>
            <div className="font-bold text-sm sm:text-base tracking-tight text-foreground flex items-center gap-2 select-none">
              پنل مدیریت جهت
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop Search Bar Trigger */}
            <button
              type="button"
              onClick={openSearch}
              className="hidden md:flex items-center gap-3 px-3.5 py-2 rounded-[20px] bg-muted/40 hover:bg-muted/80 text-muted-foreground hover:text-foreground border border-border/60 hover:border-[#0381fe]/40 transition-all group cursor-pointer shadow-2xs"
            >
              <Search className="w-4 h-4 text-muted-foreground group-hover:text-[#0381fe] transition-colors" />
              <span className="text-xs font-semibold">جستجو در سامانه...</span>
              <kbd className="inline-flex items-center gap-0.5 font-mono text-[10px] bg-background/90 text-muted-foreground/80 px-1.5 py-0.5 rounded-[8px] border border-border/70 shadow-2xs">
                <span>⌘</span>K
              </kbd>
            </button>

            {/* Mobile Search Icon Button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-10 w-10 rounded-[14px] hover:bg-[#0381fe]/10 hover:text-[#0381fe] transition-colors"
              onClick={openSearch}
            >
              <Search className="h-5 w-5" />
              <span className="sr-only">جستجو در پنل</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 bg-muted/20">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminShell({ children }: AdminShellProps) {
  return (
    <AdminSearchProvider>
      <AdminShellContent>{children}</AdminShellContent>
      <AdminSearchDialog />
    </AdminSearchProvider>
  );
}
