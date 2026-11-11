import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/app/globals.css";
import { Toaster } from "@/components/ui/toaster";
import { LayoutProvider } from "@/context/layout-context";
import { SessionProvider } from "next-auth/react";

export const iransans = localFont({
  src: [
    {
      path: "../../public/fonts/iransans/woff2/IRANSansWeb(FaNum)_UltraLight.woff2",
      weight: "200",
      style: "normal",
    },
    {
      path: "../../public/fonts/iransans/woff2/IRANSansWeb(FaNum)_Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/fonts/iransans/woff2/IRANSansWeb(FaNum).woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/iransans/woff2/IRANSansWeb(FaNum)_Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/iransans/woff2/IRANSansWeb(FaNum)_Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/iransans/woff2/IRANSansWeb(FaNum)_Black.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-iransans",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://jahatedu.ir"),
  title: {
    default: "مؤسسه آموزشی جهت | شتاب‌دهنده یادگیری و آموزش مفهومی ریاضی",
    template: "%s | مؤسسه آموزشی جهت",
  },
  description:
    "مؤسسه آموزشی جهت؛ شتاب‌دهنده قدرتمند یادگیری بهتر و رشد دانش‌آموز. آموزش مفهومی و ریشه‌ای ریاضی متوسطه اول (هفتم، هشتم، نهم) و سیستم مطالعه مفهومی برای دانش‌آموزان.",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/logo.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={iransans.variable}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="antialiased bg-background text-foreground min-h-screen flex flex-col font-sans">
        <SessionProvider>
          <LayoutProvider>
            {children}
            <Toaster />
          </LayoutProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
