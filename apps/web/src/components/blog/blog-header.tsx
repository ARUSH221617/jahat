"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Home, Sun, Moon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useBlogTheme } from "@/components/blog/blog-theme-provider";

/**
 * BlogHeader — minimal, reading-focused header for the blog section.
 * On the listing page (/blog): shows logo + home link + a subtle nav item.
 * On post pages (/blog/[slug]): additionally shows a reading-progress bar
 * that fills from 0 → 100 % as the user scrolls through the article.
 */
export default function BlogHeader() {
  const pathname = usePathname();
  const isPostPage = pathname !== "/blog";
  const { resolvedTheme, setTheme } = useBlogTheme();
  const [mounted, setMounted] = useState(false);

  const [progress, setProgress] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  // Avoid hydration mismatch — only render the icon after mount
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      setScrolled(scrollTop > 12);

      if (isPostPage) {
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        setProgress(docHeight > 0 ? (scrollTop / docHeight) * 100 : 0);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isPostPage]);

  const isDark = mounted && resolvedTheme === "dark";
  const logoSrc = isDark ? "/images/logo-second-white.png" : "/images/logo.png";

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 shadow-[0_1px_12px_rgba(0,0,0,.06)]"
          : "bg-transparent"
      }`}
      dir="rtl"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link href="/" className="shrink-0 flex items-center gap-2 group">
          <Image
            src={logoSrc}
            alt="لوگوی جهت"
            width={130}
            height={30}
            unoptimized
            className="h-7 w-auto opacity-90 group-hover:opacity-100 transition-opacity"
            priority
          />
        </Link>


        {/* Right side actions */}
        <nav className="flex items-center gap-3">
          {/* Theme toggle */}
          <button
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="تغییر حالت تم"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {mounted ? (
              resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )
            ) : (
              <span className="h-4 w-4" />
            )}
          </button>

          {isPostPage ? (
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-primary dark:hover:text-sky-300 transition-colors"
            >
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              بازگشت به وبلاگ
            </Link>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-primary dark:hover:text-sky-300 transition-colors"
            >
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">صفحه اصلی</span>
            </Link>
          )}
        </nav>
      </div>

      {/* Reading progress bar — rendered only on post pages */}
      {isPostPage && (
        <div
          className="absolute bottom-0 right-0 h-[2px] bg-primary transition-all duration-75 ease-linear"
          style={{ width: `${progress}%` }}
          aria-hidden="true"
        />
      )}
    </header>
  );
}
