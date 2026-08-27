import type { Metadata } from "next";
import "@/app/globals.css";
import { Toaster } from "@/components/ui/toaster";
import Navigation from "@/components/navigation";
import { DashboardFooter } from "@/components/dashboard-footer";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://jahatedu.ir"),
  title: "پنل کاربری | مؤسسه آموزشی جهت",
  description: "پنل آموزشی و مدیریت یادگیری مؤسسه آموزشی جهت.",
};

export default function DashboardRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <body
        className={`antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <Navigation />
        <main className="flex-1">{children}</main>
        <DashboardFooter />
        <Toaster />
      </body>
    </html>
  );
}
