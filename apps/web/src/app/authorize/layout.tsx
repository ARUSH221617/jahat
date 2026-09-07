import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "مجوز اتصال MCP | مؤسسه آموزشی جهت",
  description: "مجوز اتصال کلاینت به سرور MCP سامانه جهات",
};

export default function AuthorizeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground min-h-screen flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
