"use client";

import * as React from "react";
import Link from "next/link";
import { MonitorPlay, Plus, RotateCcw, Video } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Skeleton } from "@/components/ui/admin/skeleton";
import { VideoPlayer } from "@/components/ui/admin/video-player";
import { FormSection } from "./FormSection";
import { QuizTimeline } from "./QuizTimeline";
import { formatTimestampFa } from "./exam-form.utils";
import type { ExamFormApi } from "./use-exam-form";

/**
 * The player only re-renders when something it is told changes. The
 * playhead moves several times a second, and none of that is its
 * business: it follows `seekTo`, which changes only when the author seeks.
 */
const StageVideoPlayer = React.memo(VideoPlayer);

/**
 * The lesson's video, inside the in-video kind of the exam builder.
 *
 * Typing "12:45" asks the author to know the video by heart. This does
 * what the lesson's interactive studio does: play the lesson, scrub to
 * the moment, and make that moment the next checkpoint's time. Each
 * checkpoint on the timeline is a button that brings the video there.
 */
export function VideoLessonStage({ form }: { form: ExamFormApi }) {
  const { video, values, openAddQuestion } = form;
  const { status, data, currentTime, duration, storedDurationSec, seekTo } = video;
  // Checkpoints in the order the video meets them.
  const checkpoints = form.questions
    .map((q) => ({ localId: q.localId, timestampSec: q.timestampSec ?? 0 }))
    .sort((a, b) => a.timestampSec - b.timestampSec);

  // Stable identities for the memoized player.
  const chapters = data?.chapters ?? NO_CHAPTERS;
  const src = data?.src ?? undefined;
  const poster = data?.poster ?? undefined;
  const title = data?.title;

  const actions =
    status === "ready" && data?.src ? (
      <Button type="button" size="sm" onClick={() => openAddQuestion()}>
        <Plus className="size-3.5" />
        آزمونک در {formatTimestampFa(Math.floor(currentTime))}
      </Button>
    ) : undefined;

  return (
    <FormSection
      icon={<MonitorPlay />}
      title="ویدیوی درس"
      description="ویدیو را به لحظه‌ای ببرید که دانش‌آموز باید بسنجد چه آموخته؛ آزمونک جدید همان‌جا قرار می‌گیرد."
      actions={actions}
    >
      {status === "idle" ? <StagePlaceholder /> : null}
      {status === "loading" ? <StageSkeleton /> : null}
      {status === "error" ? <StageError onRetry={video.retry} /> : null}
      {status === "ready" && data && !data.src ? (
        <StageNoVideo courseId={values.courseId} />
      ) : null}
      {status === "ready" && data?.src ? (
        <div className="space-y-4">
          {/* LTR like every player: its controls and seekbar never mirror. */}
          <div
            dir="ltr"
            className="aspect-video overflow-hidden rounded-[22px] border border-border/70 bg-slate-950 shadow-xs"
          >
            <StageVideoPlayer
              key={data.lessonId}
              src={src}
              poster={poster}
              title={title}
              initialTime={0}
              seekTo={seekTo}
              autoPlay={false}
              // The player learns the true length from the stream once;
              // feeding a changing length back would make its setup
              // effect rebuild HLS and throw away every seek.
              durationSec={storedDurationSec}
              chaptersList={chapters}
              onProgress={video.handleProgress}
              className="h-full w-full"
            />
          </div>

          <QuizTimeline
            duration={duration}
            currentTime={currentTime}
            checkpoints={checkpoints}
            saved={data.existingQuizzes}
            onSeek={video.seek}
          />
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            نقطه‌های آبی، آزمونک‌های این فرم‌اند؛ حلقه‌های خاکستری، آزمونک‌هایی که پیش‌تر روی این درس ذخیره شده‌اند. برای جابه‌جایی دقیق، خط زمان را با کلیدهای جهت هم می‌توانید جلو و عقب ببرید.
          </p>
        </div>
      ) : null}
    </FormSection>
  );
}

const NO_CHAPTERS: { id?: string; title: string; startTime: number; endTime?: number }[] = [];

/** No lesson picked yet: say what this stage is for instead of an empty box. */
function StagePlaceholder() {
  return (
    <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-[22px] border border-dashed border-border bg-muted/20 px-6 text-center">
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-[18px] bg-muted text-muted-foreground"
      >
        <MonitorPlay className="size-6" />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-bold text-foreground">ویدیوی درس اینجا پخش می‌شود</p>
        <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
          درس ویدیویی را از بخش بالا انتخاب کنید تا بتوانید آزمونک‌ها را روی خودِ ویدیو بچینید.
        </p>
      </div>
    </div>
  );
}

/** Shaped like the player and timeline it stands in for. */
function StageSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="aspect-video w-full rounded-[22px]" />
      <Skeleton className="h-16 w-full rounded-[18px]" />
    </div>
  );
}

function StageError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex aspect-video flex-col items-center justify-center gap-3 rounded-[22px] border border-[#ffa100]/40 bg-[#fff4e0] px-6 text-center"
    >
      <p className="text-sm font-bold text-[#8a5600]">ویدیوی درس بارگذاری نشد</p>
      <p className="mx-auto max-w-xs text-xs leading-relaxed text-[#8a5600]">
        اتصال شبکه را بررسی کنید و دوباره تلاش کنید. سوال‌هایی که نوشته‌اید حفظ می‌شوند.
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onRetry}
        className="border-[#ffa100]/50 bg-card text-[#8a5600]"
      >
        <RotateCcw className="size-3.5" />
        تلاش مجدد
      </Button>
    </div>
  );
}

/** The lesson exists but has no video; checkpoints need one to pause. */
function StageNoVideo({ courseId }: { courseId: string }) {
  return (
    <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-[22px] border border-dashed border-border bg-muted/20 px-6 text-center">
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-[18px] bg-muted text-muted-foreground"
      >
        <Video className="size-6" />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-bold text-foreground">برای این درس ویدیویی بارگذاری نشده است</p>
        <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
          آزمونک درون‌ویدیویی به یک ویدیو نیاز دارد که در آن توقف کند. ابتدا ویدیو را از استودیوی سرفصل‌ها بارگذاری کنید.
        </p>
      </div>
      {courseId ? (
        <Link
          href={`/admin/courses/${courseId}/curriculum`}
          className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-[#0381fe] underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 rounded-md"
        >
          رفتن به استودیوی سرفصل‌ها
        </Link>
      ) : null}
    </div>
  );
}
