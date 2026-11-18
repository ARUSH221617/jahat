"use client";

import {
  Award,
  BookOpen,
  Brain,
  Clock,
  Flame,
  Gem,
  GraduationCap,
  Heart,
  HelpCircle,
  Medal,
  Rocket,
  Shield,
  Star,
  Timer,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const ACHIEVEMENT_ICON_COMPONENTS: Record<string, LucideIcon> = {
  quiz_rounded: HelpCircle,
  local_fire_department_rounded: Flame,
  shield_rounded: Shield,
  bolt_rounded: Zap,
  auto_stories_rounded: BookOpen,
  emoji_events_rounded: Trophy,
  star_rounded: Star,
  military_tech_rounded: Medal,
  workspace_premium_rounded: Award,
  psychology_rounded: Brain,
  rocket_launch_rounded: Rocket,
  diamond_rounded: Gem,
  school_rounded: GraduationCap,
  timer_rounded: Timer,
  favorite_rounded: Heart,
};

export function getAchievementIcon(icon: string): LucideIcon {
  return ACHIEVEMENT_ICON_COMPONENTS[icon] || Award;
}

interface AchievementBadgeProps {
  icon: string;
  color: string;
  size?: "sm" | "md" | "lg";
  locked?: boolean;
  className?: string;
}

const sizeMap = {
  sm: { box: "h-9 w-9", icon: "h-4 w-4" },
  md: { box: "h-12 w-12", icon: "h-6 w-6" },
  lg: { box: "h-24 w-24", icon: "h-11 w-11" },
};

export function AchievementBadge({
  icon,
  color,
  size = "md",
  locked = false,
  className,
}: AchievementBadgeProps) {
  const Icon = getAchievementIcon(icon);
  const dimensions = sizeMap[size];
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#3B82F6";
  const isImageIcon =
    typeof icon === "string" &&
    (icon.startsWith("http") || icon.startsWith("data:image"));

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center shrink-0 border transition overflow-hidden",
        dimensions.box,
        className
      )}
      style={
        locked
          ? {
              backgroundColor: "rgba(148, 163, 184, 0.15)",
              borderColor: "rgba(148, 163, 184, 0.4)",
              color: "#94a3b8",
            }
          : {
              backgroundColor: `${safeColor}1F`,
              borderColor: safeColor,
              color: safeColor,
              boxShadow: `0 0 14px ${safeColor}33`,
            }
      }
    >
      {isImageIcon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={icon}
          alt="achievement icon"
          className={cn(dimensions.icon, "object-contain")}
          style={{ width: "100%", height: "100%", padding: "18%" }}
        />
      ) : (
        <Icon className={dimensions.icon} />
      )}
    </div>
  );
}
