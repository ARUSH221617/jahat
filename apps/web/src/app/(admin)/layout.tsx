import "katex/dist/katex.min.css";
import { Toaster } from "@/components/ui/admin/toaster";
import { AdminShell } from "@/components/admin/admin-shell";
import { TooltipProvider } from "@/components/ui/admin/tooltip";
import { SessionMonitor } from "@/components/auth/session-monitor";
import { AdminTopLoader } from "@/components/admin/admin-top-loader";
import { Suspense } from "react";

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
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
  );
}
