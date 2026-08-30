"use client";

import React, { memo } from "react";
import { RoadmapNodeType, NodeUnlockType } from "@prisma/client";
import {
  Video,
  BookOpen,
  HelpCircle,
  Swords,
  Award,
  Users,
  CheckSquare,
  Sparkles,
  Gem,
  Lock,
  Link as LinkIcon,
  Trash2,
  Settings,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/admin/badge";
import { cn } from "@/lib/utils";

export interface RoadmapNodeData {
  id: string;
  title: string;
  description?: string | null;
  type: RoadmapNodeType;
  order: number;
  positionX: number;
  positionY: number;
  xpReward: number;
  gemsReward: number;
  isRequired: boolean;
  unlockType: NodeUnlockType;
  unlockScore?: number | null;
  requiredNodeId?: string | null;
  chapterId?: string | null;
  lessonId?: string | null;
  examId?: string | null;
  config?: any;
  // Computed runtime fields
  hasCyclicError?: boolean;
  isOrphan?: boolean;
}

interface RoadmapNodeCardProps {
  node: RoadmapNodeData;
  isSelected?: boolean;
  isConnectingSource?: boolean;
  isValidConnectionTarget?: boolean;
  onSelect: (node: RoadmapNodeData) => void;
  onStartConnect: (node: RoadmapNodeData, e: React.MouseEvent) => void;
  onCompleteConnect: (node: RoadmapNodeData, e: React.MouseEvent) => void;
  onDelete: (node: RoadmapNodeData) => void;
  onInspect: (node: RoadmapNodeData) => void;
}

export const NODE_CONFIGS: Record<
  RoadmapNodeType,
  {
    label: string;
    icon: React.ElementType;
    badgeBg: string;
    badgeText: string;
    borderColor: string;
    glowColor: string;
    accentBg: string;
  }
> = {
  VIDEO_LESSON: {
    label: "درس ویدیویی",
    icon: Video,
    badgeBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    badgeText: "ویدیو",
    borderColor: "border-blue-500/30 hover:border-blue-500",
    glowColor: "group-hover:shadow-blue-500/20",
    accentBg: "bg-blue-500/10 text-blue-600",
  },
  READING_LESSON: {
    label: "درس متنی / اسلاید",
    icon: BookOpen,
    badgeBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    badgeText: "متن",
    borderColor: "border-emerald-500/30 hover:border-emerald-500",
    glowColor: "group-hover:shadow-emerald-500/20",
    accentBg: "bg-emerald-500/10 text-emerald-600",
  },
  MINI_EXAM: {
    label: "آزمونک مرحله‌ای",
    icon: HelpCircle,
    badgeBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    badgeText: "کوئیز",
    borderColor: "border-amber-500/30 hover:border-amber-500",
    glowColor: "group-hover:shadow-amber-500/20",
    accentBg: "bg-amber-500/10 text-amber-600",
  },
  BOSS_BATTLE: {
    label: "نبرد با غول (Boss Battle)",
    icon: Swords,
    badgeBg: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    badgeText: "باس‌بتل",
    borderColor: "border-purple-500/40 hover:border-purple-500",
    glowColor: "group-hover:shadow-purple-500/30",
    accentBg: "bg-purple-500/10 text-purple-600",
  },
  FINAL_EXAM: {
    label: "آزمون جامع نهایی",
    icon: Award,
    badgeBg: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    badgeText: "آزمون نهایی",
    borderColor: "border-rose-500/40 hover:border-rose-500",
    glowColor: "group-hover:shadow-rose-500/30",
    accentBg: "bg-rose-500/10 text-rose-600",
  },
  CONSULTATION: {
    label: "وبینار / مشاوره",
    icon: Users,
    badgeBg: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
    badgeText: "مشاوره",
    borderColor: "border-cyan-500/30 hover:border-cyan-500",
    glowColor: "group-hover:shadow-cyan-500/20",
    accentBg: "bg-cyan-500/10 text-cyan-600",
  },
  TASK: {
    label: "تسک و پروژه عملی",
    icon: CheckSquare,
    badgeBg: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
    badgeText: "تسک",
    borderColor: "border-teal-500/30 hover:border-teal-500",
    glowColor: "group-hover:shadow-teal-500/20",
    accentBg: "bg-teal-500/10 text-teal-600",
  },
};

export const RoadmapNodeCard = memo(function RoadmapNodeCard({
  node,
  isSelected,
  isConnectingSource,
  isValidConnectionTarget,
  onSelect,
  onStartConnect,
  onCompleteConnect,
  onDelete,
  onInspect,
}: RoadmapNodeCardProps) {
  const conf = NODE_CONFIGS[node.type] || NODE_CONFIGS.VIDEO_LESSON;
  const Icon = conf.icon;

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node);
      }}
      style={{
        transform: `translate3d(${node.positionX}px, ${node.positionY}px, 0)`,
        width: "260px",
      }}
      className={cn(
        "absolute top-0 left-0 select-none cursor-grab active:cursor-grabbing",
        "bg-card/95 backdrop-blur-md rounded-2xl p-3.5 shadow-md border-2 transition-all duration-200 group",
        conf.borderColor,
        isSelected && "ring-2 ring-primary border-primary shadow-lg scale-[1.02]",
        isConnectingSource && "ring-2 ring-amber-500 border-amber-500 animate-pulse",
        isValidConnectionTarget && "ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/20",
        node.hasCyclicError && "border-red-500 ring-2 ring-red-500/50 bg-red-50/10",
        conf.glowColor
      )}
    >
      {/* Top Port: Inbound prerequisite connector */}
      <button
        type="button"
        title="پورت ورودی (اتصال پیش‌نیاز به این گره)"
        onClick={(e) => {
          e.stopPropagation();
          onCompleteConnect(node, e);
        }}
        className={cn(
          "absolute -top-3.5 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full border-2 bg-background flex items-center justify-center transition-transform hover:scale-125 z-10",
          node.requiredNodeId
            ? "border-primary text-primary"
            : "border-muted-foreground/40 text-muted-foreground/60 hover:border-primary hover:text-primary",
          isValidConnectionTarget && "scale-125 border-emerald-500 text-emerald-600 bg-emerald-100 dark:bg-emerald-950"
        )}
      >
        <div className="w-2 h-2 rounded-full bg-current" />
      </button>

      {/* Header with Type Badge, Order & Actions */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-mono font-bold bg-muted px-1.5 py-0.5 rounded-md text-muted-foreground">
            #{(node.order + 1).toLocaleString("fa-IR")}
          </span>
          <Badge variant="outline" className={cn("text-[10px] px-2 py-0.5 border font-semibold", conf.badgeBg)}>
            <Icon className="w-3 h-3 ml-1 inline-block" />
            {conf.badgeText}
          </Badge>
        </div>

        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            title="تنظیمات و مشخصات گره"
            onClick={(e) => {
              e.stopPropagation();
              onInspect(node);
            }}
            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="حذف گره"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(node);
            }}
            className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Title */}
      <div className="mb-2">
        <h4 className="font-bold text-xs text-foreground line-clamp-1 leading-snug" title={node.title}>
          {node.title}
        </h4>
        {node.description && (
          <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5" title={node.description}>
            {node.description}
          </p>
        )}
      </div>

      {/* Warnings: Loop or Orphan */}
      {node.hasCyclicError && (
        <div className="flex items-center gap-1 text-[10px] text-red-600 bg-red-500/10 p-1.5 rounded-md mb-2">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>حلقه وابستگی نامتناهی شناسایی شد!</span>
        </div>
      )}

      {node.isOrphan && node.order > 0 && (
        <div className="flex items-center gap-1 text-[10px] text-amber-600 bg-amber-500/10 p-1.5 rounded-md mb-2">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>گره رها شده (بدون اتصال پیش‌نیاز)</span>
        </div>
      )}

      {/* Footer Info: XP, Gems, Criteria */}
      <div className="flex items-center justify-between pt-2 border-t border-border/50 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-0.5 text-amber-500 font-semibold">
            <Sparkles className="w-3 h-3" />
            {node.xpReward} XP
          </span>
          <span className="flex items-center gap-0.5 text-cyan-500 font-semibold">
            <Gem className="w-3 h-3" />
            {node.gemsReward}
          </span>
        </div>

        <div className="flex items-center gap-1 text-muted-foreground/80">
          {node.unlockType === "MIN_SCORE" ? (
            <span className="bg-muted px-1.5 py-0.5 rounded text-[9px]">
              نمره: {node.unlockScore || 50}٪
            </span>
          ) : node.unlockType === "MANUAL_BY_ADMIN" ? (
            <span className="bg-muted px-1.5 py-0.5 rounded text-[9px] flex items-center gap-0.5">
              <Lock className="w-2.5 h-2.5" />
              دستی
            </span>
          ) : (
            <span className="bg-muted px-1.5 py-0.5 rounded text-[9px]">
              اتمام قبلی
            </span>
          )}
        </div>
      </div>

      {/* Bottom Port: Outbound connector */}
      <button
        type="button"
        title="پورت خروجی (کلیک کنید و به نود بعدی متصل نمایید)"
        onClick={(e) => {
          e.stopPropagation();
          onStartConnect(node, e);
        }}
        className={cn(
          "absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full border-2 bg-background flex items-center justify-center transition-transform hover:scale-125 z-10",
          isConnectingSource
            ? "border-amber-500 text-amber-500 bg-amber-50 dark:bg-amber-950 scale-125"
            : "border-primary/60 text-primary hover:border-primary hover:bg-primary/10"
        )}
      >
        <LinkIcon className="w-3 h-3" />
      </button>
    </div>
  );
});
