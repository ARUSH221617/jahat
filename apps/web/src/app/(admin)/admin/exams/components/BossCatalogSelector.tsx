"use client";

import React from "react";
import { BOSS_LIST, PredefinedBossType, BossPreset } from "@/lib/constants/bosses";
import { Card, CardContent } from "@/components/ui/admin/card";
import { Badge } from "@/components/ui/admin/badge";
import { Switch } from "@/components/ui/admin/switch";
import { Label } from "@/components/ui/admin/label";
import { ShieldAlert, Flame, Zap, Hourglass, BrainCircuit, Shuffle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const bossIcons: Record<string, React.ReactNode> = {
  ShieldAlert: <ShieldAlert className="w-5 h-5 text-amber-500" />,
  Flame: <Flame className="w-5 h-5 text-purple-500" />,
  Zap: <Zap className="w-5 h-5 text-rose-500" />,
  Hourglass: <Hourglass className="w-5 h-5 text-cyan-500" />,
  BrainCircuit: <BrainCircuit className="w-5 h-5 text-emerald-500" />,
};

interface BossCatalogSelectorProps {
  selectedBoss: PredefinedBossType | null;
  onSelectBoss: (boss: PredefinedBossType | null) => void;
  isRandomBoss: boolean;
  onToggleRandomBoss: (random: boolean) => void;
}

export function BossCatalogSelector({
  selectedBoss,
  onSelectBoss,
  isRandomBoss,
  onToggleRandomBoss,
}: BossCatalogSelectorProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-muted/40 rounded-[20px] border border-border/60">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center">
            <Shuffle className="w-4 h-4" />
          </div>
          <div>
            <Label htmlFor="random-boss-switch" className="text-sm font-bold text-foreground cursor-pointer">
              انتخاب تصادفی غول (Random Boss)
            </Label>
            <p className="text-xs text-muted-foreground">
              در زمان شروع آزمون برای هر دانش‌آموز یکی از غول‌ها به صورت خودکار تخصیص می‌یابد.
            </p>
          </div>
        </div>
        <Switch
          id="random-boss-switch"
          checked={isRandomBoss}
          onCheckedChange={(checked) => {
            onToggleRandomBoss(checked);
            if (checked) {
              onSelectBoss(null);
            }
          }}
        />
      </div>

      {!isRandomBoss && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
          {BOSS_LIST.map((boss) => {
            const isSelected = selectedBoss === boss.type;
            return (
              <div
                key={boss.type}
                onClick={() => onSelectBoss(boss.type)}
                className={cn(
                  "relative group cursor-pointer rounded-[22px] border transition-all duration-200 overflow-hidden select-none",
                  isSelected
                    ? "border-[#0381fe] bg-[#0381fe]/5 shadow-sm ring-2 ring-[#0381fe]/20"
                    : "border-border/60 bg-card hover:border-border hover:shadow-xs"
                )}
              >
                <div className="p-4 flex flex-col justify-between h-full space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-[14px] bg-muted border border-border/50">
                        {bossIcons[boss.iconName] || <BrainCircuit className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-foreground leading-tight">
                          {boss.title}
                        </h4>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {boss.type}
                        </span>
                      </div>
                    </div>

                    {isSelected ? (
                      <div className="w-5 h-5 rounded-full bg-[#0381fe] text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-border/80 shrink-0" />
                    )}
                  </div>

                  <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                    {boss.description}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-border/40 text-[11px]">
                    <span className="text-muted-foreground">میزان سلامت (HP):</span>
                    <Badge variant="outline" className="font-mono font-bold px-2 py-0.5 rounded-[8px] bg-muted/60">
                      {boss.defaultHp} HP
                    </Badge>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
