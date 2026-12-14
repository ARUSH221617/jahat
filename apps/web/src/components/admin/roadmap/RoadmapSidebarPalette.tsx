"use client";

import React, { memo } from "react";
import { RoadmapNodeType } from "@prisma/client";
import {
  Video,
  BookOpen,
  HelpCircle,
  Swords,
  Award,
  Users,
  CheckSquare,
  Wand2,
  LayoutGrid,
  Plus,
  Info,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/admin/card";
import { cn } from "@/lib/utils";
import { NODE_CONFIGS } from "./RoadmapNodeCard";

interface RoadmapSidebarPaletteProps {
  onAddNode: (type: RoadmapNodeType) => void;
  onAutoLayout: () => void;
  onOpenAutoGenerate: () => void;
  onOpenBiomeStudio?: () => void;
}

const PALETTE_ITEMS: Array<{
  type: RoadmapNodeType;
  title: string;
  desc: string;
}> = [
  { type: "VIDEO_LESSON", title: "درس ویدیویی", desc: "جلسه آموزشی ویدیویی با ویدیوپلیر" },
  { type: "READING_LESSON", title: "درس متنی / اسلاید", desc: "جزوه متنی، فایل یا اسلاید" },
  { type: "MINI_EXAM", title: "آزمونک سریع", desc: "کوئیز کوتاه تشخیصی یا تمرینی" },
  { type: "BOSS_BATTLE", title: "نبرد با غول", desc: "آزمون زمان‌دار مبارزه با باس" },
  { type: "FINAL_EXAM", title: "آزمون جامع نهایی", desc: "سنجش پایانی جهت صدور مدرک" },
  { type: "CONSULTATION", title: "وبینار / مشاوره", desc: "جلسه هماهنگی یا رفع اشکال" },
  { type: "TASK", title: "تسک و چالش عملی", desc: "تمرین یا پروژه ارسالی دانش‌آموز" },
];

export const RoadmapSidebarPalette = memo(function RoadmapSidebarPalette({
  onAddNode,
  onAutoLayout,
  onOpenAutoGenerate,
  onOpenBiomeStudio,
}: RoadmapSidebarPaletteProps) {
  return (
    <div className="w-80 flex flex-col gap-4 bg-card border-l border-border p-4 h-full overflow-y-auto shrink-0 select-none">
      {/* Quick Action Tools */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
          ابزارهای هوشمند چیدمان
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenAutoGenerate}
            className="flex items-center gap-1.5 text-xs h-9 justify-center border-primary/30 hover:border-primary text-primary hover:bg-primary/5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>تولید خودکار</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAutoLayout}
            className="flex items-center gap-1.5 text-xs h-9 justify-center hover:bg-muted"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>چیدمان زیگزاگ</span>
          </Button>
        </div>

        {onOpenBiomeStudio && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenBiomeStudio}
            className="w-full flex items-center gap-1.5 text-xs h-9 justify-center border-emerald-500/35 hover:border-emerald-500 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/5"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>پس‌زمینه و بایوم</span>
          </Button>
        )}
      </div>

      <hr className="border-border/60" />

      {/* Node Palette */}
      <div className="space-y-3 flex-1">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            انواع گره‌های آموزشی
          </h3>
          <span className="text-[10px] text-muted-foreground">کلیک کنید تا اضافه شود</span>
        </div>

        <div className="space-y-2">
          {PALETTE_ITEMS.map((item) => {
            const conf = NODE_CONFIGS[item.type];
            const Icon = conf.icon;

            return (
              <div
                key={item.type}
                onClick={() => onAddNode(item.type)}
                className={cn(
                  "p-2.5 rounded-xl border border-border/80 bg-background/60 hover:bg-card hover:shadow-sm cursor-pointer transition-all duration-150 group flex items-start gap-3",
                  "hover:border-primary/50"
                )}
              >
                <div className={cn("p-2 rounded-lg shrink-0 mt-0.5", conf.accentBg)}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-foreground group-hover:text-primary transition-colors">
                      {item.title}
                    </span>
                    <Plus className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Helpful Guide */}
      <div className="bg-muted/50 rounded-xl p-3 text-[11px] text-muted-foreground space-y-1.5 border border-border/50">
        <div className="flex items-center gap-1 text-foreground font-semibold">
          <Info className="w-3.5 h-3.5 text-primary" />
          <span>راهنمای کار با بوم:</span>
        </div>
        <p>• جهت جابجایی در بوم، فضای خالی را درگ کنید.</p>
        <p>• با اسکرول ماوس زوم کنید.</p>
        <p>• با کشیدن پورت پایین یک کارت به پورت بالای کارت دیگر، پیش‌نیاز را متصل نمایید.</p>
      </div>
    </div>
  );
});
