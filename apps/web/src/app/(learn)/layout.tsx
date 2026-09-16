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
      className="dark"
    >
      <body className="antialiased bg-background text-foreground font-sans min-h-screen flex flex-col selection:bg-primary/20 selection:text-primary">
        <main className="flex-1 min-h-screen bg-background">{children}</main>
        <Toaster />
      </body>
    </html>
  );
}


