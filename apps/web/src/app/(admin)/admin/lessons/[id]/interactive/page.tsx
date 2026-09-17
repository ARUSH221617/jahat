"use client";

import React, { useEffect, useState, use, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  Bookmark,
  HelpCircle,
  MessageSquare,
  GraduationCap,
  Play,
  RotateCcw,
  Video,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import { VideoPlayer } from "@/components/ui/admin/video-player";
import { StudioTimeline } from "@/components/admin/interactive-video/studio-timeline";
import { ChaptersManager } from "@/components/admin/interactive-video/chapters-manager";
import { QuizManager } from "@/components/admin/interactive-video/quiz-manager";
import { TimestampComments } from "@/components/admin/interactive-video/timestamp-comments";
import { toast } from "sonner";

interface InteractiveStudioPageProps {
  params: Promise<{ id: string }>;
}

export default function InteractiveLessonStudioPage({
  params,
}: InteractiveStudioPageProps) {
  const router = useRouter();
  const { id: lessonId } = use(params);

  const [lesson, setLesson] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeTab, setActiveTab] = useState("chapters");

  // Modals trigger state
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [quizModalOpen, setQuizModalOpen] = useState(false);

  // Seek request tracker
  const [seekTime, setSeekTime] = useState<number | null>(null);

  const fetchLessonData = async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`);
      if (!res.ok) throw new Error("Failed to load lesson interactive data");
      const data = await res.json();
      setLesson(data.lesson);

      if (data.lesson?.mediaAsset?.durationSec) {
        setDuration(data.lesson.mediaAsset.durationSec);
      } else if (data.lesson?.duration) {
        setDuration(data.lesson.duration * 60);
      }
    } catch (err) {
      console.error("Error fetching lesson:", err);
      toast.error("خطا در بارگذاری استودیوی تعاملی ویدیو");
      router.push("/admin/courses");
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  useEffect(() => {
    fetchLessonData(true);
  }, [lessonId]);

  const handleSeek = (seconds: number) => {
    const safeSec = Math.max(0, Math.min(duration || 9999, seconds));
    setCurrentTime(safeSec);
    setSeekTime(safeSec);
  };

  const handleProgress = (pos: number, dur: number) => {
    setCurrentTime(pos);
    if (dur && dur > 0 && (!duration || Math.abs(duration - dur) > 2)) {
      setDuration(dur);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-muted-foreground text-sm flex items-center justify-center min-h-100">
        در حال بارگذاری استودیوی ویدیوی تعاملی...
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="p-8 text-center text-muted-foreground text-sm">
        جلسه آموزشی مورد نظر یافت نشد.
      </div>
    );
  }

  const videoSource =
    lesson.mediaAsset?.status === "READY" && lesson.mediaAsset?.hlsMasterUrl
      ? lesson.mediaAsset.hlsMasterUrl
      : lesson.videoUrl;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/admin/courses/${lesson.chapter?.courseId}/curriculum`}
            className="p-2 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
            title="بازگشت به استودیوی سرفصل‌ها"
          >
            <ArrowRight className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-bold">{lesson.title}</h2>
              <Badge variant="secondary" className="text-xs">
                استودیوی ویدیوی تعاملی
              </Badge>
              {lesson.chapter?.courseTitle && (
                <Badge
                  variant="outline"
                  className="text-xs text-muted-foreground"
                >
                  {lesson.chapter.courseTitle}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              سرفصل‌بندی زمانی، آزمونک‌های درون ویدیو (In-Video Quizzes) و
              مدیریت کامنت‌های تایم‌استمپ‌دار
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/admin/courses/${lesson.chapter?.courseId}/curriculum`}
            className="inline-flex items-center gap-1 text-xs border rounded-lg px-3 py-2 hover:bg-muted font-medium transition-colors"
          >
            <GraduationCap className="w-4 h-4" />
            استودیوی سرفصل‌ها
          </Link>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchLessonData(false)}
            className="text-xs h-9 gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            بروزرسانی داده‌ها
          </Button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT/TOP: Video Player & Multi-Track Timeline (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Video Player Box */}
          <div className="bg-slate-950 rounded-2xl overflow-hidden shadow-lg border border-slate-800 aspect-video relative flex items-center justify-center">
            {videoSource ? (
              <VideoPlayer
                key={lesson.id}
                src={videoSource}
                poster={
                  lesson.thumbnailImage ||
                  lesson.mediaAsset?.thumbnailUrl ||
                  undefined
                }
                title={lesson.title}
                initialTime={seekTime !== null ? seekTime : currentTime}
                seekTo={seekTime !== null ? seekTime : undefined}
                autoPlay={false}
                durationSec={duration}
                chaptersList={lesson.videoChapters || []}
                onProgress={handleProgress}
                className="w-full h-full"
              />
            ) : (
              <div className="text-center p-8 space-y-3 text-slate-400">
                <Video className="w-12 h-12 text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-200">
                  ویدیویی برای این جلسه بارگذاری نشده است.
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  ابتدا از طریق استودیوی سرفصل‌ها فایل ویدیویی جلسه را بارگذاری
                  کنید تا بتوانید سرفصل‌ها و آزمونک‌ها را پیاده کنید.
                </p>
                <Link
                  href={`/admin/courses/${lesson.chapter?.courseId}/curriculum`}
                  className="inline-flex items-center gap-1 text-xs text-primary underline pt-2"
                >
                  رفتن به استودیوی سرفصل‌ها و آپلود ویدیو
                </Link>
              </div>
            )}
          </div>

          {/* Interactive Multi-Track Timeline */}
          <StudioTimeline
            duration={duration}
            currentTime={currentTime}
            chapters={lesson.videoChapters || []}
            quizzes={lesson.inVideoQuizzes || []}
            comments={lesson.videoComments || []}
            onSeek={handleSeek}
            onAddChapterAtCurrent={() => {
              setActiveTab("chapters");
              setChapterModalOpen(true);
            }}
            onAddQuizAtCurrent={() => {
              setActiveTab("quizzes");
              setQuizModalOpen(true);
            }}
            onSelectChapter={() => setActiveTab("chapters")}
            onSelectQuiz={() => setActiveTab("quizzes")}
            onSelectComment={() => setActiveTab("comments")}
          />
        </div>

        {/* RIGHT/BOTTOM: Studio Management Tabs (5 Cols) */}
        <div className="lg:col-span-5 bg-card border rounded-2xl p-4 shadow-sm space-y-4">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full space-y-4"
          >
            <TabsList className="grid grid-cols-3 w-full h-10 p-1 bg-muted">
              <TabsTrigger value="chapters" className="text-xs gap-1.5 py-1.5">
                <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                سرفصل‌ها
                {lesson.videoChapters?.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] h-4 px-1 mr-0.5"
                  >
                    {lesson.videoChapters.length}
                  </Badge>
                )}
              </TabsTrigger>

              <TabsTrigger value="quizzes" className="text-xs gap-1.5 py-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-cyan-500" />
                آزمونک‌ها
                {lesson.inVideoQuizzes?.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] h-4 px-1 mr-0.5"
                  >
                    {lesson.inVideoQuizzes.length}
                  </Badge>
                )}
              </TabsTrigger>

              <TabsTrigger value="comments" className="text-xs gap-1.5 py-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
                پرسش‌ها
                {lesson.videoComments?.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] h-4 px-1 mr-0.5"
                  >
                    {lesson.videoComments.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: Chapters */}
            <TabsContent
              value="chapters"
              className="m-0 focus-visible:outline-none"
            >
              <ChaptersManager
                lessonId={lesson.id}
                duration={duration}
                currentTime={currentTime}
                chapters={lesson.videoChapters || []}
                onSeek={handleSeek}
                onRefresh={fetchLessonData}
                createModalOpen={chapterModalOpen}
                setCreateModalOpen={setChapterModalOpen}
              />
            </TabsContent>

            {/* TAB 2: In-Video Quizzes */}
            <TabsContent
              value="quizzes"
              className="m-0 focus-visible:outline-none"
            >
              <QuizManager
                lessonId={lesson.id}
                duration={duration}
                currentTime={currentTime}
                quizzes={lesson.inVideoQuizzes || []}
                onSeek={handleSeek}
                onRefresh={fetchLessonData}
                createModalOpen={quizModalOpen}
                setCreateModalOpen={setQuizModalOpen}
              />
            </TabsContent>

            {/* TAB 3: Timestamped Comments */}
            <TabsContent
              value="comments"
              className="m-0 focus-visible:outline-none"
            >
              <TimestampComments
                lessonId={lesson.id}
                currentTime={currentTime}
                comments={lesson.videoComments || []}
                onSeek={handleSeek}
                onRefresh={fetchLessonData}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
