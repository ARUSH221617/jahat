"use client";

import React, { useRef } from "react";
import { Bookmark, HelpCircle, MessageSquare, Plus, Flag } from "lucide-react";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";

export interface TimelineChapter {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  isSkippable?: boolean;
}

export interface TimelineQuiz {
  id: string;
  timestampSec: number;
  question: string;
  xpReward: number;
}

export interface TimelineComment {
  id: string;
  timestampSec: number;
  content: string;
  user: {
    name?: string | null;
    avatar?: string | null;
  };
}

interface StudioTimelineProps {
  duration: number; // in seconds
  currentTime: number; // in seconds
  chapters: TimelineChapter[];
  quizzes: TimelineQuiz[];
  comments: TimelineComment[];
  onSeek: (seconds: number) => void;
  onAddChapterAtCurrent: () => void;
  onAddQuizAtCurrent: () => void;
  onSelectChapter?: (chapter: TimelineChapter) => void;
  onSelectQuiz?: (quiz: TimelineQuiz) => void;
  onSelectComment?: (comment: TimelineComment) => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function StudioTimeline({
  duration,
  currentTime,
  chapters,
  quizzes,
  comments,
  onSeek,
  onAddChapterAtCurrent,
  onAddQuizAtCurrent,
  onSelectChapter,
  onSelectQuiz,
  onSelectComment,
}: StudioTimelineProps) {
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const safeDuration = duration > 0 ? duration : 1;
  const currentPercent = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current || duration <= 0) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <div className="bg-card border rounded-2xl p-4 shadow-sm space-y-4">
      {/* Header Info & Quick Add Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-black text-primary">
              {formatTime(currentTime)}
            </span>
            <span className="text-xs text-muted-foreground">/</span>
            <span className="font-mono text-xs text-muted-foreground">
              {formatTime(duration)}
            </span>
          </div>

          <Badge variant="outline" className="text-xs font-normal">
            {chapters.length} سرفصل
          </Badge>
          <Badge variant="outline" className="text-xs font-normal">
            {quizzes.length} آزمونک
          </Badge>
          <Badge variant="outline" className="text-xs font-normal">
            {comments.length} کامنت
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onAddChapterAtCurrent}
            className="text-xs h-8 gap-1 border-primary/30 hover:bg-primary/5 text-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <Bookmark className="w-3.5 h-3.5 ml-0.5 text-amber-500" />
            افزودن سرفصل در {formatTime(currentTime)}
          </Button>

          <Button
            size="sm"
            variant="default"
            onClick={onAddQuizAtCurrent}
            className="text-xs h-8 gap-1 bg-[#219ebc] hover:bg-[#1a8da9] text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            <HelpCircle className="w-3.5 h-3.5 ml-0.5" />
            افزودن آزمونک در {formatTime(currentTime)}
          </Button>
        </div>
      </div>

      {/* Multi-Track Visual Timeline */}
      <div className="space-y-2 select-none">
        {/* Track Label Legends */}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
          <span className="flex items-center gap-1">
            <Bookmark className="w-3 h-3 text-amber-500" /> لاین سرفصل‌ها
          </span>
          <span className="flex items-center gap-1">
            <HelpCircle className="w-3 h-3 text-cyan-500" /> لاین آزمونک‌ها
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare className="w-3 h-3 text-emerald-500" /> لاین نظرات کاربران
          </span>
        </div>

        {/* The Main Scrubber Area */}
        <div
          ref={timelineRef}
          onClick={handleTimelineClick}
          dir="ltr"
          className="relative h-20 bg-muted/60 hover:bg-muted/80 rounded-xl border border-border/80 cursor-pointer overflow-hidden transition-colors"
        >
          {/* Grid lines every 25% */}
          <div className="absolute inset-0 flex justify-between pointer-events-none opacity-20">
            <div className="w-px h-full bg-foreground border-r border-dashed" />
            <div className="w-px h-full bg-foreground border-r border-dashed" />
            <div className="w-px h-full bg-foreground border-r border-dashed" />
            <div className="w-px h-full bg-foreground border-r border-dashed" />
          </div>

          {/* 1. CHAPTER TRACK (Top Range Bars) */}
          <div className="absolute top-1.5 left-0 right-0 h-5 px-0.5 pointer-events-none">
            {chapters.map((ch, idx) => {
              const startPct = Math.min(100, Math.max(0, (ch.startTime / safeDuration) * 100));
              const endPct = Math.min(100, Math.max(startPct, (ch.endTime / safeDuration) * 100));
              const widthPct = Math.max(1, endPct - startPct);

              return (
                <div
                  key={ch.id || idx}
                  style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(ch.startTime);
                    onSelectChapter?.(ch);
                  }}
                  className="absolute top-0 bottom-0 pointer-events-auto rounded bg-amber-500/25 border border-amber-500/60 hover:bg-amber-500/40 transition-all flex items-center px-1.5 overflow-hidden group"
                  title={`${ch.title} (${formatTime(ch.startTime)} - ${formatTime(ch.endTime)})`}
                >
                  <Bookmark className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0 mr-1" />
                  <span className="text-[10px] font-bold text-amber-900 dark:text-amber-200 truncate group-hover:underline">
                    {ch.title}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 2. BASE PROGRESS BAR TRACK */}
          <div className="absolute top-8 left-0 right-0 h-2.5 bg-muted-foreground/15">
            <div
              style={{ width: `${currentPercent}%` }}
              className="absolute inset-y-0 left-0 bg-primary/70 rounded-r"
            />
          </div>

          {/* 3. QUIZ & COMMENT MARKERS TRACK (Bottom) */}
          <div className="absolute top-11.5 left-0 right-0 bottom-1 px-1 pointer-events-none">
            {/* Quizzes */}
            {quizzes.map((quiz, idx) => {
              const posPct = Math.min(100, Math.max(0, (quiz.timestampSec / safeDuration) * 100));

              return (
                <button
                  key={quiz.id || idx}
                  type="button"
                  style={{ left: `${posPct}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(quiz.timestampSec);
                    onSelectQuiz?.(quiz);
                  }}
                  className="absolute bottom-1 -translate-x-1/2 pointer-events-auto flex flex-col items-center group cursor-pointer"
                  title={`آزمونک در ${formatTime(quiz.timestampSec)}: ${quiz.question}`}
                >
                  <div className="w-5 h-5 rounded-full bg-cyan-500 text-white flex items-center justify-center shadow-md group-hover:scale-125 transition-transform border border-white dark:border-slate-900">
                    <HelpCircle className="w-3 h-3" />
                  </div>
                  <span className="text-[9px] font-mono bg-cyan-950/80 text-cyan-200 px-1 rounded mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {formatTime(quiz.timestampSec)}
                  </span>
                </button>
              );
            })}

            {/* Comments */}
            {comments.map((comment, idx) => {
              const posPct = Math.min(100, Math.max(0, (comment.timestampSec / safeDuration) * 100));

              return (
                <button
                  key={comment.id || idx}
                  type="button"
                  style={{ left: `${posPct}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(comment.timestampSec);
                    onSelectComment?.(comment);
                  }}
                  className="absolute top-0.5 -translate-x-1/2 pointer-events-auto flex items-center group cursor-pointer z-10"
                  title={`نظر در ${formatTime(comment.timestampSec)}: ${comment.content.slice(0, 30)}...`}
                >
                  <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-white flex items-center justify-center group-hover:scale-125 transition-transform shadow-xs">
                    <MessageSquare className="w-2 h-2" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* 4. CURRENT PLAYHEAD PIN */}
          <div
            style={{ left: `${currentPercent}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 pointer-events-none -translate-x-1/2 shadow-lg"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1 -mt-0.5 shadow-md ring-2 ring-white dark:ring-slate-900" />
          </div>
        </div>
      </div>
    </div>
  );
}
