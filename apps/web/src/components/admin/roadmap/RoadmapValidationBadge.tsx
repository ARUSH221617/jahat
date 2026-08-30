"use client";

import React, { memo } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/admin/badge";
import { cn } from "@/lib/utils";

interface RoadmapValidationBadgeProps {
  cyclicCount: number;
  orphanCount: number;
  totalNodes: number;
  isPublished?: boolean;
}

export const RoadmapValidationBadge = memo(function RoadmapValidationBadge({
  cyclicCount,
  orphanCount,
  totalNodes,
  isPublished,
}: RoadmapValidationBadgeProps) {
  const isValid = cyclicCount === 0 && (orphanCount === 0 || totalNodes <= 1);

  if (totalNodes === 0) {
    return (
      <Badge variant="outline" className="text-xs bg-muted/60 text-muted-foreground border-border gap-1.5 py-1 px-2.5">
        <span>نقشه راه خالی</span>
      </Badge>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {isValid ? (
        <Badge
          variant="outline"
          className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 gap-1.5 py-1 px-2.5 font-medium"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>گراف معتبر و سالم ({totalNodes.toLocaleString("fa-IR")} گره)</span>
        </Badge>
      ) : (
        <div className="flex items-center gap-1.5">
          {cyclicCount > 0 && (
            <Badge
              variant="outline"
              className="text-xs bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30 gap-1 py-1 px-2 font-medium animate-pulse"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{cyclicCount.toLocaleString("fa-IR")} وابستگی دوری</span>
            </Badge>
          )}
          {orphanCount > 0 && (
            <Badge
              variant="outline"
              className="text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1 py-1 px-2 font-medium"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{orphanCount.toLocaleString("fa-IR")} گره رها شده</span>
            </Badge>
          )}
        </div>
      )}

      {isPublished && (
        <Badge className="text-xs bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 py-1 px-2.5">
          منتشر شده
        </Badge>
      )}
    </div>
  );
});
