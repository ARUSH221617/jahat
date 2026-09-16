"use client";

import React, { useEffect, useRef } from "react";
import {
  X,
  Search,
  Mic,
  CheckCircle2,
  Play,
  Circle,
  Download,
  ListVideo,
} from "lucide-react";
import type { SerializedChapter } from "./types";

interface CurriculumBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  chapters: SerializedChapter[];
  activeLessonId: string;
  completedMap: Record<string, boolean>;
  onSelectLesson: (id: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  completedCount: number;
  totalLessonsCount: number;
}

export function CurriculumBottomSheet({
  isOpen,
  onClose,
  chapters,
  activeLessonId,
  completedMap,
  onSelectLesson,
  searchQuery,
  onSearchChange,
  completedCount,
  totalLessonsCount,
}: CurriculumBottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isListening, setIsListening] = React.useState(false);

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

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const filteredChapters = React.useMemo(() => {
    if (!searchQuery.trim()) return chapters;
    const q = searchQuery.toLowerCase().trim();
    return chapters
      .map((chap) => {
        const matchingLessons = chap.lessons.filter((l) =>
          l.title.toLowerCase().includes(q)
        );
        return {
          ...chap,
          lessons: matchingLessons,
        };
      })
      .filter((chap) => chap.lessons.length > 0);
  }, [chapters, searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="سرفصل‌های دوره آموزشی"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Bottom Sheet Container */}
      <div
        ref={sheetRef}
        className="relative z-10 w-full max-h-[85vh] bg-card rounded-t-3xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-300 border-t border-border text-card-foreground"
      >
        {/* Physical Drag Handle Pill */}
        <div className="pt-3 pb-1 flex justify-center cursor-grab">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListVideo className="h-4.5 w-4.5 text-primary" />
            <h3 className="text-sm font-bold text-foreground">
              سرفصل‌های دوره
            </h3>
            <span className="text-[11px] text-muted-foreground font-bold bg-muted border border-border px-2 py-0.5 rounded-md">
              {completedCount.toLocaleString("fa-IR")} از {totalLessonsCount.toLocaleString("fa-IR")}
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-muted-foreground hover:text-foreground rounded-lg transition-colors cursor-pointer"
            aria-label="بستن سرفصل‌ها"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Field */}
        <div className="p-3 border-b border-border bg-muted/20">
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
        </div>

        {/* Lessons List by Chapter */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
          {filteredChapters.map((chapter) => (
            <div
              key={chapter.id}
              className="border border-border rounded-2xl bg-card overflow-hidden"
            >
              <div className="p-3 bg-muted/40 font-bold text-xs text-foreground border-b border-border flex items-center justify-between">
                <span>{chapter.title}</span>
                <span className="text-[10px] text-muted-foreground font-medium">
                  {chapter.lessons.length.toLocaleString("fa-IR")} درس
                </span>
              </div>

              <div className="divide-y divide-border/60">
                {chapter.lessons.map((lesson) => {
                  const isActive = lesson.id === activeLessonId;
                  const isCompleted = completedMap[lesson.id];

                  return (
                    <button
                      key={lesson.id}
                      onClick={() => {
                        onSelectLesson(lesson.id);
                        onClose();
                      }}
                      className={`w-full text-right p-3.5 flex items-start gap-3 text-xs transition-colors min-h-[48px] cursor-pointer ${
                        isActive
                          ? "bg-primary/15 text-foreground font-bold border-r-3 border-primary"
                          : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : isActive ? (
                          <Play className="h-4 w-4 text-primary fill-current" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground/40" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="leading-snug truncate">{lesson.title}</p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                          <span>
                            {lesson.duration
                              ? `${lesson.duration.toLocaleString("fa-IR")} دقیقه`
                              : "ویدیو"}
                          </span>
                          {lesson.attachmentUrl && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-0.5 text-primary">
                                <Download className="h-2.5 w-2.5" />
                                پیوست
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
