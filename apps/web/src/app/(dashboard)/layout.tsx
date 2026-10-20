import Navigation from "@/components/navigation";
import { DashboardFooter } from "@/components/dashboard-footer";

export default function DashboardRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Navigation />
      <main className="flex-1">{children}</main>
      <DashboardFooter />
    </>
  );
}
