"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Mic,
  CheckCircle2,
  Play,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ListVideo,
  Check,
  Download,
  FolderOpen,
} from "lucide-react";
import type { SerializedChapter, SerializedLesson } from "./types";

interface CurriculumSidebarProps {
  chapters: SerializedChapter[];
  activeLessonId: string;
  completedMap: Record<string, boolean>;
  onSelectLesson: (id: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  completedCount: number;
  totalLessonsCount: number;
  courseTitle?: string;
  instructorName?: string;
}

export function CurriculumSidebar({
  chapters,
  activeLessonId,
  completedMap,
  onSelectLesson,
  searchQuery,
  onSearchChange,
  isOpen,
  onToggleOpen,
  completedCount,
  totalLessonsCount,
  courseTitle = "دوره آموزشی",
  instructorName = "موسسه آموزشی جهت",
}: CurriculumSidebarProps) {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>("all");
  const [isListening, setIsListening] = useState(false);

  const handleVoiceSearch = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "fa-IR";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          onSearchChange(transcript);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (e) {
      console.error("Speech recognition error:", e);
      setIsListening(false);
    }
  };

  // Flat lessons list with sequential indexes
  const flatLessonsWithMeta = useMemo(() => {
    let globalIndex = 1;
    const result: {
      lesson: SerializedLesson;
      chapterTitle: string;
      chapterId: string;
      index: number;
    }[] = [];

    for (const chap of chapters) {
      for (const les of chap.lessons) {
        result.push({
          lesson: les,
          chapterTitle: chap.title,
          chapterId: chap.id,
          index: globalIndex++,
        });
      }
    }
    return result;
  }, [chapters]);

  // Current active lesson index
  const currentActiveIndex = useMemo(() => {
    const found = flatLessonsWithMeta.find((item) => item.lesson.id === activeLessonId);
    return found ? found.index : 1;
  }, [flatLessonsWithMeta, activeLessonId]);

  // Filtered lessons
  const filteredList = useMemo(() => {
    return flatLessonsWithMeta.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.lesson.title.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        item.chapterTitle.toLowerCase().includes(searchQuery.toLowerCase().trim());

      const matchesChapter =
        selectedChapterFilter === "all" || item.chapterId === selectedChapterFilter;

      return matchesSearch && matchesChapter;
    });
  }, [flatLessonsWithMeta, searchQuery, selectedChapterFilter]);

  const formatDuration = (min?: number) => {
    if (!min) return "۰۵:۰۰";
    const m = Math.floor(min);
    const s = Math.round((min - m) * 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      className="w-full rounded-2xl bg-card border border-border flex flex-col shadow-xl overflow-hidden xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] text-card-foreground"
    >
      {/* Playlist Card Header (Matching Reference 1) */}
      <div className="p-4 border-b border-border bg-muted/30 space-y-3 shrink-0">
        {/* Top Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
              <ListVideo className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-foreground truncate leading-tight">
                {courseTitle}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                <span className="truncate">موسسه آموزشی جهت</span>
                <span>•</span>
                <span className="shrink-0">
                  ویدیو {currentActiveIndex.toLocaleString("fa-IR")} از {totalLessonsCount.toLocaleString("fa-IR")}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons: Bookmark & Collapse */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsBookmarked(!isBookmarked)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isBookmarked
                  ? "bg-accent/15 border-accent/30 text-accent"
                  : "bg-card hover:bg-muted border-border text-muted-foreground hover:text-foreground"
              }`}
              title="نشان‌کردن این پلی‌لیست"
            >
              <Bookmark className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-2 rounded-xl bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title={isCollapsed ? "باز کردن لیست" : "جمع کردن لیست"}
            >
              {isCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Search & Chapter Filter Bar */}
        {!isCollapsed && (
          <div className="space-y-2 pt-1">
            {/* Search Pill Bar & Mic Button */}
            <div className="w-full flex items-center gap-2">
              <div className="relative flex-1 flex items-center rounded-full bg-background border border-border focus-within:border-primary/60 shadow-inner px-4 py-1.5 transition-all">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="جستجوی ویدیو در دوره..."
                  className="w-full bg-transparent border-0 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <Search className="w-4 h-4 text-muted-foreground shrink-0 mr-2" />
              </div>

              <button
                type="button"
                onClick={handleVoiceSearch}
                className={`p-2 rounded-full bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 ${
                  isListening
                    ? "text-primary border-primary animate-pulse bg-primary/10"
                    : ""
                }`}
                title="جستجوی صوتی"
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            {/* Chapter Pills (if more than 1 chapter) */}
            {chapters.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedChapterFilter("all")}
                  className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                    selectedChapterFilter === "all"
                      ? "bg-primary text-primary-foreground font-bold"
                      : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                  }`}
                >
                  همه فصل‌ها
                </button>
                {chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapterFilter(ch.id)}
                    className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                      selectedChapterFilter === ch.id
                        ? "bg-primary text-primary-foreground font-bold"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                    }`}
                  >
                    {ch.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Playlist Items List (Matching Reference 1) */}
      {!isCollapsed && (
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar min-h-[320px] max-h-[520px]">
          {filteredList.map(({ lesson, chapterTitle, index }) => {
            const isActive = lesson.id === activeLessonId;
            const isCompleted = completedMap[lesson.id];

            return (
              <div
                key={lesson.id}
                onClick={() => onSelectLesson(lesson.id)}
                className={`group flex items-center gap-2.5 p-2 rounded-xl transition-all cursor-pointer select-none ${
                  isActive
                    ? "bg-primary/15 border border-primary/30 text-foreground shadow-xs"
                    : "hover:bg-muted/50 text-muted-foreground border border-transparent"
                }`}
              >
                {/* Index Number on Side */}
                <div className="w-5 text-center shrink-0">
                  {isActive ? (
                    <Play className="w-3.5 h-3.5 text-primary fill-current mx-auto animate-pulse" />
                  ) : (
                    <span className="text-xs font-mono text-muted-foreground group-hover:text-foreground">
                      {index}
                    </span>
                  )}
                </div>

                {/* 16:9 Thumbnail Preview */}
                <div className="w-28 sm:w-32 aspect-video rounded-lg overflow-hidden relative shrink-0 bg-background border border-border group-hover:border-primary/40 transition-colors">
                  {lesson.thumbnailImage ? (
                    <img
                      src={lesson.thumbnailImage}
                      alt={lesson.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-muted/40">
                      <Play className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </div>
                  )}

                  {/* Duration Badge */}
                  <span className="absolute bottom-1 left-1 bg-background/90 text-[10px] font-mono text-foreground px-1.5 py-0.5 rounded leading-none backdrop-blur-xs border border-border/40">
                    {formatDuration(lesson.duration)}
                  </span>

                  {/* Progress Line */}
                  {lesson.progress > 0 && (
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-muted">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${Math.min(100, lesson.progress)}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Info Text Column */}
                <div className="flex-1 min-w-0 pr-1">
                  <h3
                    className={`text-xs font-bold leading-snug line-clamp-2 ${
                      isActive ? "text-foreground font-bold" : "text-foreground/90 group-hover:text-foreground"
                    }`}
                  >
                    {lesson.title}
                  </h3>

                  <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-muted-foreground">
                    <span className="truncate max-w-[130px]">موسسه آموزشی جهت</span>
                    <span className="w-3 h-3 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center text-[8px] font-bold">
                      ✓
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                    <span className="truncate">{chapterTitle}</span>
                    {isCompleted && (
                      <span className="inline-flex items-center gap-0.5 text-emerald-400 font-medium mr-auto">
                        <Check className="w-3 h-3" />
                        تکمیل شده
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filteredList.length === 0 && (
            <div className="py-10 text-center text-xs text-muted-foreground">
              جلسه‌ای با این مشخصات یافت نشد.
            </div>
          )}
        </div>
      )}

      {/* Playlist Footer Stats */}
      <div className="p-3 border-t border-border bg-card text-[11px] text-muted-foreground flex items-center justify-between shrink-0">
        <span>پیشرفت دوره:</span>
        <span className="font-bold text-foreground font-mono">
          {completedCount.toLocaleString("fa-IR")} از {totalLessonsCount.toLocaleString("fa-IR")} جلسه (
          {totalLessonsCount > 0
            ? Math.round((completedCount / totalLessonsCount) * 100).toLocaleString("fa-IR")
            : 0}
          ٪)
        </span>
      </div>
    </div>
  );
}
