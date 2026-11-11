"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Play,
  CheckCircle2,
  X,
  ArrowLeft,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { VideoPlayer } from "@/components/ui/video-player";
import { InteractiveCheckpointOverlay, type CheckpointData } from "./InteractiveCheckpointOverlay";
import type { SerializedLesson } from "./types";

interface VideoStageProps {
  currentLesson: SerializedLesson | null;
  currentChapterTitle?: string;
  watermarkText?: string;
  nextLesson: SerializedLesson | null;
  onLessonEnded: () => void;
  onAdvanceToNext: () => void;
  onTimeUpdate?: (seconds: number) => void;
  initialSeekTime?: number;
  isTheaterMode?: boolean;
  onToggleTheater?: () => void;
  autoAdvanceDisabled?: boolean;
}

export function VideoStage({
  currentLesson,
  currentChapterTitle,
  watermarkText,
  nextLesson,
  onLessonEnded,
  onAdvanceToNext,
  onTimeUpdate,
  initialSeekTime = 0,
  isTheaterMode = false,
  onToggleTheater,
  autoAdvanceDisabled = false,
}: VideoStageProps) {
  // Auto-advance overlay state
  const [showAutoAdvance, setShowAutoAdvance] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const [isCountdownPaused, setIsCountdownPaused] = useState(false);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Interactive checkpoint state
  const [activeCheckpoint, setActiveCheckpoint] = useState<CheckpointData | null>(null);
  const answeredCheckpointsRef = useRef<Set<string>>(new Set());

  // Resume prompt state
  const [showResumeBanner, setShowResumeBanner] = useState<boolean>(() => {
    return (
      initialSeekTime > 30 &&
      currentLesson?.duration !== undefined &&
      initialSeekTime < currentLesson.duration * 60 - 30
    );
  });

  // Progress throttling and exit beacon refs
  const lastProgressSyncRef = useRef<number>(0);
  const lastPositionRef = useRef<number>(initialSeekTime || 0);

  // Synchronized chapters / moments for chunked progress bars and chapters navigation
  const videoChapters = useMemo(() => {
    if (currentLesson?.videoChapters && currentLesson.videoChapters.length > 0) {
      return currentLesson.videoChapters;
    }
    return [];
  }, [currentLesson]);

  // Dispatch exit timestamp using navigator.sendBeacon on page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (currentLesson?.id && lastPositionRef.current > 0) {
        try {
          const payload = JSON.stringify({
            lessonId: currentLesson.id,
            currentTime: Math.round(lastPositionRef.current),
          });
          if (navigator.sendBeacon) {
            const blob = new Blob([payload], { type: "application/json" });
            navigator.sendBeacon("/api/user/progress", blob);
          }
        } catch (e) {
          console.error("sendBeacon error:", e);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [currentLesson?.id]);

  // Clean up timer on unmount or lesson change
  useEffect(() => {
    setShowAutoAdvance(false);
    setCountdown(10);
    setIsCountdownPaused(false);
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
  }, [currentLesson?.id]);

  // Handle countdown interval
  useEffect(() => {
    if (!showAutoAdvance) return;

    if (countdown <= 0) {
      setShowAutoAdvance(false);
      onAdvanceToNext();
      return;
    }

    if (isCountdownPaused) return;

    countdownIntervalRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current!);
          onAdvanceToNext();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [showAutoAdvance, countdown, isCountdownPaused, onAdvanceToNext]);

  // Keyboard shortcut (Escape) to cancel auto-advance
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showAutoAdvance) {
        handleCancelAutoAdvance();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAutoAdvance]);

  // Pause countdown if user is typing
  useEffect(() => {
    if (!showAutoAdvance) return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        setIsCountdownPaused(true);
      }
    };

    const handleFocusOut = () => {
      setIsCountdownPaused(false);
    };

    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, [showAutoAdvance]);

  const handleEnded = () => {
    onLessonEnded();

    if (nextLesson && !autoAdvanceDisabled) {
      setCountdown(10);
      setShowAutoAdvance(true);
    }
  };

  const handleCancelAutoAdvance = () => {
    setShowAutoAdvance(false);
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
  };

  const handleImmediateAdvance = () => {
    setShowAutoAdvance(false);
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    onAdvanceToNext();
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className={`w-full bg-black relative flex items-center justify-center aspect-video overflow-hidden rounded-2xl shadow-2xl transition-all duration-300 border border-border ${
        isTheaterMode
          ? "max-h-[85vh]"
          : "max-h-[76vh]"
      }`}
    >
      {/* Resume Pill Banner */}
      {showResumeBanner && currentLesson?.videoUrl && (
        <div
          dir="rtl"
          className="absolute top-4 right-4 z-30 bg-card/95 text-card-foreground border border-border py-1.5 px-3 rounded-xl shadow-2xl flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 duration-300 text-xs backdrop-blur-md"
        >
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <Clock className="h-3.5 w-3.5 text-primary" />
            <span>ادامه از {formatSeconds(initialSeekTime)}؟</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowResumeBanner(false)}
              className="h-6 px-2.5 text-[11px] bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-lg transition-colors cursor-pointer"
            >
              ادامه
            </button>
            <button
              onClick={() => setShowResumeBanner(false)}
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground rounded-lg transition-colors cursor-pointer"
            >
              از ابتدا
            </button>
          </div>
        </div>
      )}

      {/* Main Video Player */}
      {currentLesson?.videoUrl ? (
        <VideoPlayer
          key={currentLesson.id}
          src={currentLesson.videoUrl}
          poster={currentLesson.thumbnailImage || undefined}
          title={currentLesson.title}
          currentChapterTitle={currentChapterTitle}
          watermarkText={watermarkText || "مؤسسه آموزشی جهت"}
          autoPlay={false}
          initialTime={showResumeBanner ? initialSeekTime : 0}
          onEnded={handleEnded}
          onNextVideo={nextLesson ? onAdvanceToNext : undefined}
          chaptersList={videoChapters}
          durationSec={currentLesson?.duration ? currentLesson.duration * 60 : 0}
          onToggleTheater={onToggleTheater}
          isTheaterMode={isTheaterMode}
          onProgress={(pos) => {
            lastPositionRef.current = pos;

            // Pause playback and show interactive checkpoint when reaching timestamp
            if (currentLesson?.checkpoints && currentLesson.checkpoints.length > 0) {
              const pendingCheckpoint = currentLesson.checkpoints.find(
                (cp) =>
                  !answeredCheckpointsRef.current.has(cp.id) &&
                  pos >= cp.timestampSec &&
                  pos <= cp.timestampSec + 2
              );
              if (pendingCheckpoint && !activeCheckpoint) {
                const videoEl = document.querySelector("video");
                videoEl?.pause();
                setActiveCheckpoint(pendingCheckpoint);
              }
            }

            const now = Date.now();
            if (now - lastProgressSyncRef.current >= 15000) {
              lastProgressSyncRef.current = now;
              if (onTimeUpdate) onTimeUpdate(pos);
            }
          }}
          className="w-full h-full"
        />
      ) : (
        <div
          dir="rtl"
          className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground space-y-3"
        >
          <div className="w-14 h-14 rounded-2xl bg-card border border-border flex items-center justify-center shadow-inner">
            <Play className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="font-bold text-sm text-foreground">
            ویدیویی برای این جلسه بارگذاری نشده است.
          </p>
          <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
            از توضیحات متنی و فایل‌های پیوست جلسه در پنل پایین استفاده نمایید.
          </p>
        </div>
      )}

      {/* 10-Second Auto-Advance Countdown Overlay */}
      {showAutoAdvance && nextLesson && (
        <div
          dir="rtl"
          className="absolute inset-0 z-40 bg-background/85 backdrop-blur-md flex items-center justify-center p-4 text-foreground animate-in fade-in duration-300"
        >
          <div className="bg-card text-card-foreground border border-border rounded-2xl p-6 sm:p-7 max-w-md w-full shadow-2xl text-center space-y-4 relative">
            <button
              onClick={handleCancelAutoAdvance}
              className="absolute top-4 left-4 text-muted-foreground hover:text-foreground p-1 rounded-lg transition-colors cursor-pointer"
              title="لغو خودکار (Esc)"
              aria-label="بستن پنجره خودکار"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <div>
              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-0.5 rounded-full">
                درس تکمیل شد
              </span>
              <h3 className="text-base font-bold text-card-foreground mt-2 leading-snug">
                درس بعدی: {nextLesson.title}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {nextLesson.duration ? `${nextLesson.duration} دقیقه` : ""}
              </p>
            </div>

            {/* Circular Countdown Timer */}
            <div className="flex flex-col items-center justify-center space-y-1 py-1">
              <div className="relative w-14 h-14 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="28"
                    cy="28"
                    r="24"
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    className="text-muted"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r="24"
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    strokeDasharray={150.8}
                    strokeDashoffset={150.8 * (1 - countdown / 10)}
                    className="text-primary transition-all duration-1000 ease-linear"
                  />
                </svg>
                <span className="absolute text-sm font-bold text-foreground font-mono">
                  {countdown.toLocaleString("fa-IR")}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isCountdownPaused
                  ? "متوقف شد (در حال تایپ)"
                  : "ثانیه تا پخش خودکار درس بعد"}
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-center gap-2 pt-1">
              <Button
                onClick={handleImmediateAdvance}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-xl px-4 py-2 gap-1.5 shadow-sm cursor-pointer"
              >
                <span>شروع درس بعدی</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="outline"
                onClick={handleCancelAutoAdvance}
                className="border-border bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 text-xs rounded-xl px-3.5 py-2 cursor-pointer"
              >
                لغو انتقال
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Checkpoint Quiz Overlay */}
      {activeCheckpoint && (
        <InteractiveCheckpointOverlay
          checkpoint={activeCheckpoint}
          isOpen={!!activeCheckpoint}
          onSubmit={() => {
            answeredCheckpointsRef.current.add(activeCheckpoint.id);
          }}
          onResume={() => {
            setActiveCheckpoint(null);
            const videoEl = document.querySelector("video");
            videoEl?.play().catch(() => {});
          }}
        />
      )}
    </div>
  );
}
