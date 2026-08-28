"use client";

import React, { useState } from "react";
import { Bookmark, Plus, Edit2, Trash2, Play, Check, X, Clock, FastForward } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Switch } from "@/components/ui/admin/switch";
import { Badge } from "@/components/ui/admin/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import { toast } from "sonner";

export interface ChapterItem {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  isSkippable?: boolean;
}

interface ChaptersManagerProps {
  lessonId: string;
  duration: number;
  currentTime: number;
  chapters: ChapterItem[];
  onSeek: (seconds: number) => void;
  onRefresh: () => void;
  createModalOpen: boolean;
  setCreateModalOpen: (open: boolean) => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function ChaptersManager({
  lessonId,
  duration,
  currentTime,
  chapters,
  onSeek,
  onRefresh,
  createModalOpen,
  setCreateModalOpen,
}: ChaptersManagerProps) {
  const [editingChapter, setEditingChapter] = useState<ChapterItem | null>(null);
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);
  const [isSkippable, setIsSkippable] = useState(false);
  const [loading, setLoading] = useState(false);

  const openCreateDialog = () => {
    setEditingChapter(null);
    setTitle("");
    const start = Math.floor(currentTime);
    setStartTime(start);
    setEndTime(Math.min(duration || start + 60, start + 60));
    setIsSkippable(false);
    setCreateModalOpen(true);
  };

  const openEditDialog = (chapter: ChapterItem) => {
    setEditingChapter(chapter);
    setTitle(chapter.title);
    setStartTime(chapter.startTime);
    setEndTime(chapter.endTime);
    setIsSkippable(Boolean(chapter.isSkippable));
    setCreateModalOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("لطفاً عنوان سرفصل را وارد کنید");
      return;
    }

    if (startTime < 0 || endTime <= 0 || endTime <= startTime) {
      toast.error("زمان پایان باید بزرگتر از زمان شروع و نامنفی باشد");
      return;
    }

    try {
      setLoading(true);
      const action = editingChapter ? "update-chapter" : "create-chapter";
      const payload = {
        action,
        chapterId: editingChapter?.id,
        title: title.trim(),
        startTime,
        endTime,
        isSkippable,
      };

      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "خطا در ذخیره سرفصل");
      }

      toast.success(editingChapter ? "سرفصل ویرایش شد" : "سرفصل جدید افزوده شد");
      setCreateModalOpen(false);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "خطا در برقراری ارتباط");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (chapterId: string) => {
    if (!confirm("آیا از حذف این سرفصل ویدیو مطمئن هستید؟")) return;

    try {
      setLoading(true);
      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-chapter", chapterId }),
      });

      if (!res.ok) throw new Error("خطا در حذف سرفصل");

      toast.success("سرفصل حذف شد");
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "خطا در حذف");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-amber-500" />
            سرفصل‌بندی زمانی ویدیو (Video Chapters)
          </h3>
          <p className="text-xs text-muted-foreground">
            تعیین بخش‌ها و فصول زمانی برای هدایت سریع‌تر کاربر و امکان رد کردن بخش‌ها
          </p>
        </div>

        <Button size="sm" onClick={openCreateDialog} className="text-xs h-8 gap-1.5">
          <Plus className="w-3.5 h-3.5" />
          افزودن فصل
        </Button>
      </div>

      {/* Chapters List */}
      {chapters.length === 0 ? (
        <div className="border border-dashed rounded-xl p-8 text-center space-y-2 bg-muted/20">
          <Bookmark className="w-8 h-8 text-muted-foreground/40 mx-auto" />
          <p className="text-xs font-semibold text-muted-foreground">
            هنوز سرفصلی برای این ویدیو ثبت نشده است.
          </p>
          <p className="text-[11px] text-muted-foreground/80 max-w-sm mx-auto">
            با افزودن سرفصل، کاربران می‌توانند به راحتی بخش‌های مختلف آموزش را روی نوار تایم‌لاین مشاهده کنند.
          </p>
          <Button size="sm" variant="outline" onClick={openCreateDialog} className="text-xs mt-2">
            افزودن اولین سرفصل
          </Button>
        </div>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {chapters.map((ch, idx) => {
            const isCurrent = currentTime >= ch.startTime && currentTime <= ch.endTime;

            return (
              <div
                key={ch.id}
                className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  isCurrent
                    ? "bg-amber-500/10 border-amber-500/50 shadow-xs"
                    : "bg-card hover:bg-muted/40 border-border"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold truncate">{ch.title}</h4>
                      {ch.isSkippable && (
                        <Badge variant="secondary" className="text-[10px] bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20">
                          <FastForward className="w-2.5 h-2.5 ml-1" />
                          قابل رد شدن
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5 font-mono">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(ch.startTime)} - {formatTime(ch.endTime)}
                      </span>
                      <span>•</span>
                      <span>مدت: {formatTime(ch.endTime - ch.startTime)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onSeek(ch.startTime)}
                    className="h-7 px-2 text-xs text-primary hover:text-primary gap-1"
                    title="پرش به این سرفصل"
                  >
                    <Play className="w-3 h-3" />
                    پخش
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEditDialog(ch)}
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(ch.id)}
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Dialog */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-amber-500" />
              {editingChapter ? "ویرایش سرفصل ویدیو" : "افزودن سرفصل ویدیو"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">عنوان سرفصل</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: مقدمه و معرفی ساختار پروژه"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">ثانیه شروع</Label>
                  <button
                    type="button"
                    onClick={() => setStartTime(Math.floor(currentTime))}
                    className="text-[10px] text-primary hover:underline"
                  >
                    زمان فعلی ({formatTime(currentTime)})
                  </button>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={duration}
                  value={startTime}
                  onChange={(e) => setStartTime(parseInt(e.target.value, 10) || 0)}
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">ثانیه پایان</Label>
                  <button
                    type="button"
                    onClick={() => setEndTime(Math.floor(currentTime))}
                    className="text-[10px] text-primary hover:underline"
                  >
                    زمان فعلی ({formatTime(currentTime)})
                  </button>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={duration}
                  value={endTime}
                  onChange={(e) => setEndTime(parseInt(e.target.value, 10) || 0)}
                  className="text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border rounded-xl p-3 bg-muted/30">
              <div className="space-y-0.5">
                <Label className="text-xs font-bold">قابلیت رد کردن (Skip)</Label>
                <p className="text-[11px] text-muted-foreground">
                  آیا کاربر اجازه دارد با دکمه Skip این بخش را رد کند؟
                </p>
              </div>
              <Switch checked={isSkippable} onCheckedChange={setIsSkippable} />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCreateModalOpen(false)}
              disabled={loading}
              className="text-xs"
            >
              انصراف
            </Button>
            <Button size="sm" onClick={handleSave} disabled={loading} className="text-xs">
              {loading ? "در حال ذخیره..." : "ذخیره سرفصل"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
