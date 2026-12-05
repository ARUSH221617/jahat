"use client";

import * as React from "react";

/**
 * Video stage for the in-video kind of the exam builder.
 *
 * It does what the lesson's interactive studio does — play the lesson,
 * scrub a timeline, and treat the playhead as "now" — but lives inside
 * the exam form: the author seeks to the moment a checkpoint should
 * pause the video, and that moment becomes the new checkpoint's time.
 *
 * The lesson's player data is fetched lazily from the existing
 * interactive-lesson endpoint, so exams that never pick the in-video
 * kind never pay for it.
 */

/** A quiz already saved on this lesson. Shown for context, never edited here. */
export interface ExistingQuizMarker {
  id: string;
  timestampSec: number;
  question: string;
}

export interface LessonVideoStageData {
  lessonId: string;
  title: string;
  /** HLS master when the asset is ready, else the legacy URL; null when the lesson has no video. */
  src: string | null;
  poster: string | null;
  durationSec: number;
  chapters: { id?: string; title: string; startTime: number; endTime?: number }[];
  existingQuizzes: ExistingQuizMarker[];
}

export type VideoStageStatus = "idle" | "loading" | "ready" | "error";

export interface VideoStage {
  status: VideoStageStatus;
  /** Set only once the stage is ready for the selected lesson. */
  data: LessonVideoStageData | null;
  /** Where the video is now, in seconds. */
  currentTime: number;
  /** The video's real length once the player reports it; 0 while unknown. */
  duration: number;
  /**
   * The length the lesson was *stored* with. Fed to the player once, as
   * its starting value; see `initialDurationSec` in VideoLessonStage for
   * why the stage must never feed a changing length back into it.
   */
  storedDurationSec: number;
  /** Last seek the author asked for; the player follows it. */
  seekTo: number | null;
  seek: (seconds: number) => void;
  /** Feed from the player's `onProgress`. */
  handleProgress: (positionSeconds: number, durationSeconds: number) => void;
  retry: () => void;
}

/* ------------------------------------------------------------------ */
/* Response parsing                                                    */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function positive(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Reads the interactive-lesson endpoint's response
 * (`GET /api/admin/lessons/:id/interactive`) into what the stage needs.
 * Throws on a response that is not a lesson, so a proxy error page or a
 * redirect never renders as a blank player.
 */
export function parseInteractiveLesson(
  payload: unknown,
  lessonId: string,
): LessonVideoStageData {
  const lesson = isRecord(payload) && isRecord(payload.lesson) ? payload.lesson : null;
  if (!lesson) throw new Error("Malformed lesson payload");

  const media = isRecord(lesson.mediaAsset) ? lesson.mediaAsset : null;
  const hls = media ? text(media.hlsMasterUrl) : null;
  const legacyDurationSec = positive(lesson.duration) * 60;

  const chapters = Array.isArray(lesson.videoChapters)
    ? lesson.videoChapters.flatMap((entry): LessonVideoStageData["chapters"] => {
        if (!isRecord(entry)) return [];
        const title = text(entry.title);
        if (!title) return [];
        return [
          {
            id: text(entry.id) ?? undefined,
            title,
            startTime: positive(entry.startTime),
            endTime: positive(entry.endTime) || undefined,
          },
        ];
      })
    : [];

  const existingQuizzes = Array.isArray(lesson.inVideoQuizzes)
    ? lesson.inVideoQuizzes.flatMap((entry): ExistingQuizMarker[] => {
        if (!isRecord(entry)) return [];
        const id = text(entry.id);
        if (!id) return [];
        return [{ id, timestampSec: positive(entry.timestampSec), question: text(entry.question) ?? "" }];
      })
    : [];

  return {
    lessonId,
    title: text(lesson.title) ?? "",
    // Same resolution the interactive studio uses.
    src: media && media.status === "READY" && hls ? hls : text(lesson.videoUrl),
    poster: text(lesson.thumbnailImage) ?? (media ? text(media.thumbnailUrl) : null),
    durationSec: media ? positive(media.durationSec) || legacyDurationSec : legacyDurationSec,
    chapters,
    existingQuizzes,
  };
}

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

/**
 * Stage state, tagged with the lesson it belongs to. Tagging lets the
 * hook tell "still loading the lesson you asked for" from "loaded"
 * without resetting state synchronously in an effect.
 */
interface StageState {
  lessonId: string | null;
  settled: "ready" | "error";
  data: LessonVideoStageData | null;
  currentTime: number;
  duration: number;
  seekTo: number | null;
}

const NO_STAGE: StageState = {
  lessonId: null,
  settled: "error",
  data: null,
  currentTime: 0,
  duration: 0,
  seekTo: null,
};

export function useVideoStage(lessonId: string): VideoStage {
  const [state, setState] = React.useState<StageState>(NO_STAGE);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!lessonId) return;
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/lessons/${encodeURIComponent(lessonId)}/interactive`,
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = parseInteractiveLesson(await response.json(), lessonId);
        if (!cancelled) {
          setState({
            lessonId,
            settled: "ready",
            data,
            currentTime: 0,
            duration: data.durationSec,
            seekTo: null,
          });
        }
      } catch {
        if (!cancelled) {
          setState({ ...NO_STAGE, lessonId });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [lessonId, attempt]);

  // State for another lesson means the requested one is still on its way.
  const isCurrent = state.lessonId === lessonId;
  const status: VideoStageStatus = !lessonId ? "idle" : isCurrent ? state.settled : "loading";

  const seek = React.useCallback((seconds: number) => {
    setState((prev) => {
      const safe = Math.max(0, prev.duration > 0 ? Math.min(prev.duration, seconds) : seconds);
      return { ...prev, currentTime: safe, seekTo: safe };
    });
  }, []);

  const handleProgress = React.useCallback(
    (positionSeconds: number, durationSeconds: number) => {
      setState((prev) => {
        // The player is the only source of the video's real length, and
        // its value is adopted exactly: rounding it, or ignoring small
        // changes, would leave the stage and the player disagreeing.
        const duration = durationSeconds > 0 ? durationSeconds : prev.duration;
        return { ...prev, currentTime: positionSeconds, duration };
      });
    },
    [],
  );

  const retry = React.useCallback(() => setAttempt((n) => n + 1), []);

  return {
    status,
    data: isCurrent ? state.data : null,
    currentTime: isCurrent ? state.currentTime : 0,
    duration: isCurrent ? state.duration : 0,
    // The stored length is a property of the lesson, so it never changes
    // while a lesson is on stage.
    storedDurationSec: isCurrent ? (state.data?.durationSec ?? 0) : 0,
    seekTo: isCurrent ? state.seekTo : null,
    seek,
    handleProgress,
    retry,
  };
}
