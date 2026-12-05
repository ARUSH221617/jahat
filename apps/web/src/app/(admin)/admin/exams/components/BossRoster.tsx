"use client";

import * as React from "react";
import { useId } from "react";
import {
  BrainCircuit,
  Flame,
  Hourglass,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/admin/label";
import { Switch } from "@/components/ui/admin/switch";
import { BOSS_LIST } from "@/lib/constants/bosses";
import type { PredefinedBossType } from "./exam-form.types";

/** Each boss's own hue, used for its icon and selected state. */
const BOSS_HUES: Record<PredefinedBossType, string> = {
  MATH_GOLEM: "#ffa100",
  SHADOW_ALGEBRA: "#7122fa",
  VECTOR_DRAGON: "#ff647c",
  CHRONO_TITAN: "#0381fe",
  LOGIC_BEAST: "#00c9a7",
};

/** The icon each boss declares in `lib/constants/bosses`. */
const BOSS_ICONS: Record<string, React.ReactNode> = {
  ShieldAlert: <ShieldAlert className="size-5" />,
  Flame: <Flame className="size-5" />,
  Zap: <Zap className="size-5" />,
  Hourglass: <Hourglass className="size-5" />,
  BrainCircuit: <BrainCircuit className="size-5" />,
};

/**
 * Arrow key → how far to move through the roster. The admin is RTL, so
 * the cells run right to left: Right points at an earlier boss.
 */
const ARROW_STEPS: Record<string, number> = {
  ArrowRight: -1,
  ArrowLeft: 1,
  ArrowUp: -1,
  ArrowDown: 1,
};

/** "غول سنگی محاسبات (Math Golem)" → "غول سنگی محاسبات". */
export function persianTitle(title: string): string {
  return title.replace(/\s*\(.*?\)\s*$/, "").trim();
}

/**
 * Boss picker as a radio group. Exactly one boss belongs to an exam, so
 * the five of them sit in a single segmented strip: arrow keys move the
 * choice, and the chosen boss's description is shown beneath it.
 */
export function BossRoster({
  value,
  onChange,
}: {
  value: PredefinedBossType | null;
  onChange: (boss: PredefinedBossType) => void;
}) {
  const groupId = useId();
  const selected = BOSS_LIST.find((b) => b.type === value) ?? null;

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = ARROW_STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = (index + step + BOSS_LIST.length) % BOSS_LIST.length;
    const nextType = BOSS_LIST[next].type;
    onChange(nextType);
    document.getElementById(`${groupId}-${nextType}`)?.focus();
  };

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="غول آزمون"
        className="flex overflow-x-auto rounded-[24px] border border-border/70 bg-muted/30 p-1.5"
      >
        {BOSS_LIST.map((boss, index) => {
          const isSelected = boss.type === value;
          const hue = BOSS_HUES[boss.type];
          const isTabStop = isSelected || (value === null && index === 0);

          return (
            <button
              key={boss.type}
              id={`${groupId}-${boss.type}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isTabStop ? 0 : -1}
              onClick={() => onChange(boss.type)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={cn(
                "flex min-w-[9.5rem] flex-1 cursor-pointer flex-col items-center gap-2 rounded-[18px] px-3 py-4 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0381fe]/40",
                // A hairline between cells; the selected cell reads as lifted.
                index > 0 && "border-s border-border/60",
                isSelected ? "bg-card shadow-xs" : "hover:bg-card/60",
              )}
            >
              <span
                aria-hidden="true"
                className="flex size-10 items-center justify-center rounded-[16px] border transition-colors"
                style={{
                  backgroundColor: isSelected ? `${hue}1f` : "transparent",
                  borderColor: isSelected ? `${hue}55` : "transparent",
                  color: hue,
                }}
              >
                {BOSS_ICONS[boss.iconName] ?? <BrainCircuit className="size-5" />}
              </span>
              <span className="text-xs font-bold leading-tight text-foreground">
                {persianTitle(boss.title)}
              </span>
              <bdi dir="ltr" className="font-mono text-[10px] text-muted-foreground">
                {boss.titleEn}
              </bdi>
            </button>
          );
        })}
      </div>

      <p className="min-h-10 text-[11px] leading-relaxed text-muted-foreground">
        {selected ? (
          <>
            <span className="font-bold text-foreground">
              {persianTitle(selected.title)}:{" "}
            </span>
            {selected.description}
          </>
        ) : (
          "هنوز غولی انتخاب نشده است."
        )}
      </p>
    </div>
  );
}

/** The "let the app pick" alternative to choosing a boss. */
export function RandomBossSwitch({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-[20px] border border-border/50 bg-muted/30 p-4">
      <div className="space-y-1">
        <Label htmlFor={id} className="cursor-pointer text-xs font-bold text-foreground">
          انتخاب تصادفی غول
        </Label>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          در زمان شروع آزمون برای هر دانش‌آموز یکی از غول‌ها به صورت خودکار تخصیص می‌یابد.
        </p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
