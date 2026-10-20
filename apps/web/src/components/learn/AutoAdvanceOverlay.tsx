"use client";

import React, { useEffect, useState } from "react";
import { Play, X } from "lucide-react";

interface AutoAdvanceOverlayProps {
  nextLessonTitle: string;
  nextLessonDuration?: number;
  onPlayNext: () => void;
  onCancel: () => void;
}

export function AutoAdvanceOverlay({
  nextLessonTitle,
  nextLessonDuration,
  onPlayNext,
  onCancel,
}: AutoAdvanceOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(10);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onPlayNext();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, onPlayNext]);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="w-full max-w-sm rounded-2xl bg-card border border-border p-6 shadow-xl text-center space-y-5">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            درس بعدی در راه است...
          </span>
          <h3 className="text-base font-bold text-foreground line-clamp-2">
            {nextLessonTitle}
          </h3>
          {Boolean(nextLessonDuration) && (
            <p className="text-xs text-muted-foreground">
              مدت زمان:{" "}
              {(nextLessonDuration! > 90
                ? Math.round(nextLessonDuration! / 60)
                : Math.round(nextLessonDuration!)).toLocaleString("fa-IR")}{" "}
              دقیقه
            </p>
          )}
        </div>

        {/* Circular Countdown Progress */}
        <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
          <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary flex items-center justify-center animate-spin" />
          <span className="absolute font-mono text-xl font-bold text-foreground">
            {secondsLeft}
          </span>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={onPlayNext}
            className="flex-1 py-2.5 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-90 transition flex items-center justify-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>پخش اکنون</span>
          </button>
          <button
            onClick={onCancel}
            className="py-2.5 px-4 rounded-xl border border-border text-foreground hover:bg-muted text-xs font-medium transition flex items-center justify-center gap-1.5"
          >
            <X className="w-3.5 h-3.5" />
            <span>لغو</span>
          </button>
        </div>
      </div>
    </div>
  );
}
