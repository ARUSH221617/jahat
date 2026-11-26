import { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { db } from "@/lib/db";
import { getCategorizedTablesDirect, getMilestonesDirect } from "@/lib/backups-schema";
import { BackupsDashboardClient } from "./BackupsDashboardClient";
import {
  BackupJob,
  BackupTelemetry,
  DRDrillResult,
  CategorizedTablesResponse,
  MilestonesResponse,
  CategorizedTableGroup,
  AcademicMarker,
  EMPTY_TELEMETRY,
} from "@/types/backups";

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

  let telemetry: BackupTelemetry = EMPTY_TELEMETRY;
  let backups: BackupJob[] = [];
  let drills: DRDrillResult[] = [];
  let categories: CategorizedTableGroup[] = [];
  let markers: AcademicMarker[] = [];
  let currentLsn: string | undefined = undefined;

  try {
    const [liveTelemetry, liveBackupsData, liveTablesData, liveMilestonesData] =
      await Promise.all([
        coreApiFetch<BackupTelemetry>("/api/v1/admin/backups/telemetry").catch(() => null),
        coreApiFetch<{ success: boolean; backups: BackupJob[]; drills: DRDrillResult[] }>(
          "/api/v1/admin/backups"
        ).catch(() => null),
        coreApiFetch<CategorizedTablesResponse>("/api/v1/admin/backups/tables").catch(() => null),
        coreApiFetch<MilestonesResponse>("/api/v1/admin/backups/milestones").catch(() => null),
      ]);

    if (liveTelemetry) telemetry = liveTelemetry;
    if (liveBackupsData?.backups) backups = liveBackupsData.backups;
    if (liveBackupsData?.drills) drills = liveBackupsData.drills;
    if (liveTablesData?.categories && liveTablesData.categories.length > 0) {
      categories = liveTablesData.categories;
    }
    if (liveMilestonesData?.markers && liveMilestonesData.markers.length > 0) {
      markers = liveMilestonesData.markers;
    }
    if (liveMilestonesData?.currentLsn) currentLsn = liveMilestonesData.currentLsn;
  } catch (err: any) {
    console.warn("SSR Core API fetch for backups failed, falling back to direct database stats:", err?.message || err);
  }

  // Resilient fallback: Ensure categories and milestones are never empty
  if (categories.length === 0) {
    try {
      const directTables = await getCategorizedTablesDirect(db);
      categories = directTables.categories;
    } catch {}
  }

  if (markers.length === 0) {
    try {
      const directMilestones = await getMilestonesDirect(db);
      markers = directMilestones.markers;
      if (!currentLsn) currentLsn = directMilestones.currentLsn;
    } catch {}
  }

  return (
    <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      <BackupsDashboardClient
        initialTelemetry={telemetry}
        initialBackups={backups}
        initialDrills={drills}
        initialCategories={categories}
        initialMarkers={markers}
        initialLsn={currentLsn}
      />
    </div>
  );
}
