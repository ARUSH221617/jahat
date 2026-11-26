"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { DRDrillResult } from "@/types/backups";
import { ChaosDrillStudio } from "../components/ChaosDrillStudio";

interface DrillsClientProps {
  initialDrills?: DRDrillResult[];
}

export function DrillsClient({ initialDrills = [] }: DrillsClientProps) {
  const [drills, setDrills] = useState<DRDrillResult[]>(initialDrills);
  const [isDrillRunning, setIsDrillRunning] = useState(false);

  const handleLaunchDrill = async (
    drillType: "SYNTHETIC_RESTORE" | "KEY_CONTINUITY" | "TABLE_DROP_PITR"
  ): Promise<DRDrillResult> => {
    setIsDrillRunning(true);
    try {
      const res = await fetch("/api/admin/backups/dr-drill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drillType }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || "خطا در اجرای مانور بازیابی");
      }

      const drillResult: DRDrillResult = await res.json();
      setDrills((prev) => [drillResult, ...prev]);
      return drillResult;
    } catch (err: any) {
      toast.error(err.message || "خطا در اجرای مانور بازیابی");
      throw err;
    } finally {
      setIsDrillRunning(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <Link
          href="/admin/settings/backups"
          className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground transition"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به مرکز پشتیبان‌گیری</span>
        </Link>

        <span className="text-[11px] font-semibold text-muted-foreground">
          آزمایشگاه ایزوله مهندسی آشوب و بازیابی بحران
        </span>
      </div>

      {/* Main Chaos Studio Component */}
      <ChaosDrillStudio
        recentDrills={drills}
        onLaunchDrill={handleLaunchDrill}
        isRunning={isDrillRunning}
      />
    </div>
  );
}
