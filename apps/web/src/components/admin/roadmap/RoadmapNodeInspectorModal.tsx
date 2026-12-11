"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Label } from "@/components/ui/admin/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Switch } from "@/components/ui/admin/switch";
import { RoadmapNodeType, NodeUnlockType } from "@prisma/client";
import { RoadmapNodeData, NODE_CONFIGS } from "./RoadmapNodeCard";
import { Sparkles, Gem, Link as LinkIcon, ShieldCheck } from "lucide-react";

interface RoadmapNodeInspectorModalProps {
  node: RoadmapNodeData | null;
  allNodes: RoadmapNodeData[];
  chapters: Array<{
    id: string;
    title: string;
    lessons: Array<{ id: string; title: string }>;
  }>;
  exams: Array<{
    id: string;
    title: string;
    type: string;
  }>;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedNode: RoadmapNodeData) => void;
}

export function RoadmapNodeInspectorModal({
  node,
  allNodes,
  chapters,
  exams,
  isOpen,
  onClose,
  onSave,
}: RoadmapNodeInspectorModalProps) {
  const [formData, setFormData] = useState<RoadmapNodeData | null>(null);

  useEffect(() => {
    if (node) {
      setFormData({ ...node });
    }
  }, [node]);

  if (!formData) return null;

  // Flatten lessons from chapters
  const allLessons = chapters.flatMap((c) =>
    c.lessons.map((l) => ({ ...l, chapterTitle: c.title }))
  );

  const updateConfig = (patch: Record<string, unknown>) => {
    setFormData((prev) =>
      prev
        ? {
            ...prev,
            config: {
              ...((prev.config as Record<string, unknown>) || {}),
              ...patch,
            },
          }
        : prev
    );
  };

  // Available candidate prerequisite nodes (exclude current node to prevent immediate self-loop)
  const candidatePrereqs = allNodes.filter((n) => n.id !== formData.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;
    onSave(formData);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <span>تنظیمات و مشخصات گره نقشه راه</span>
            <span className="text-xs font-mono font-normal text-muted-foreground">
              (#{formData.order + 1})
            </span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Title & Type */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">عنوان مرحله *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="عنوان درس یا آزمون..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">نوع گره</Label>
              <Select
                value={formData.type}
                onValueChange={(val: RoadmapNodeType) =>
                  setFormData({ ...formData, type: val })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(NODE_CONFIGS).map(([key, item]) => (
                    <SelectItem key={key} value={key}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">توضیحات تکمیلی یا هدف آموزشی</Label>
            <Textarea
              rows={2}
              value={formData.description || ""}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value || null })
              }
              placeholder="توضیح کوتاه در مورد این مرحله..."
            />
          </div>

          {/* Linked Lesson or Exam */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-muted/40 rounded-xl border border-border/60">
            {formData.type === "VIDEO_LESSON" || formData.type === "READING_LESSON" ? (
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold">اتصال به درس از سرفصل‌های دوره</Label>
                <Select
                  value={formData.lessonId || "none"}
                  onValueChange={(val) => {
                    const selectedLesson = allLessons.find((l) => l.id === val);
                    const matchingChapter = chapters.find((c) =>
                      c.lessons.some((l) => l.id === val)
                    );
                    setFormData({
                      ...formData,
                      lessonId: val === "none" ? null : val,
                      chapterId: matchingChapter?.id || null,
                      title: selectedLesson ? selectedLesson.title : formData.title,
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="انتخاب جلسه مرتبط..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون اتصال مستقیم</SelectItem>
                    {chapters.map((ch) => (
                      <React.Fragment key={ch.id}>
                        <div className="px-2 py-1 text-[11px] font-bold text-muted-foreground bg-muted">
                          {ch.title}
                        </div>
                        {ch.lessons.map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.title}
                          </SelectItem>
                        ))}
                      </React.Fragment>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold">اتصال به آزمون / باس‌بتل دوره</Label>
                <Select
                  value={formData.examId || "none"}
                  onValueChange={(val) => {
                    const selectedExam = exams.find((e) => e.id === val);
                    setFormData({
                      ...formData,
                      examId: val === "none" ? null : val,
                      title: selectedExam ? selectedExam.title : formData.title,
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="انتخاب آزمون..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون اتصال به آزمون</SelectItem>
                    {exams.map((ex) => (
                      <SelectItem key={ex.id} value={ex.id}>
                        {ex.title} ({ex.type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Prerequisite Connection */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold flex items-center gap-1">
              <LinkIcon className="w-3.5 h-3.5 text-primary" />
              <span>پیش‌نیاز مستقیم (گره والد)</span>
            </Label>
            <Select
              value={formData.requiredNodeId || "none"}
              onValueChange={(val) =>
                setFormData({
                  ...formData,
                  requiredNodeId: val === "none" ? null : val,
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="انتخاب گره پیش‌نیاز..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">بدون پیش‌نیاز (شروع مسیر)</SelectItem>
                {candidatePrereqs.map((n) => (
                  <SelectItem key={n.id} value={n.id}>
                    #{n.order + 1}: {n.title} ({NODE_CONFIGS[n.type]?.badgeText})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Unlock Criteria */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">شرط بازگشایی برای دانش‌آموز</Label>
              <Select
                value={formData.unlockType}
                onValueChange={(val: NodeUnlockType) =>
                  setFormData({ ...formData, unlockType: val })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PREVIOUS_COMPLETED">اتمام مرحله قبلی</SelectItem>
                  <SelectItem value="MIN_SCORE">کسب حداقل نمره قبولی</SelectItem>
                  <SelectItem value="STARS_COUNT">کسب حداقل ستاره</SelectItem>
                  <SelectItem value="MANUAL_BY_ADMIN">بازگشایی دستی توسط مربی</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.unlockType === "MIN_SCORE" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">حداقل نمره قبولی (درصد)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={formData.unlockScore ?? 60}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      unlockScore: Number(e.target.value),
                    })
                  }
                />
              </div>
            )}
          </div>

          {/* Gamification Rewards */}
          <div className="grid grid-cols-2 gap-4 p-3 bg-muted/30 rounded-xl border border-border/50">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1 text-amber-600">
                <Sparkles className="w-3.5 h-3.5" />
                <span>پاداش XP</span>
              </Label>
              <Input
                type="number"
                min={0}
                value={formData.xpReward}
                onChange={(e) =>
                  setFormData({ ...formData, xpReward: Number(e.target.value) || 0 })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1 text-cyan-600">
                <Gem className="w-3.5 h-3.5" />
                <span>پاداش الماس (Gems)</span>
              </Label>
              <Input
                type="number"
                min={0}
                value={formData.gemsReward}
                onChange={(e) =>
                  setFormData({ ...formData, gemsReward: Number(e.target.value) || 0 })
                }
              />
            </div>
          </div>

          {/* Node-Type Config Extras (T044) */}
          {formData.type === "CONSULTATION" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-muted/30 rounded-xl border border-border/50">
              <div className="space-y-1.5">
                <Label htmlFor="durationMinutes" className="text-xs font-semibold">
                  مدت جلسه مشاوره (دقیقه)
                </Label>
                <Input
                  id="durationMinutes"
                  type="number"
                  min={5}
                  value={Number((formData.config as Record<string, unknown> | null)?.durationMinutes ?? 30)}
                  onChange={(e) =>
                    updateConfig({ durationMinutes: Number(e.target.value) || 30 })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bookingUrl" className="text-xs font-semibold">
                  لینک رزرو جلسه
                </Label>
                <Input
                  id="bookingUrl"
                  type="text"
                  dir="ltr"
                  placeholder="https://..."
                  value={String((formData.config as Record<string, unknown> | null)?.bookingUrl ?? "")}
                  onChange={(e) => updateConfig({ bookingUrl: e.target.value })}
                />
              </div>
            </div>
          )}

          {formData.type === "TASK" && (
            <div className="space-y-1.5 p-3 bg-muted/30 rounded-xl border border-border/50">
              <Label htmlFor="checklist" className="text-xs font-semibold">
                چک‌لیست تمرین (هر مورد در یک خط)
              </Label>
              <Textarea
                id="checklist"
                rows={3}
                value={
                  Array.isArray((formData.config as Record<string, unknown> | null)?.checklist)
                    ? ((formData.config as Record<string, unknown>).checklist as string[]).join("\n")
                    : ""
                }
                onChange={(e) => {
                  const lines = e.target.value
                    .split("\n")
                    .map((line) => line.trim())
                    .filter((line) => line.length > 0);
                  updateConfig({ checklist: lines });
                }}
                placeholder={"مورد اول\nمورد دوم"}
              />
            </div>
          )}

          {/* Required Switch */}
          <div className="flex items-center justify-between p-2 rounded-lg border">
            <div>
              <span className="text-xs font-bold block">مرحله اجباری</span>
              <span className="text-[11px] text-muted-foreground">
                آیا اتمام این مرحله برای دریافت مدرک یا اتمام دوره ضروری است؟
              </span>
            </div>
            <Switch
              checked={formData.isRequired}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, isRequired: checked })
              }
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              انصراف
            </Button>
            <Button type="submit" className="bg-primary text-primary-foreground">
              ذخیره تنظیمات
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
