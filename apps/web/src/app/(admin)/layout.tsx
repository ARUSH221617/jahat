import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import "katex/dist/katex.min.css";
import { Toaster } from "@/components/ui/admin/toaster";
import { AdminShell } from "@/components/admin/admin-shell";
import { TooltipProvider } from "@/components/ui/admin/tooltip";
import { SessionProvider } from "next-auth/react";
import { SessionMonitor } from "@/components/auth/session-monitor";
import { AdminTopLoader } from "@/components/admin/admin-top-loader";
import { Suspense } from "react";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "Jahat - Educational Institute",
  description:
    "Official online platform for Jahat Educational Institute. Empowering students and cultivating elite talents with practical skills and professional training.",
  keywords: [
    "Jahat",
    "Educational Institute",
    "Elite Training",
    "Programming",
    "Web Design",
    "Office Skills",
    "Konkur Preparation",
  ],
  authors: [{ name: "Jahat Team" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "Jahat - Educational Institute",
    description:
      "Empowering students and cultivating elite talents with practical skills and professional training",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Jahat - Educational Institute",
    description:
      "Empowering students and cultivating elite talents with practical skills and professional training",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body
        className={`antialiased bg-background text-foreground min-h-screen flex flex-col font-sans`}
      >
        <SessionProvider>
          <TooltipProvider>
            <Suspense fallback={null}>
              <AdminTopLoader />
            </Suspense>
            <SessionMonitor />
            <AdminShell>
                {children}
            </AdminShell>
            <Toaster />
          </TooltipProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
