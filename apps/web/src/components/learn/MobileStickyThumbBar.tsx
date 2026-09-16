"use client";

import React from "react";
import {
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Check,
  Menu,
} from "lucide-react";
import type { SerializedLesson } from "./types";

interface MobileStickyThumbBarProps {
  currentLesson: SerializedLesson | null;
  prevLesson: SerializedLesson | null;
  nextLesson: SerializedLesson | null;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onSelectLesson: (id: string) => void;
  onOpenCurriculum: () => void;
}

export function MobileStickyThumbBar({
  currentLesson,
  prevLesson,
  nextLesson,
  isCompleted,
  onToggleComplete,
  onSelectLesson,
  onOpenCurriculum,
}: MobileStickyThumbBarProps) {
  return (
    <nav
      dir="rtl"
      aria-label="ناوبری سریع درس"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-2xl flex items-center justify-between gap-2"
    >
      {/* Previous Lesson */}
      <button
        disabled={!prevLesson}
        onClick={() => prevLesson && onSelectLesson(prevLesson.id)}
        className="flex-1 inline-flex items-center justify-center gap-0.5 rounded-xl text-xs font-medium border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 h-9.5 px-2 transition-colors cursor-pointer"
        aria-label="درس قبلی"
      >
        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="truncate">قبلی</span>
      </button>

      {/* Mark Complete Toggle */}
      {currentLesson && (
        <button
          onClick={onToggleComplete}
          className={`flex-1.5 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all h-9.5 px-3 cursor-pointer ${
            isCompleted
              ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
              : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm shadow-primary/20"
          }`}
          aria-label={isCompleted ? "درس تکمیل شده" : "ثبت تکمیل درس"}
        >
          {isCompleted ? (
            <>
              <Check className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="truncate">تکمیل شد</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="truncate">ثبت تکمیل</span>
            </>
          )}
        </button>
      )}

      {/* Next Lesson */}
      <button
        disabled={!nextLesson}
        onClick={() => nextLesson && onSelectLesson(nextLesson.id)}
        className="flex-1 inline-flex items-center justify-center gap-0.5 rounded-xl text-xs font-medium border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 h-9.5 px-2 transition-colors cursor-pointer"
        aria-label="درس بعدی"
      >
        <span className="truncate">بعدی</span>
        <ChevronLeft className="h-4 w-4 text-muted-foreground shrink-0" />
      </button>
    </nav>
  );
}
