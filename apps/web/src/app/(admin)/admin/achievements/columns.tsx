"use client";

import { Badge } from "@/components/ui/admin/badge";
import { formatAchievementCondition } from "@/lib/achievements";
import { AchievementBadge } from "./achievement-badge";

export interface AchievementRow {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  xpReward: number;
  gemsReward: number;
  conditionType: string;
  conditionValue: number;
  isActive: boolean;
  order: number;
  createdAt: string;
  _count?: { userAchievements: number };
}

export function getAchievementColumns() {
  return [
    {
      key: "title",
      title: "دستاورد و نشان",
      className: "w-[28%]",
      render: (achievement: AchievementRow) => (
        <div className="flex items-center gap-3">
          <AchievementBadge
            icon={achievement.icon}
            color={achievement.color}
            size="sm"
            locked={!achievement.isActive}
          />
          <div className="min-w-0 space-y-0.5">
            <div className="font-bold text-xs sm:text-sm text-foreground truncate">
              {achievement.title}
            </div>
            <div className="font-mono text-[10px] text-muted-foreground tracking-wider">
              {achievement.code}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "condition",
      title: "شرط آزادسازی",
      className: "w-[24%] hidden md:table-cell",
      render: (achievement: AchievementRow) => (
        <span className="text-xs text-muted-foreground">
          {formatAchievementCondition(
            achievement.conditionType,
            achievement.conditionValue
          )}
        </span>
      ),
    },
    {
      key: "rewards",
      title: "پاداش",
      className: "w-[15%]",
      render: (achievement: AchievementRow) => (
        <div className="flex flex-col gap-0.5 font-mono text-[11px]">
          <span className="text-[#ffa100] font-bold">
            {achievement.xpReward.toLocaleString("fa-IR")}+ XP
          </span>
          <span className="text-cyan-600 font-bold">
            {achievement.gemsReward.toLocaleString("fa-IR")}+ الماس
          </span>
        </div>
      ),
    },
    {
      key: "unlockedCount",
      title: "آزاد شده توسط",
      className: "w-[13%] hidden lg:table-cell",
      render: (achievement: AchievementRow) => (
        <span className="text-xs font-bold text-foreground">
          {(achievement._count?.userAchievements ?? 0).toLocaleString("fa-IR")}{" "}
          دانش‌آموز
        </span>
      ),
    },
    {
      key: "isActive",
      title: "وضعیت",
      className: "w-[12%]",
      render: (achievement: AchievementRow) => (
        <Badge variant={achievement.isActive ? "default" : "secondary"}>
          {achievement.isActive ? "فعال" : "غیرفعال"}
        </Badge>
      ),
    },
    {
      key: "order",
      title: "ترتیب",
      className: "w-[8%] hidden xl:table-cell",
      render: (achievement: AchievementRow) => (
        <span className="font-mono text-xs text-muted-foreground">
          {achievement.order.toLocaleString("fa-IR")}
        </span>
      ),
    },
  ];
}
