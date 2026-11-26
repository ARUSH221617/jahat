import { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";
import { DRDrillResult } from "@/types/backups";
import { DrillsClient } from "./DrillsClient";

export const metadata: Metadata = {
  title: "آزمایشگاه شبیه‌سازی و آزمون‌های بحران (DR Drills) | پنل مدیریت جهت",
  description: "اجرای آزمون‌های دوره‌ای غیرمخرب بر روی کانتینرهای موقت ایزوله بدون تاثیر منفی بر ترافیک کاربران زنده.",
};

export const dynamic = "force-dynamic";

export default async function DrillsPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";

  const canAccess =
    (await hasPermission(role, "backups.view")) ||
    (await hasPermission(role, "settings.access"));

  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  let initialDrills: DRDrillResult[] = [];

  try {
    const liveData = await coreApiFetch<{ success: boolean; drills: DRDrillResult[] }>(
      "/api/v1/admin/backups"
    ).catch(() => null);

    if (liveData?.drills) {
      initialDrills = liveData.drills;
    }
  } catch (err: any) {
    console.warn("Could not fetch drills from core API, using local fallback:", err?.message || err);
  }

  return (
    <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      <DrillsClient initialDrills={initialDrills} />
    </div>
  );
}
