"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/admin/dialog";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Switch } from "@/components/ui/admin/switch";
import { Wand2, AlertCircle, Sparkles, Gem } from "lucide-react";

interface RoadmapAutoGenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (config: {
    includeExams: boolean;
    defaultXpPerLesson: number;
    defaultXpPerExam: number;
    defaultGems: number;
  }) => Promise<void>;
  chaptersCount: number;
  lessonsCount: number;
  examsCount: number;
}

export function RoadmapAutoGenerateModal({
  isOpen,
  onClose,
  onConfirm,
  chaptersCount,
  lessonsCount,
  examsCount,
}: RoadmapAutoGenerateModalProps) {
  const [includeExams, setIncludeExams] = useState(true);
  const [defaultXpPerLesson, setDefaultXpPerLesson] = useState(50);
  const [defaultXpPerExam, setDefaultXpPerExam] = useState(100);
  const [defaultGems, setDefaultGems] = useState(5);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    try {
      setLoading(true);
      await onConfirm({
        includeExams,
        defaultXpPerLesson,
        defaultXpPerExam,
        defaultGems,
      });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !loading && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <Wand2 className="w-5 h-5" />
            <DialogTitle className="text-base font-bold">
              تولید خودکار نقشه راه (Auto-Generate Skeleton)
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            این ویزارد به صورت هوشمند از روی سرفصل‌ها، جلسات و آزمون‌های موجود دوره، یک مسیر یادگیری زیگزاگی پیوسته شبیه به Duolingo می‌سازد.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Summary of items to import */}
          <div className="bg-muted/50 p-3 rounded-xl border border-border/60 flex items-center justify-around text-center">
            <div>
              <span className="text-base font-bold text-foreground block">
                {chaptersCount.toLocaleString("fa-IR")}
              </span>
              <span className="text-[11px] text-muted-foreground">فصل</span>
            </div>
            <div className="h-6 w-px bg-border" />
            <div>
              <span className="text-base font-bold text-foreground block">
                {lessonsCount.toLocaleString("fa-IR")}
              </span>
              <span className="text-[11px] text-muted-foreground">جلسه ویدیویی</span>
            </div>
            <div className="h-6 w-px bg-border" />
            <div>
              <span className="text-base font-bold text-foreground block">
                {examsCount.toLocaleString("fa-IR")}
              </span>
              <span className="text-[11px] text-muted-foreground">آزمون/باس‌بتل</span>
            </div>
          </div>

          {/* Config options */}
          <div className="flex items-center justify-between p-2.5 rounded-lg border">
            <div>
              <span className="font-semibold block">درج آزمون‌ها و باس‌بتل‌ها</span>
              <span className="text-[11px] text-muted-foreground">
                آزمون‌های مرتبط به انتهای هر فصل و انتهای دوره اضافه شوند
              </span>
            </div>
            <Switch
              checked={includeExams}
              onCheckedChange={setIncludeExams}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium flex items-center gap-1 text-amber-600">
                <Sparkles className="w-3.5 h-3.5" />
                <span>XP هر درس</span>
              </Label>
              <Input
                type="number"
                min={0}
                value={defaultXpPerLesson}
                onChange={(e) => setDefaultXpPerLesson(Number(e.target.value) || 0)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium flex items-center gap-1 text-amber-600">
                <Sparkles className="w-3.5 h-3.5" />
                <span>XP هر آزمون</span>
              </Label>
              <Input
                type="number"
                min={0}
                value={defaultXpPerExam}
                onChange={(e) => setDefaultXpPerExam(Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium flex items-center gap-1 text-cyan-600">
              <Gem className="w-3.5 h-3.5" />
              <span>تعداد الماس پاداش پیش‌فرض (Gems)</span>
            </Label>
            <Input
              type="number"
              min={0}
              value={defaultGems}
              onChange={(e) => setDefaultGems(Number(e.target.value) || 0)}
            />
          </div>

          <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 p-2.5 rounded-lg text-[11px]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              توجه: تولید مجدد نقشه راه، گره‌های قبلی و چیدمان دستی فعلی را با ساختار جدید بازنویسی خواهد کرد.
            </span>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            انصراف
          </Button>
          <Button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="bg-primary text-primary-foreground gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {loading ? "در حال تولید مسیر..." : "تولید خودکار مسیر"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
