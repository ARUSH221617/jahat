import { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { BackupsDashboardClient } from "./BackupsDashboardClient";
import {
  INITIAL_TELEMETRY,
  INITIAL_BACKUP_JOBS,
  INITIAL_DRILL_RESULTS,
} from "./mockData";

export const metadata: Metadata = {
  title: "مرکز پشتیبان‌گیری و تاب‌آوری اضطراری (DR) | پنل مدیریت جهت",
  description:
    "مرکز فرماندهی بازیابی نقطه در زمان (PITR)، آزمون‌های مهندسی آشوب و بررسی پیشرفته پایگاه داده سامانه آموزشی جهت.",
};

export const dynamic = "force-dynamic";

export default async function BackupsPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";

  const canAccess =
    (await hasPermission(role, "backups.view")) ||
    (await hasPermission(role, "settings.access"));

  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  return (
    <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      <BackupsDashboardClient
        initialTelemetry={INITIAL_TELEMETRY}
        initialBackups={INITIAL_BACKUP_JOBS}
        initialDrills={INITIAL_DRILL_RESULTS}
      />
    </div>
  );
}
