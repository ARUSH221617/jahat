"use client";

import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/admin/sheet";
import { Button } from "@/components/ui/admin/button";
import { Menu } from "lucide-react";
import { Sidebar } from "./sidebar";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAdminSearch } from "./admin-search-context";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { isOpen: isSearchOpen } = useAdminSearch();

  // Close sheet when route changes or search opens
  useEffect(() => {
    setOpen(false);
  }, [pathname, isSearchOpen]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          className="md:hidden h-10 w-10 p-0 rounded-[14px] hover:bg-[#0381fe]/10 hover:text-[#0381fe] transition-colors"
          size="icon"
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">باز کردن منو</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="p-0 w-[85vw] max-w-[320px] flex flex-col h-full border-l border-border/60 rounded-l-[28px] overflow-hidden bg-background shadow-2xl"
      >
        <Sidebar className="border-none w-full h-full flex-1" />
      </SheetContent>
    </Sheet>
  );
}
