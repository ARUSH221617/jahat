"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { Sidebar } from "./sidebar"
import { MobileNav } from "./mobile-nav"

interface AdminShellProps {
  children: React.ReactNode
}

export function AdminShell({ children }: AdminShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed)
  }

  return (
    <div className="flex min-h-screen relative w-full overflow-x-hidden" dir="rtl">
      {/* Desktop Sidebar (RTL: right side) */}
      <div
        className={cn(
          "hidden md:flex flex-col fixed inset-y-0 right-0 z-50 transition-all duration-300",
          isCollapsed ? "w-[80px]" : "w-64"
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
          isCollapsed ? "md:pr-[80px]" : "md:pr-64"
        )}
      >
        <header className="md:hidden flex items-center justify-between h-16 border-b border-border/60 px-4 shrink-0 bg-background/95 backdrop-blur sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <MobileNav />
            <div className="font-bold text-sm sm:text-base tracking-tight text-foreground flex items-center gap-2 select-none">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0381fe] inline-block shadow-xs shadow-[#0381fe]/50"></span>
              پنل مدیریت جهت
            </div>
          </div>
        </header>
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 bg-muted/20">
          {children}
        </main>
      </div>
    </div>
  )
}
