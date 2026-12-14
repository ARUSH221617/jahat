"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useBlogTheme } from "@/components/blog/blog-theme-provider";

/**
 * BlogFooter — ultra-minimal blog footer.
 * Keeps distraction low while giving readers a gentle nudge to explore more.
 */
export default function BlogFooter() {
  const year = new Date().getFullYear();
  const { resolvedTheme } = useBlogTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const logoSrc =
    mounted && resolvedTheme === "dark"
      ? "/images/logo-second-white.png"
      : "/images/logo.png";

  return (
    <footer className="mt-20 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950" dir="rtl">
      {/* CTA strip */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
        {/* Brand */}
        <Link href="/" className="shrink-0 opacity-80 hover:opacity-100 transition-opacity">
          <Image
            src={logoSrc}
            alt="لوگوی جهت"
            width={110}
            height={26}
            unoptimized
            className="h-6 w-auto"
          />
        </Link>

        {/* Quiet nav */}
        <nav className="flex items-center gap-6 text-sm text-slate-500 dark:text-slate-400">
          <Link href="/blog" className="hover:text-primary transition-colors">
            همه مقالات
          </Link>
          <Link href="/courses" className="hover:text-primary transition-colors">
            دوره‌های آموزشی
          </Link>
          <Link href="/about#contact" className="hover:text-primary transition-colors">
            تماس با ما
          </Link>
        </nav>
      </div>

      {/* Copyright bar */}
      <div className="border-t border-slate-100 dark:border-slate-800 py-4">
        <p className="text-center text-xs text-slate-400 dark:text-slate-500">
          © {year} کلیه حقوق این سایت متعلق به موسسه آموزشی جهت می‌باشد.
        </p>
      </div>
    </footer>
  );
}
