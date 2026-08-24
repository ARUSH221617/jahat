import type { Metadata } from "next";
import "@/app/globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://jahatedu.ir"),
  title: "میز یادگیری | مؤسسه آموزشی جهت",
  description: "داشبورد یادگیری و مشاهده ویدیوهای دوره مؤسسه آموزشی جهت.",
};

export default function LearnLayout({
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
      <body className="antialiased bg-slate-50 text-slate-900 font-sans min-h-screen flex flex-col selection:bg-[#219ebc]/20 selection:text-[#004e75]">
        <main className="flex-1 min-h-screen">{children}</main>
        <Toaster />
      </body>
    </html>
  );
}


