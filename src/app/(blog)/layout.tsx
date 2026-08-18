import type { Metadata } from "next";
import "@/app/globals.css";
import "@/app/(blog)/blog.css";
import "katex/dist/katex.min.css";
import { Toaster } from "@/components/ui/toaster";
import BlogHeader from "@/components/blog/blog-header";
import BlogFooter from "@/components/blog/blog-footer";
import { ThemeProvider } from "@/components/agent/theme-provider";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://jahat.ir"),
  title: {
    default: "وبلاگ | مؤسسه آموزشی جهت",
    template: "%s | جهت",
  },
  description:
    "دیدگاه‌ها و مقالات درباره آموزش، فناوری و یادگیری در مؤسسه جهت.",
  icons: { icon: "/logo.svg" },
  alternates: { canonical: "/blog" },
};

export default function BlogLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body
        className={`antialiased bg-background text-foreground min-h-screen flex flex-col overflow-x-hidden`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <BlogHeader />
          <main className="flex-1 min-w-0 w-full overflow-x-hidden">{children}</main>
          <BlogFooter />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
