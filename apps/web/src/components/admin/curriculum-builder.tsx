"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  GripVertical,
  Trash2,
  Edit2,
  Video,
  FileText,
  Clock,
  Eye,
  CheckCircle,
  FolderPlus,
  PlayCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  FileUp,
  Lock,
  Mountain,
  Waves,
  Sun,
  Compass,
  Landmark,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Switch } from "@/components/ui/admin/switch";
import { Badge } from "@/components/ui/admin/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import { VideoAssetUploader } from "./video-asset-uploader";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface CurriculumLesson {
  id: string;
  title: string;
  description?: string | null;
  duration: number; // in minutes
  order: number;
  isFreePreview: boolean;
  attachmentUrl?: string | null;
  videoUrl?: string | null;
  mediaAsset?: {
    id: string;
    title?: string | null;
    status: "DRAFT" | "UPLOADING" | "QUEUED" | "PROCESSING" | "READY" | "FAILED";
    encodingProgress: number;
    hlsMasterUrl?: string | null;
    thumbnailUrl?: string | null;
    durationSec?: number;
    resolutions?: string[];
  } | null;
  _count?: {
    inVideoQuizzes?: number;
    interactiveCheckpoints?: number;
  };
}

const INTERACTIVE_ITEM_DURATION_SEC = 60; // 1 minute per in-video quiz / interactive checkpoint

function calculateAutoDuration(
  mediaAsset?: { durationSec?: number } | null,
  counts?: { inVideoQuizzes?: number; interactiveCheckpoints?: number } | null
) {
  const videoSec = mediaAsset?.durationSec || 0;
  const interactiveCount =
    (counts?.inVideoQuizzes || 0) + (counts?.interactiveCheckpoints || 0);
  const totalSec = videoSec + interactiveCount * INTERACTIVE_ITEM_DURATION_SEC;
  const minutes = totalSec > 0 ? Math.ceil(totalSec / 60) : 0;

  return {
    minutes,
    videoSec,
    interactiveCount,
  };
}

function getDurationPlaceholder(autoDuration: {
  minutes: number;
  videoSec: number;
  interactiveCount: number;
}): string {
  if (autoDuration.minutes > 0) {
    if (autoDuration.videoSec > 0 && autoDuration.interactiveCount > 0) {
      return `خودکار: ${autoDuration.minutes} دقیقه (ویدیو + ${autoDuration.interactiveCount} تعاملی)`;
    }
    if (autoDuration.videoSec > 0) {
      return `خودکار: ${autoDuration.minutes} دقیقه (بر اساس ویدیو)`;
    }
    return `خودکار: ${autoDuration.minutes} دقیقه (${autoDuration.interactiveCount} مورد تعاملی)`;
  }
  return "خودکار (مدت ویدیو + بخش‌های تعاملی)";
}

export interface BiomePreset {
  id: string;
  titleFa: string;
  description: string;
  tint: string;
  icon: React.ElementType;
}

export const BIOME_PRESETS: BiomePreset[] = [
  {
    id: "valley",
    titleFa: "دره آغاز",
    description: "تپه‌ها و دشت‌های سرسبز (نیلی)",
    tint: "#2D38C8",
    icon: Mountain,
  },
  {
    id: "coast",
    titleFa: "ساحل آرامش",
    description: "خط ساحلی و امواج دریا (زمردی)",
    tint: "#1F9D6B",
    icon: Waves,
  },
  {
    id: "desert",
    titleFa: "کویر چالش",
    description: "رمل‌های شنی و آفتاب (کهربایی)",
    tint: "#FF8A3D",
    icon: Sun,
  },
  {
    id: "highland",
    titleFa: "ارتفاعات بینش",
    description: "قله‌های مه‌آلود و صخره‌ها (آسمانی)",
    tint: "#4B9DD9",
    icon: Compass,
  },
  {
    id: "ruins",
    titleFa: "خرابه‌های باستانی",
    description: "ستون‌ها و معابد اسطوره‌ای (بنفش)",
    tint: "#7A5BD9",
    icon: Landmark,
  },
  {
    id: "citadel",
    titleFa: "قلعه تسلط",
    description: "دژهای حماسی و ارگ قدرت (زرشکی)",
    tint: "#C53637",
    icon: ShieldAlert,
  },
];

export interface CurriculumChapter {
  id: string;
  title: string;
  description?: string | null;
  order: number;
  biome?: string | null;
  lessons: CurriculumLesson[];
}


interface CurriculumBuilderProps {
  courseId: string;
  initialChapters: CurriculumChapter[];
  onRefresh?: () => void;
}

// Sortable Lesson Row Component
function SortableLessonItem({
  lesson,
  onEdit,
  onDelete,
}: {
  lesson: CurriculumLesson;
  onEdit: (lesson: CurriculumLesson) => void;
  onDelete: (lessonId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lesson.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between p-3.5 bg-background border rounded-lg hover:border-primary/40 transition-colors shadow-xs"
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-1"
          aria-label="Reorder lesson"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div className="p-2 rounded-md bg-muted text-muted-foreground">
          <PlayCircle className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm truncate">{lesson.title}</span>
            {lesson.isFreePreview ? (
              <Badge variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                <Eye className="w-3 h-3 ml-1" />
                پیش‌نمایش رایگان
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                <Lock className="w-3 h-3 ml-1" />
                مخصوص خریداران
              </Badge>
            )}
            {lesson.mediaAsset ? (
              <Badge
                variant={
                  lesson.mediaAsset.status === "READY"
                    ? "default"
                    : lesson.mediaAsset.status === "FAILED"
                    ? "destructive"
                    : "secondary"
                }
                className="text-[10px]"
              >
                {lesson.mediaAsset.status === "READY"
                  ? "HLS آماده"
                  : lesson.mediaAsset.status === "PROCESSING"
                  ? `انکودینگ ${lesson.mediaAsset.encodingProgress}%`
                  : lesson.mediaAsset.status === "QUEUED"
                  ? "در صف"
                  : "نیاز به پردازش"}
              </Badge>
            ) : lesson.videoUrl ? (
              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                ویدیو مستقیم
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {lesson.duration} دقیقه
            </span>
            {lesson.attachmentUrl && (
              <span className="flex items-center gap-1 text-primary">
                <FileText className="w-3 h-3" />
                جزوه ضمیمه
              </span>
            )}
            {lesson.description?.trim() ? (
              <span className="flex items-center gap-1 text-emerald-600">
                <FileText className="w-3 h-3" />
                دارای توضیحات
              </span>
            ) : (
              <span className="text-muted-foreground/70">بدون توضیحات</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Link
          href={`/admin/lessons/${lesson.id}/interactive`}
          className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-2.5 py-1.5 rounded-md font-medium transition-colors"
          title="استودیوی ویدیوی تعاملی و آزمونک‌های درون ویدیو"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden md:inline">استودیو تعاملی</span>
        </Link>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          onClick={() => onEdit(lesson)}
        >
          <Edit2 className="w-4 h-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
          onClick={() => onDelete(lesson.id)}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export function CurriculumBuilder({
  courseId,
  initialChapters,
  onRefresh,
}: CurriculumBuilderProps) {
  const [chapters, setChapters] = useState<CurriculumChapter[]>(initialChapters);
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    initialChapters.forEach((ch) => {
      initial[ch.id] = true;
    });
    return initial;
  });

  // Chapter Dialog
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<CurriculumChapter | null>(null);
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterDescription, setChapterDescription] = useState("");
  const [chapterBiome, setChapterBiome] = useState("valley");

  // Lesson Dialog
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<CurriculumLesson | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDescription, setLessonDescription] = useState("");
  const [lessonDuration, setLessonDuration] = useState<string>("");
  const [lessonIsFree, setLessonIsFree] = useState(false);
  const [lessonAttachmentUrl, setLessonAttachmentUrl] = useState("");
  const [lessonMediaAsset, setLessonMediaAsset] = useState<any>(null);
  const [lessonRawVideoUrl, setLessonRawVideoUrl] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  // --- Chapter CRUD ---
  const handleOpenCreateChapter = () => {
    setEditingChapter(null);
    setChapterTitle("");
    setChapterDescription("");
    const defaultBiome = BIOME_PRESETS[chapters.length % BIOME_PRESETS.length].id;
    setChapterBiome(defaultBiome);
    setChapterModalOpen(true);
  };

  const handleOpenEditChapter = (chapter: CurriculumChapter) => {
    setEditingChapter(chapter);
    setChapterTitle(chapter.title);
    setChapterDescription(chapter.description || "");
    setChapterBiome(chapter.biome || "valley");
    setChapterModalOpen(true);
  };

  const handleSaveChapter = async () => {
    if (!chapterTitle.trim()) {
      toast.error("عنوان سرفصل الزامی است.");
      return;
    }

    try {
      if (editingChapter) {
        const res = await fetch(`/api/admin/courses/${courseId}/curriculum`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update-chapter",
            chapterId: editingChapter.id,
            title: chapterTitle,
            description: chapterDescription,
            biome: chapterBiome,
          }),
        });
        if (!res.ok) throw new Error("Failed to update chapter");
        const data = await res.json();
        setChapters((prev) =>
          prev.map((ch) => (ch.id === editingChapter.id ? { ...ch, ...data.chapter } : ch))
        );
        toast.success("سرفصل با موفقیت ویرایش شد.");
      } else {
        const res = await fetch(`/api/admin/courses/${courseId}/curriculum`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create-chapter",
            title: chapterTitle,
            description: chapterDescription,
            biome: chapterBiome,
          }),
        });
        if (!res.ok) throw new Error("Failed to create chapter");
        const data = await res.json();
        setChapters((prev) => [...prev, { ...data.chapter, lessons: [] }]);
        setExpandedChapters((prev) => ({ ...prev, [data.chapter.id]: true }));
        toast.success("سرفصل جدید با موفقیت اضافه شد.");
      }
      setChapterModalOpen(false);
    } catch (e: any) {
      toast.error(e.message || "خطا در ذخیره سرفصل");
    }
  };

  const handleDeleteChapter = async (chapterId: string) => {
    if (!confirm("آیا از حذف این سرفصل و تمام جلسات آن اطمینان دارید؟")) return;

    try {
      const res = await fetch(`/api/admin/courses/${courseId}/curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete-chapter",
          chapterId,
        }),
      });
      if (!res.ok) throw new Error("Failed to delete chapter");
      setChapters((prev) => prev.filter((ch) => ch.id !== chapterId));
      toast.success("سرفصل حذف شد.");
    } catch (e: any) {
      toast.error(e.message || "خطا در حذف سرفصل");
    }
  };

  // --- Lesson CRUD ---
  const handleOpenCreateLesson = (chapterId: string) => {
    setActiveChapterId(chapterId);
    setEditingLesson(null);
    setLessonTitle("");
    setLessonDescription("");
    setLessonDuration("");
    setLessonIsFree(false);
    setLessonAttachmentUrl("");
    setLessonMediaAsset(null);
    setLessonRawVideoUrl(null);
    setLessonModalOpen(true);
  };

  const handleOpenEditLesson = (chapterId: string, lesson: CurriculumLesson) => {
    setActiveChapterId(chapterId);
    setEditingLesson(lesson);
    setLessonTitle(lesson.title);
    setLessonDescription(lesson.description || "");
    setLessonDuration(lesson.duration > 0 ? String(lesson.duration) : "");
    setLessonIsFree(lesson.isFreePreview);
    setLessonAttachmentUrl(lesson.attachmentUrl || "");
    setLessonMediaAsset(lesson.mediaAsset || null);
    setLessonRawVideoUrl(lesson.videoUrl || null);
    setLessonModalOpen(true);
  };

  const autoDuration = calculateAutoDuration(lessonMediaAsset, editingLesson?._count);
  const durationPlaceholder = getDurationPlaceholder(autoDuration);

  const handleSaveLesson = async () => {
    if (!lessonTitle.trim()) {
      toast.error("عنوان جلسه الزامی است.");
      return;
    }
    if (!activeChapterId) return;

    const trimmedDuration = lessonDuration.trim();
    const resolvedDuration =
      trimmedDuration === ""
        ? autoDuration.minutes
        : Math.max(0, Math.round(Number(trimmedDuration) || 0));

    try {
      if (editingLesson) {
        const res = await fetch(`/api/admin/courses/${courseId}/curriculum`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update-lesson",
            lessonId: editingLesson.id,
            title: lessonTitle,
            description: lessonDescription,
            duration: trimmedDuration === "" ? null : resolvedDuration,
            isFreePreview: lessonIsFree,
            attachmentUrl: lessonAttachmentUrl,
            mediaAssetId: lessonMediaAsset?.id,
            videoUrl: lessonMediaAsset?.hlsMasterUrl || lessonRawVideoUrl || editingLesson.videoUrl,
          }),
        });
        if (!res.ok) throw new Error("Failed to update lesson");
        const data = await res.json();
        setChapters((prev) =>
          prev.map((ch) =>
            ch.id === activeChapterId
              ? {
                  ...ch,
                  lessons: ch.lessons.map((l) =>
                    l.id === editingLesson.id
                      ? { ...l, ...data.lesson, mediaAsset: lessonMediaAsset }
                      : l
                  ),
                }
              : ch
          )
        );
        toast.success("جلسه با موفقیت ویرایش شد.");
      } else {
        const res = await fetch(`/api/admin/courses/${courseId}/curriculum`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create-lesson",
            chapterId: activeChapterId,
            title: lessonTitle,
            description: lessonDescription,
            duration: trimmedDuration === "" ? null : resolvedDuration,
            isFreePreview: lessonIsFree,
            attachmentUrl: lessonAttachmentUrl,
            mediaAssetId: lessonMediaAsset?.id,
            videoUrl: lessonMediaAsset?.hlsMasterUrl || lessonRawVideoUrl,
          }),
        });
        if (!res.ok) throw new Error("Failed to create lesson");
        const data = await res.json();
        setChapters((prev) =>
          prev.map((ch) =>
            ch.id === activeChapterId
              ? {
                  ...ch,
                  lessons: [...ch.lessons, { ...data.lesson, mediaAsset: lessonMediaAsset }],
                }
              : ch
          )
        );
        toast.success("جلسه جدید با موفقیت اضافه شد.");
      }
      setLessonModalOpen(false);
    } catch (e: any) {
      toast.error(e.message || "خطا در ذخیره جلسه");
    }
  };

  const handleDeleteLesson = async (chapterId: string, lessonId: string) => {
    if (!confirm("آیا از حذف این جلسه اطمینان دارید؟")) return;

    try {
      const res = await fetch(`/api/admin/courses/${courseId}/curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete-lesson",
          lessonId,
        }),
      });
      if (!res.ok) throw new Error("Failed to delete lesson");
      setChapters((prev) =>
        prev.map((ch) =>
          ch.id === chapterId
            ? { ...ch, lessons: ch.lessons.filter((l) => l.id !== lessonId) }
            : ch
        )
      );
      toast.success("جلسه حذف شد.");
    } catch (e: any) {
      toast.error(e.message || "خطا در حذف جلسه");
    }
  };

  // --- Drag and Drop Lesson Reordering ---
  const handleDragEnd = async (event: DragEndEvent, chapterId: string) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const targetChapter = chapters.find((ch) => ch.id === chapterId);
    if (!targetChapter) return;

    const oldIndex = targetChapter.lessons.findIndex((l) => l.id === active.id);
    const newIndex = targetChapter.lessons.findIndex((l) => l.id === over.id);

    const newLessons = arrayMove(targetChapter.lessons, oldIndex, newIndex);

    setChapters((prev) =>
      prev.map((ch) => (ch.id === chapterId ? { ...ch, lessons: newLessons } : ch))
    );

    try {
      await fetch(`/api/admin/courses/${courseId}/curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reorder-lessons",
          chapterId,
          lessonIds: newLessons.map((l) => l.id),
        }),
      });
      toast.success("ترتیب جلسات به‌روزرسانی شد.");
    } catch (e) {
      toast.error("خطا در ذخیره ترتیب جلسات.");
    }
  };

  const totalLessons = chapters.reduce((acc, ch) => acc + ch.lessons.length, 0);
  const totalMinutes = chapters.reduce(
    (acc, ch) => acc + ch.lessons.reduce((sub, l) => sub + (l.duration || 0), 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-card border">
        <div>
          <h3 className="text-lg font-bold">ساختار سرفصل‌ها و جلسات دوره</h3>
          <p className="text-xs text-muted-foreground mt-1">
            سرفصل‌ها را اضافه کنید، ویدیوهای هر جلسه را بارگذاری یا از کتابخانه رسانه‌ها انتخاب کنید و جلسات را با کشیدن و رها کردن مرتب کنید.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="text-xs py-1.5 px-3">
            {chapters.length} سرفصل • {totalLessons} جلسه • {totalMinutes} دقیقه
          </Badge>
          <Button onClick={handleOpenCreateChapter} className="gap-1.5 text-xs">
            <FolderPlus className="w-4 h-4" />
            افزودن سرفصل جدید
          </Button>
        </div>
      </div>

      {/* Chapters List */}
      {chapters.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-xl bg-muted/10 space-y-3">
          <FolderPlus className="w-10 h-10 text-muted-foreground/60 mx-auto" />
          <h4 className="font-semibold text-sm">هنوز سرفصلی برای این دوره ثبت نشده است</h4>
          <p className="text-xs text-muted-foreground">
            برای شروع، اولین سرفصل یا فصل آموزشی این دوره را اضافه کنید.
          </p>
          <Button onClick={handleOpenCreateChapter} variant="outline" size="sm" className="mt-2">
            افزودن اولین سرفصل
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {chapters.map((chapter, index) => {
            const isExpanded = expandedChapters[chapter.id];
            const chapterDuration = chapter.lessons.reduce(
              (acc, l) => acc + (l.duration || 0),
              0
            );

            return (
              <div key={chapter.id} className="border rounded-xl bg-card shadow-xs overflow-hidden">
                {/* Chapter Header */}
                <div className="flex items-center justify-between p-4 bg-muted/30 border-b">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => toggleChapter(chapter.id)}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </Button>
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                        {index + 1}
                      </span>
                      <h4 className="font-bold text-sm truncate">{chapter.title}</h4>
                      {(() => {
                        const preset = BIOME_PRESETS.find((p) => p.id === (chapter.biome || "valley")) || BIOME_PRESETS[0];
                        const Icon = preset.icon;
                        return (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-medium gap-1 px-2 py-0.5 border shrink-0"
                            style={{
                              borderColor: `${preset.tint}40`,
                              backgroundColor: `${preset.tint}12`,
                              color: preset.tint,
                            }}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{preset.titleFa}</span>
                          </Badge>
                        );
                      })()}
                      <Badge variant="secondary" className="text-[11px] font-normal">
                        {chapter.lessons.length} جلسه • {chapterDuration} دقیقه
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 text-xs"
                      onClick={() => handleOpenCreateLesson(chapter.id)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      افزودن جلسه
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => handleOpenEditChapter(chapter)}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteChapter(chapter.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Chapter Lessons List */}
                {isExpanded && (
                  <div className="p-4 space-y-3 bg-background/50">
                    {chapter.description && (
                      <p className="text-xs text-muted-foreground mb-3">{chapter.description}</p>
                    )}

                    {chapter.lessons.length === 0 ? (
                      <div className="text-center py-6 border border-dashed rounded-lg text-muted-foreground text-xs">
                        هنوز جلسه‌ای در این سرفصل اضافه نشده است.
                      </div>
                    ) : (
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={(e) => handleDragEnd(e, chapter.id)}
                      >
                        <SortableContext
                          items={chapter.lessons.map((l) => l.id)}
                          strategy={verticalListSortingStrategy}
                        >
                          <div className="space-y-2">
                            {chapter.lessons.map((lesson) => (
                              <SortableLessonItem
                                key={lesson.id}
                                lesson={lesson}
                                onEdit={(l) => handleOpenEditLesson(chapter.id, l)}
                                onDelete={(id) => handleDeleteLesson(chapter.id, id)}
                              />
                            ))}
                          </div>
                        </SortableContext>
                      </DndContext>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Chapter Create/Edit Dialog */}
      <Dialog open={chapterModalOpen} onOpenChange={setChapterModalOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingChapter ? "ویرایش سرفصل" : "افزودن سرفصل جدید"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">عنوان سرفصل</label>
              <Input
                placeholder="مثلاً: فصل اول - مبانی و مقدمات"
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">توضیحات سرفصل (اختیاری)</label>
              <Textarea
                placeholder="توضیح مختصر درباره اهداف و مباحث این فصل..."
                value={chapterDescription}
                onChange={(e) => setChapterDescription(e.target.value)}
                rows={3}
              />
            </div>

            {/* Biome Preset Selector */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>زیست‌بوم و پس‌زمینه فصل در نقشه راه (Biome Preset)</span>
                </label>
                <span className="text-[11px] text-muted-foreground">
                  تم گرافیکی در نقشه راه
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BIOME_PRESETS.map((preset) => {
                  const isSelected = chapterBiome === preset.id;
                  const Icon = preset.icon;

                  return (
                    <div
                      key={preset.id}
                      onClick={() => setChapterBiome(preset.id)}
                      className={cn(
                        "relative flex flex-col items-start p-2.5 rounded-xl border cursor-pointer transition-all duration-150 select-none",
                        isSelected
                          ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                          : "border-border/80 bg-background/60 hover:bg-muted/50 hover:border-border"
                      )}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <div
                          className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${preset.tint}20`,
                            color: preset.tint,
                          }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        {isSelected && (
                          <CheckCircle className="w-4 h-4 text-primary shrink-0" />
                        )}
                      </div>
                      <span className="text-xs font-bold text-foreground">
                        {preset.titleFa}
                      </span>
                      <span className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5 leading-tight">
                        {preset.description}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChapterModalOpen(false)}>
              انصراف
            </Button>
            <Button onClick={handleSaveChapter}>ذخیره سرفصل</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lesson Create/Edit Dialog */}
      <Dialog open={lessonModalOpen} onOpenChange={setLessonModalOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingLesson ? "ویرایش جلسه آموزشی" : "افزودن جلسه آموزشی جدید"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">عنوان جلسه</label>
                <Input
                  placeholder="مثلاً: جلسه ۱ - آشنایی با متغیرها"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">مدت زمان (دقیقه)</label>
                <Input
                  type="number"
                  min="0"
                  placeholder={durationPlaceholder}
                  value={lessonDuration}
                  onChange={(e) => setLessonDuration(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">توضیحات و خلاصه جلسه</label>
                <span className="text-[10px] text-muted-foreground">
                  پشتیبانی از Markdown و فرمول‌های ریاضی ($...$)
                </span>
              </div>
              <Textarea
                placeholder="خلاصه‌ای از آنچه دانش‌آموز در این درس یاد می‌گیرد، نکات کلیدی و تمرین‌ها..."
                value={lessonDescription}
                onChange={(e) => setLessonDescription(e.target.value)}
                rows={5}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">فایل ضمیمه یا جزوه (PDF / کد نمونه)</label>
              <Input
                placeholder="https://... یا لینک دانلود فایل ضمیمه"
                value={lessonAttachmentUrl}
                onChange={(e) => setLessonAttachmentUrl(e.target.value)}
              />
            </div>

            {/* Video Upload, Select & Transcoder Section */}
            <VideoAssetUploader
              initialAsset={lessonMediaAsset}
              initialVideoUrl={lessonRawVideoUrl}
              lessonId={editingLesson?.id}
              onAssetChange={(asset, rawUrl) => {
                setLessonMediaAsset(asset);
                setLessonRawVideoUrl(rawUrl || null);
              }}
            />

            {/* Free Preview Switch */}
            <div className="flex items-center justify-between p-3.5 rounded-lg border bg-muted/20">
              <div className="space-y-0.5">
                <label className="text-xs font-semibold cursor-pointer">
                  پیش‌نمایش رایگان (Free Preview)
                </label>
                <p className="text-[11px] text-muted-foreground">
                  این جلسه برای تمام کاربران و مهمانان بدون نیاز به خرید دوره قابل مشاهده خواهد بود.
                </p>
              </div>
              <Switch checked={lessonIsFree} onCheckedChange={setLessonIsFree} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLessonModalOpen(false)}>
              انصراف
            </Button>
            <Button onClick={handleSaveLesson}>ذخیره جلسه</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
