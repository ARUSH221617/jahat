import React from "react";

export default function BackupsLoading() {
  return (
    <div
      className="space-y-6 pb-12 animate-pulse"
      dir="rtl"
    >
      {/* 1. Header & 4 Stat Cards Skeleton (matching BackupHeaderStats) */}
      <div className="rounded-[28px] bg-card border border-border/80 p-6 space-y-6 shadow-2xs">
        {/* Top Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/60">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-[20px] bg-muted shrink-0" />
            <div className="space-y-2">
              <div className="h-6 w-64 rounded-md bg-muted" />
              <div className="h-3 w-80 rounded-md bg-muted/60" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-[16px] bg-muted" />
            <div className="h-10 w-36 rounded-[18px] bg-muted" />
            <div className="h-10 w-44 rounded-[18px] bg-muted" />
          </div>
        </div>

        {/* 4 Metric Squircle Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-[22px] bg-muted/30 border border-border/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-24 rounded-md bg-muted" />
                <div className="w-7 h-7 rounded-[12px] bg-muted" />
              </div>
              <div className="h-7 w-28 rounded-lg bg-muted" />
              <div className="h-3 w-36 rounded-md bg-muted/60" />
            </div>
          ))}
        </div>

        {/* Storage Breakdown Skeleton Bar */}
        <div className="rounded-[20px] bg-muted/20 border border-border/50 p-4 space-y-2.5">
          <div className="flex justify-between items-center">
            <div className="h-3.5 w-48 rounded-md bg-muted" />
            <div className="h-3.5 w-28 rounded-md bg-muted" />
          </div>
          <div className="h-3.5 w-full rounded-full bg-muted/60" />
        </div>
      </div>

      {/* 2. Inventory Table Skeleton (matching BackupTableList) */}
      <div className="rounded-[28px] border border-border/80 overflow-hidden shadow-2xs space-y-3 p-5 bg-card">
        {/* Table Toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pb-3 border-b border-border/60">
          <div className="h-9 w-72 rounded-[16px] bg-muted" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 rounded-[14px] bg-muted" />
            <div className="h-8 w-20 rounded-[14px] bg-muted" />
            <div className="h-8 w-20 rounded-[14px] bg-muted" />
            <div className="h-8 w-8 rounded-[12px] bg-muted" />
          </div>
        </div>

        {/* Table Rows Skeleton */}
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-16 rounded-[18px] bg-muted/25 border border-border/40 flex items-center justify-between px-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-full bg-muted" />
              <div className="space-y-1">
                <div className="h-3.5 w-36 rounded-md bg-muted" />
                <div className="h-2.5 w-20 rounded-md bg-muted/60" />
              </div>
            </div>
            <div className="h-3.5 w-28 rounded-md bg-muted hidden sm:block" />
            <div className="h-3.5 w-24 rounded-md bg-muted hidden md:block" />
            <div className="h-6 w-20 rounded-full bg-muted" />
            <div className="h-8 w-24 rounded-[14px] bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
