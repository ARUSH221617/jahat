import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import "@/app/(blog)/blog.css";
import "katex/dist/katex.min.css";
import { Toaster } from "@/components/ui/toaster";
import BlogHeader from "@/components/blog/blog-header";
import BlogFooter from "@/components/blog/blog-footer";
import { ThemeProvider } from "@/components/agent/theme-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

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
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <BlogHeader />
          <main className="flex-1">{children}</main>
          <BlogFooter />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
