"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function AdminTopLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  // When pathname or search params change, complete the bar animation
  useEffect(() => {
    if (loading) {
      setProgress(100);
      const timer = setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [pathname, searchParams]);

  // Intercept click on internal links to trigger start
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
        !href.startsWith("mailto:") &&
        !href.startsWith("tel:") &&
        (href.startsWith("/") || href.startsWith(window.location.origin))
      ) {
        const url = new URL(href, window.location.origin);
        // If navigating to a different pathname/search
        if (
          url.pathname !== window.location.pathname ||
          url.search !== window.location.search
        ) {
          setLoading(true);
          setProgress(25);
          setTimeout(() => setProgress((prev) => (prev < 80 ? 65 : prev)), 150);
          setTimeout(() => setProgress((prev) => (prev < 90 ? 85 : prev)), 400);
        }
      }
    };

    document.addEventListener("click", handleAnchorClick, true);
    return () => {
      document.removeEventListener("click", handleAnchorClick, true);
    };
  }, []);

  if (!loading && progress === 0) return null;

  return (
    <div
      className="fixed top-0 right-0 left-0 h-[3px] z-[99999] pointer-events-none transition-all duration-300"
      style={{
        width: `${progress}%`,
        opacity: progress === 100 ? 0 : 1,
      }}
    >
      <div className="h-full w-full bg-gradient-to-l from-[#219ebc] via-sky-400 to-[#219ebc] shadow-[0_0_10px_#219ebc]" />
    </div>
  );
}
