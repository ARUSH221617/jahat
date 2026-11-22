import { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { BackupsDashboardClient } from "./BackupsDashboardClient";
import {
  INITIAL_TELEMETRY,
  INITIAL_BACKUP_JOBS,
  INITIAL_DRILL_RESULTS,
} from "./mockData";
import { BackupJob, BackupTelemetry, DRDrillResult } from "@/types/backups";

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

  let telemetry: BackupTelemetry = INITIAL_TELEMETRY;
  let backups: BackupJob[] = INITIAL_BACKUP_JOBS;
  let drills: DRDrillResult[] = INITIAL_DRILL_RESULTS;

  try {
    const [liveTelemetry, liveBackupsData] = await Promise.all([
      coreApiFetch<BackupTelemetry>("/api/v1/admin/backups/telemetry"),
      coreApiFetch<{ success: boolean; backups: BackupJob[]; drills: DRDrillResult[] }>("/api/v1/admin/backups"),
    ]);

    if (liveTelemetry) telemetry = liveTelemetry;
    if (liveBackupsData?.backups) backups = liveBackupsData.backups;
    if (liveBackupsData?.drills) drills = liveBackupsData.drills;
  } catch (err: any) {
    console.warn("SSR Core API fetch for backups failed, falling back to seed data:", err?.message || err);
  }

  return (
    <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      <BackupsDashboardClient
        initialTelemetry={telemetry}
        initialBackups={backups}
        initialDrills={drills}
      />
    </div>
  );
}
