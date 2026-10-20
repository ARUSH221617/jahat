import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/agent/theme-provider";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { SessionMonitor } from "@/components/auth/session-monitor";

export default function AgentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
      enableSystem
    >
      <Toaster position="top-center" />
      <SessionProvider>
        <SessionMonitor />
        {children}
      </SessionProvider>
    </ThemeProvider>
  );
}
