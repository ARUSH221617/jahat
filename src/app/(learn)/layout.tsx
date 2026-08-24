import type { Metadata } from "next";
import "@/app/globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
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
    >
      <body className="antialiased bg-slate-900 text-slate-100 min-h-screen">
        <main className="min-h-screen">{children}</main>
        <Toaster />
      </body>
    </html>
  );
}
