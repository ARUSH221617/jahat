"use client";

import { useEffect, useState, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function AdminTopLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const finishTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // When pathname or search params change, finalize to 100% and fade out
  useEffect(() => {
    setProgress(100);
    if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);

    finishTimeoutRef.current = setTimeout(() => {
      setLoading(false);
      setProgress(0);
    }, 400);

    return () => {
      if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
    };
  }, [pathname, searchParams]);

  // Intercept clicks on internal links to start progress
  useEffect(() => {
    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;

      const href = target.getAttribute("href");
      const isTargetBlank = target.getAttribute("target") === "_blank";

      if (
        href &&
        !isTargetBlank &&
        !href.startsWith("#") &&
        !href.startsWith("javascript:") &&
        !href.startsWith("mailto:") &&
        !href.startsWith("tel:") &&
        (href.startsWith("/") || href.startsWith(window.location.origin))
      ) {
        try {
          const url = new URL(href, window.location.origin);
          if (
            url.pathname !== window.location.pathname ||
            url.search !== window.location.search
          ) {
            setLoading(true);
            setProgress(30);

            setTimeout(() => setProgress((prev) => (prev > 0 && prev < 70 ? 70 : prev)), 120);
            setTimeout(() => setProgress((prev) => (prev > 0 && prev < 85 ? 85 : prev)), 300);

            // Auto-safety fallback: if client-side transition finishes without URL change or stalls, clear
            if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
            safetyTimeoutRef.current = setTimeout(() => {
              setProgress(100);
              setTimeout(() => {
                setLoading(false);
                setProgress(0);
              }, 300);
            }, 3000);
          }
        } catch {
          // ignore invalid URLs
        }
      }
    };

    document.addEventListener("click", handleAnchorClick, true);
    return () => {
      document.removeEventListener("click", handleAnchorClick, true);
      if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    };
  }, []);

  if (!loading && progress === 0) return null;

  return (
    <div
      className="fixed top-0 right-0 left-0 h-[3px] z-[99999] pointer-events-none transition-all duration-300 ease-out"
      style={{
        width: `${progress}%`,
        opacity: progress === 100 ? 0 : 1,
      }}
    >
      <div className="h-full w-full bg-gradient-to-r from-primary via-purple-500 to-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
    </div>
  );
}
