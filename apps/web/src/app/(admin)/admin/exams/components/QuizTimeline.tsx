"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { formatTimestampFa, toFaNumber } from "./exam-form.utils";

export interface TimelineCheckpoint {
  localId: string;
  timestampSec: number;
}

/** Seconds the arrow keys move the playhead. */
const KEYBOARD_STEP_SEC = 5;

/**
 * The lesson's timeline with the checkpoints on it.
 *
 * Like the video's own seekbar this track is left-to-right and never
 * mirrored: time always runs the way the player runs. The track itself
 * is a slider (click, or arrow keys when focused); each checkpoint and
 * each already-saved quiz is a button above it that brings the video to
 * its moment. Nothing else happens on a click: the point is to see that
 * moment, so no dialog opens over the player.
 */
export function QuizTimeline({
  duration,
  currentTime,
  checkpoints,
  saved = [],
  onSeek,
  label = "خط زمان ویدیو",
  className,
}: {
  duration: number;
  currentTime: number;
  /** Checkpoints authored in this form, not saved yet. */
  checkpoints: TimelineCheckpoint[];
  /** Quizzes already saved on the lesson. */
  saved?: { id: string; timestampSec: number; question: string }[];
  onSeek: (seconds: number) => void;
  label?: string;
  className?: string;
}) {
  const labelId = React.useId();
  const safeDuration = duration > 0 ? duration : 1;
  const at = (seconds: number) => Math.min(100, Math.max(0, (seconds / safeDuration) * 100));
  const nowSec = Math.floor(currentTime);

  const seekFromPointer = (event: React.MouseEvent<HTMLDivElement>) => {
    const track = event.currentTarget;
    if (duration <= 0) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  const seekFromKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    let next: number | null = null;
    // The track is left-to-right, so the right arrow is always "later".
    if (event.key === "ArrowRight") next = currentTime + KEYBOARD_STEP_SEC;
    else if (event.key === "ArrowLeft") next = currentTime - KEYBOARD_STEP_SEC;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = duration;
    if (next === null) return;
    event.preventDefault();
    onSeek(next);
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span id={labelId} className="text-[11px] font-bold text-foreground">
          {label}
        </span>
        <span dir="ltr" className="font-mono text-xs font-black tabular-nums text-foreground">
          {formatTimestampFa(nowSec)}
          <span className="font-medium text-muted-foreground"> / {formatTimestampFa(duration)}</span>
        </span>
      </div>

      {/* Physical `left` below is deliberate: this box is pinned LTR. */}
      <div dir="ltr" className="relative">
        <div
          role="slider"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={nowSec}
          aria-valuetext={`${formatTimestampFa(nowSec)} از ${formatTimestampFa(duration)}`}
          onClick={seekFromPointer}
          onKeyDown={seekFromKeyboard}
          className="h-16 w-full cursor-pointer rounded-[18px] border border-border/70 bg-muted/50 outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-[#0381fe]/40"
        />

        {/* Visual layers: they draw, they never take the pointer. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px]">
          <div
            className="absolute inset-y-0 left-0 bg-[#0381fe]/15"
            style={{ width: `${at(nowSec)}%` }}
          />
          {[25, 50, 75].map((tick) => (
            <span
              key={tick}
              className="absolute inset-y-0 w-px border-e border-dashed border-foreground/25"
              style={{ left: `${tick}%` }}
            />
          ))}
          <div
            className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#ff647c]"
            style={{ left: `${at(nowSec)}%` }}
          >
            <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff647c] ring-2 ring-card" />
          </div>
        </div>

        {/* Markers sit on top of the track so each is a real button. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-1.5 h-6">
          {saved.map((quiz) => (
            <button
              key={quiz.id}
              type="button"
              title={`آزمونک ذخیره‌شده در ${formatTimestampFa(quiz.timestampSec)}${quiz.question ? `: ${quiz.question}` : ""}`}
              aria-label={`آزمونک ذخیره‌شده در ${formatTimestampFa(quiz.timestampSec)}؛ پرش به این زمان`}
              onClick={() => onSeek(quiz.timestampSec)}
              className="pointer-events-auto absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 border-muted-foreground/70 bg-card transition-transform outline-none hover:scale-125 focus-visible:ring-2 focus-visible:ring-[#0381fe]/40"
              style={{ left: `${at(quiz.timestampSec)}%` }}
            />
          ))}
          {checkpoints.map((checkpoint, index) => (
            <button
              key={checkpoint.localId}
              type="button"
              title={`آزمونک ${toFaNumber(index + 1)} در ${formatTimestampFa(checkpoint.timestampSec)}`}
              aria-label={`آزمونک ${toFaNumber(index + 1)} در ${formatTimestampFa(checkpoint.timestampSec)}؛ پرش به این زمان`}
              onClick={() => onSeek(checkpoint.timestampSec)}
              className="pointer-events-auto absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-[#0381fe] shadow-[0_0_0_2px] shadow-card transition-transform outline-none hover:scale-125 focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 focus-visible:ring-offset-2"
              style={{ left: `${at(checkpoint.timestampSec)}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
