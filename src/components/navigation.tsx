"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Menu, ShoppingCart, ArrowRightToLine } from "lucide-react";
import Image from "next/image";

const Navigation = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navItems = [
    { href: "/", label: "صفحه اصلی" },
    { href: "/courses", label: "دوره‌های آموزشی" },
    { href: "/products", label: "محصولات" },
    { href: "/blog", label: "آموزش رایگان" },
    { href: "/about", label: "ما کی هستیم؟!" },
  ];

  return (
    <nav
      className={`fixed top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? "bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b border-slate-200 shadow-sm py-2"
          : "border-none py-6"
      }`}
    >
      {/* Gradient veil — only visible when NOT scrolled. Gives the nav a soft
          white anchor on the light hero without obscuring the image below. */}
      {!isScrolled && (
        <div className="absolute inset-0 bg-linear-to-b from-white/70 via-white/30 to-transparent pointer-events-none" />
      )}

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center">
            <Image
              src="/images/logo.png"
              alt="لوگوی جهت"
              width={261}
              height={59}
              className="w-40 sm:w-48 md:w-54"
              priority
            />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative transition-colors font-semibold text-sm pb-0.5 ${
                    isActive
                      ? "text-[#219ebc] after:absolute after:bottom-0 after:inset-x-0 after:h-0.5 after:bg-[#219ebc] after:rounded-full"
                      : "text-[#004e75] hover:text-[#219ebc]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-4">
            <Button
              variant="accent"
              size="icon"
              asChild
              className="shadow-amber-500 shadow-2xl"
            >
              <Link href="/cart" className="flex items-center">
                <ShoppingCart className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="default"
              size="default"
              asChild
              className="shadow-primary shadow-2xl"
            >
              <Link href="/login" className="flex items-center">
                ورود و عضویت
                <ArrowRightToLine className="h-4 w-4 ms-2 rtl:rotate-180" />
              </Link>
            </Button>
          </div>

          {/* Mobile Hamburger — explicit dark color so it's always visible */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild className="md:hidden">
              <Button
                variant="ghost"
                size="icon"
                className="text-[#004e75] hover:bg-white/40 hover:text-[#219ebc]"
              >
                <Menu className="h-6 w-6" />
                <span className="sr-only">تغییر وضعیت منو</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-75 sm:w-100 px-4">
              <SheetHeader>
                <SheetTitle>منو</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col space-y-4 mt-8">
                {navItems.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`text-lg font-medium transition-colors py-2 border-b border-slate-100 last:border-0 ${
                        isActive
                          ? "text-[#219ebc] font-semibold"
                          : "text-slate-700 hover:text-[#219ebc]"
                      }`}
                      onClick={() => setIsOpen(false)}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                {/* Mobile CTAs */}
                <div className="pt-4 flex flex-col gap-3">
                  <Button asChild variant="default" className="w-full">
                    <Link
                      href="/login"
                      className="flex items-center justify-center gap-2"
                    >
                      ورود و عضویت
                      <ArrowRightToLine className="h-4 w-4 rtl:rotate-180" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="w-full border-[#004e75] text-[#004e75]"
                  >
                    <Link
                      href="/cart"
                      className="flex items-center justify-center gap-2"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      سبد خرید
                    </Link>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
