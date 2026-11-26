"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

interface BlogThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
}

const STORAGE_KEY = "blog-theme";

const BlogThemeContext = React.createContext<BlogThemeContextValue | undefined>(
  undefined
);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/**
 * Scoped theme provider for the blog section.
 * Applies the `.dark` class only to the blog wrapper element so toggling
 * dark mode in the blog never affects the home page or other routes.
 */
export function BlogThemeProvider({
  children,
  defaultTheme = "system",
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
}) {
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = React.useState<ResolvedTheme>("light");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setSystemTheme(getSystemTheme());

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) as Theme | null;
      if (stored === "light" || stored === "dark" || stored === "system") {
        setThemeState(stored);
      }
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setSystemTheme(media.matches ? "dark" : "light");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const setTheme = React.useCallback((nextTheme: Theme) => {
    setThemeState(nextTheme);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const resolvedTheme: ResolvedTheme = !mounted
    ? "light"
    : theme === "system"
      ? systemTheme
      : theme;

  const value = React.useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );

  return (
    <BlogThemeContext.Provider value={value}>
      <div
        className={cn(
          "min-h-screen flex flex-col bg-background text-foreground",
          resolvedTheme === "dark" && "dark"
        )}
      >
        {children}
      </div>
    </BlogThemeContext.Provider>
  );
}

/**
 * Hook to access and update the blog-scoped theme.
 */
export function useBlogTheme(): BlogThemeContextValue {
  const ctx = React.useContext(BlogThemeContext);
  if (!ctx) {
    throw new Error("useBlogTheme must be used within a BlogThemeProvider");
  }
  return ctx;
}
