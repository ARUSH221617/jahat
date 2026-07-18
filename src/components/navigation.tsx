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
import {
  Menu,
  ShoppingCart,
  ArrowRightToLine,
  Home,
  BookOpen,
  ShoppingBag,
  FileText,
  Users,
  ChevronLeft,
  LogInIcon,
  Bell,
} from "lucide-react";
import Image from "next/image";
import { NotificationBell } from "@/components/NotificationBell";
import { useNotificationStream } from "@/hooks/useNotificationStream";

function readCartCount(): number {
  try {
    const raw = localStorage.getItem("jahat_cart");
    if (!raw) return 0;
    const items: { quantity: number }[] = JSON.parse(raw);
    return items.reduce((acc, i) => acc + i.quantity, 0);
  } catch {
    return 0;
  }
}

interface NavigationProps {
  mode?: "light" | "dark";
}

const Navigation = ({ mode }: NavigationProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [session, setSession] = useState<{
    user?: { id?: string; name?: string; mobile?: string };
  } | null>(null);
  const { unreadCount } = useNotificationStream(session?.user?.id);
  const pathname = usePathname();

  // Auto-detect dark mode for courses and products routes unless explicitly set
  const isDarkMode =
    mode === "dark" ||
    (!mode &&
      (pathname?.startsWith("/courses") || pathname?.startsWith("/products")));

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Read cart count on mount and listen to updates
  useEffect(() => {
    setCartCount(readCartCount());
    const onCartUpdate = () => setCartCount(readCartCount());
    window.addEventListener("cart-updated", onCartUpdate);
    return () => window.removeEventListener("cart-updated", onCartUpdate);
  }, []);

  // Fetch session to determine auth state
  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.user) {
          setSession(data);
        }
      })
      .catch(() => {});
  }, []);

  const navItems = [
    { href: "/", label: "صفحه اصلی", icon: Home },
    {
      href: "/courses",
      label: "دوره‌های آموزشی",
      icon: BookOpen,
      hasSubmenu: true,
    },
    {
      href: "/products",
      label: "محصولات",
      icon: ShoppingBag,
      hasSubmenu: true,
    },
    { href: "/blog", label: "آموزش رایگان", icon: FileText },
    { href: "/about", label: "درباره ما", icon: Users },
  ];

  return (
    <nav
      className={`fixed top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? "bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 border-b border-slate-200 shadow-sm py-2"
          : "border-none py-6"
      }`}
    >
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
                      ? "text-primary after:absolute after:bottom-0 after:inset-x-0 after:h-0.5 after:bg-primary after:rounded-full"
                      : isScrolled
                        ? "text-primary hover:text-primary/80"
                        : isDarkMode
                          ? "text-white/90 hover:text-white"
                          : "text-primary hover:text-primary/80"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-4">
            {/* Notification Bell */}
            {session?.user?.id && <NotificationBell userId={session.user.id} />}
            {/* Cart icon with live badge */}
            <Link href="/cart" className="relative flex items-center">
              <Button
                variant="accent"
                size="icon"
                className="drop-shadow-accent/50 drop-shadow-2xl cursor-pointer"
              >
                <ShoppingCart className="h-4 w-4" />
              </Button>
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 shadow-md border-2 border-white">
                  {cartCount > 99 ? "۹۹+" : cartCount}
                </span>
              )}
            </Link>
            {session ? (
              <Button
                variant="default"
                size="default"
                asChild
                className="drop-shadow-primary/50 drop-shadow-2xl bg-primary hover:bg-primary/90 text-white border-none"
              >
                <Link href="/dashboard" className="flex items-center">
                  پنل کاربری
                  <ChevronLeft className="h-4 w-4 ms-2 rotate-180" />
                </Link>
              </Button>
            ) : (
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
            )}
          </div>

          {/* Mobile Hamburger & Actions — visible on mobile, hidden on desktop */}
          <div className="flex md:hidden items-center gap-2">
            {session?.user?.id && (
              <Link
                href="/dashboard/notifications"
                className="relative flex items-center"
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative cursor-pointer"
                >
                  <Bell className="h-5 w-5 text-slate-700 dark:text-slate-200" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 shadow-md border-2 border-white">
                      {unreadCount > 9 ? "10+" : unreadCount}
                    </span>
                  )}
                </Button>
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 shadow-md border-2 border-white">
                    {cartCount > 9 ? "10+" : cartCount}
                  </span>
                )}
              </Link>
            )}
            {/* Cart icon with live badge */}
            <Link href="/cart" className="relative flex items-center">
              <Button
                variant="ghost"
                size="icon"
                className="relative cursor-pointer"
              >
                <ShoppingCart className="h-5 w-5 text-slate-700 dark:text-slate-200" />
              </Button>
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 shadow-md border-2 border-white">
                  {cartCount > 9 ? "10+" : cartCount}
                </span>
              )}
            </Link>
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`transition-colors ${
                    isScrolled
                      ? "text-primary hover:bg-slate-100/50 hover:text-primary/80"
                      : isDarkMode
                        ? "text-white hover:bg-white/10 hover:text-white"
                        : "text-primary hover:bg-slate-100/50 hover:text-primary/80"
                  }`}
                >
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">تغییر وضعیت منو</span>
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-75 sm:w-100 p-0 bg-white/90 backdrop-blur-xl border-l border-white/20 rounded-l-4xl shadow-2xl flex flex-col h-full overflow-hidden [&>button]:bg-transparent [&>button]:border-none [&>button]:focus:ring-0 [&>button]:focus:ring-offset-0 [&>button]:p-2 [&>button]:text-slate-500 [&>button]:hover:text-slate-900 [&>button]:hover:bg-slate-100/50 [&>button]:rounded-full [&>button]:transition-all [&>button]:right-auto [&>button]:left-6 [&>button]:top-6 [&>button_svg]:size-5"
              >
                {/* Scrollable list container */}
                <div className="flex-1 overflow-y-auto px-6 pt-8 pb-4 space-y-6">
                  <SheetHeader className="p-0 flex flex-row items-center justify-between border-b border-slate-100 pb-4">
                    <SheetTitle className="text-primary font-extrabold text-xl">
                      منو
                    </SheetTitle>
                  </SheetHeader>

                  <div className="flex flex-col gap-1.5 mt-4">
                    {navItems.map((item) => {
                      const isActive = pathname === item.href;
                      const IconComponent = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center justify-between text-base font-bold transition-all py-3.5 px-4 rounded-2xl ${
                            isActive
                              ? "text-primary bg-primary/5 font-extrabold border-r-4 border-primary rounded-r-none"
                              : "text-slate-700 hover:text-primary hover:bg-slate-50"
                          }`}
                          onClick={() => setIsOpen(false)}
                        >
                          <div className="flex items-center gap-3">
                            <IconComponent
                              className={`h-5 w-5 shrink-0 ${isActive ? "text-primary" : "text-slate-400"}`}
                            />
                            <span>{item.label}</span>
                          </div>
                          {item.hasSubmenu && (
                            <ChevronLeft className="h-4 w-4 text-slate-400" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Fixed bottom container */}
                <div className="px-6 py-6 border-t border-slate-100 bg-white/90 backdrop-blur-md space-y-3">
                  {session ? (
                    <Button
                      asChild
                      className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-6 rounded-2xl shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] cursor-pointer flex items-center justify-center"
                    >
                      <Link href="/dashboard" onClick={() => setIsOpen(false)}>
                        <ChevronLeft className="h-4 w-4 me-2 rotate-180" />
                        <span>پنل کاربری</span>
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      asChild
                      className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-6 rounded-2xl shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] cursor-pointer flex items-center justify-center"
                    >
                      <Link href="/login" onClick={() => setIsOpen(false)}>
                        <LogInIcon className="h-4 w-4 me-2 rotate-180" />
                        <span>ورود و عضویت</span>
                      </Link>
                    </Button>
                  )}
                  <Button
                    asChild
                    variant="outline"
                    className="w-full border-2 border-primary text-primary hover:bg-primary/10 hover:text-primary font-bold py-6 rounded-2xl transition-all hover:scale-[1.02] cursor-pointer flex items-center justify-center relative"
                  >
                    <Link
                      href="/cart"
                      onClick={() => setIsOpen(false)}
                      className="relative"
                    >
                      <ShoppingCart className="h-4 w-4 me-2" />
                      <span>سبد خرید</span>
                      {cartCount > 0 && (
                        <span className="absolute -top-2 -right-2 min-w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 shadow-md">
                          {cartCount > 99 ? "۹۹+" : cartCount}
                        </span>
                      )}
                    </Link>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
