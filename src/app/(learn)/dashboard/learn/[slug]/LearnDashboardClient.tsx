"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  CheckCircle2,
  Circle,
  FileText,
  MessageSquare,
  Download,
  Search,
  BookOpen,
  ArrowRight,
  PanelLeftClose,
  PanelLeft,
  Sparkles,
  Send,
  Loader2,
  Clock,
  Menu,
  X,
  Share2,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GlassVideoPlayer } from "@/components/ui/glass-video-player";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { MDXRenderer } from "@/components/mdx/MDXRenderer";
import type {
  EnrolledCourseItem,
  SerializedChapter,
  SerializedLesson,
} from "./page";

interface LearnDashboardClientProps {
  enrolledCourses?: EnrolledCourseItem[];
  activeCourseId: string;
  activeCourseSlug: string;
  courseTitle: string;
  courseDescription: string | null;
  chapters: SerializedChapter[];
  initialLessonId: string;
  userMobile: string;
  userName: string;
  userId: string;
}

interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  rating?: number | null;
  user?: {
    id: string;
    name?: string | null;
    role?: string | null;
  };
  replies?: CommentItem[];
}

export function LearnDashboardClient({
  activeCourseId,
  activeCourseSlug,
  courseTitle,
  courseDescription,
  chapters,
  initialLessonId,
  userMobile,
  userName,
  userId,
}: LearnDashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Active lesson state initialized from prop or URL
  const [activeLessonId, setActiveLessonId] = useState<string>(() => {
    const urlLesson =
      searchParams.get("lesson") || searchParams.get("lessonId");
    return urlLesson || initialLessonId;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("overview");

  // Sync state with URL changes if searchParams update
  useEffect(() => {
    const urlLesson =
      searchParams.get("lesson") || searchParams.get("lessonId");
    if (urlLesson && urlLesson !== activeLessonId) {
      setActiveLessonId(urlLesson);
    }
  }, [searchParams]);

  // Progress state mapping: lessonId -> boolean
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(
    () => {
      const initialMap: Record<string, boolean> = {};
      for (const chap of chapters) {
        for (const les of chap.lessons) {
          if (les.completed) {
            initialMap[les.id] = true;
          }
        }
      }
      return initialMap;
    },
  );

  const [savingProgress, setSavingProgress] = useState(false);

  // Flattened lessons list
  const allLessons = useMemo(() => {
    return chapters.flatMap((c) => c.lessons);
  }, [chapters]);

  // Active Lesson
  const currentLesson = useMemo(() => {
    return (
      allLessons.find((l) => l.id === activeLessonId) || allLessons[0] || null
    );
  }, [allLessons, activeLessonId]);

  // Current Chapter
  const currentChapter = useMemo(() => {
    if (!currentLesson) return null;
    return chapters.find((c) =>
      c.lessons.some((l) => l.id === currentLesson.id),
    );
  }, [chapters, currentLesson]);

  // Navigation: Next & Prev Lessons
  const currentIndex = useMemo(() => {
    if (!currentLesson) return -1;
    return allLessons.findIndex((l) => l.id === currentLesson.id);
  }, [allLessons, currentLesson]);

  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson =
    currentIndex >= 0 && currentIndex < allLessons.length - 1
      ? allLessons[currentIndex + 1]
      : null;

  // Completion calculation
  const totalLessonsCount = allLessons.length;
  const completedCount = useMemo(() => {
    return Object.values(completedMap).filter(Boolean).length;
  }, [completedMap]);

  const completionPercentage =
    totalLessonsCount > 0
      ? Math.round((completedCount / totalLessonsCount) * 100)
      : 0;

  // Active Accordion items (open current chapter by default)
  const defaultAccordionValue = useMemo(() => {
    return currentChapter ? [currentChapter.id] : [];
  }, [currentChapter]);

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  // Load comments
  useEffect(() => {
    let cancelled = false;
    async function fetchComments() {
      if (!activeCourseId) return;
      setLoadingComments(true);
      try {
        const res = await fetch(
          `/api/comments?type=course&connectId=${activeCourseId}`,
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setComments(data);
          }
        }
      } catch (err) {
        console.error("Error fetching comments:", err);
      } finally {
        if (!cancelled) setLoadingComments(false);
      }
    }
    fetchComments();
    return () => {
      cancelled = true;
    };
  }, [activeCourseId]);

  // Submit comment
  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: newCommentText.trim(),
          type: "course",
          connectId: activeCourseId,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setComments((prev) => [created, ...prev]);
        setNewCommentText("");
      }
    } catch (err) {
      console.error("Failed to post comment:", err);
    } finally {
      setSubmittingComment(false);
    }
  };

  // Toggle lesson completed
  const handleToggleCompleted = async (lessonId: string): Promise<boolean> => {
    const prevState = !!completedMap[lessonId];
    const nextState = !prevState;
    setCompletedMap((prev) => ({ ...prev, [lessonId]: nextState }));
    setSavingProgress(true);
    try {
      const res = await fetch("/api/user/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          completed: nextState,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to update progress: ${res.status}`);
      }
      return true;
    } catch (err) {
      console.error(
        "Failed to update progress, reverting optimistic update:",
        err,
      );
      setCompletedMap((prev) => ({ ...prev, [lessonId]: prevState }));
      return false;
    } finally {
      setSavingProgress(false);
    }
  };

  // Switch active lesson and update URL
  const handleSelectLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setMobileSidebarOpen(false);

    // Update URL shallowly or with router replace: /dashboard/learn/[slug]?lesson=[lessonId]
    const currentBase = `/dashboard/learn/${encodeURIComponent(activeCourseSlug)}`;
    router.replace(`${currentBase}?lesson=${encodeURIComponent(lessonId)}`, {
      scroll: false,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Video ended callback: mark completed and auto-advance
  const handleVideoEnded = async () => {
    if (currentLesson && !completedMap[currentLesson.id]) {
      await handleToggleCompleted(currentLesson.id);
    }
    if (nextLesson) {
      handleSelectLesson(nextLesson.id);
    }
  };

  // Filter lessons in sidebar
  const filteredChapters = useMemo(() => {
    if (!searchQuery.trim()) return chapters;
    const query = searchQuery.toLowerCase().trim();
    return chapters
      .map((chap) => {
        const matchingLessons = chap.lessons.filter((l) =>
          l.title.toLowerCase().includes(query),
        );
        return {
          ...chap,
          lessons: matchingLessons,
        };
      })
      .filter((chap) => chap.lessons.length > 0);
  }, [chapters, searchQuery]);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-[#219ebc]/20 selection:text-[#004e75]"
    >
      {/* Top Header Bar */}
      <header className="h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link
            href="/dashboard/courses"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#004e75] bg-slate-100/80 hover:bg-slate-200/80 border border-slate-200 px-3.5 py-2 rounded-xl transition-all duration-200 shrink-0 group shadow-2xs"
          >
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 text-[#219ebc]" />
            <span className="hidden sm:inline">بازگشت به پنل</span>
          </Link>

          <div className="h-5 w-px bg-slate-200 hidden sm:block" />

          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-xs sm:text-sm font-black text-[#004e75] tracking-tight truncate max-w-55 sm:max-w-md">
              {courseTitle}
            </h1>
          </div>
        </div>

        {/* Header Right / Stats & Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Progress Indicator */}
          <div className="hidden md:flex items-center gap-3.5 bg-slate-100/80 border border-slate-200 px-4 py-2 rounded-2xl shadow-inner">
            <div className="text-right">
              <p className="text-[10px] text-slate-500 font-bold">
                پیشرفت دوره
              </p>
              <p className="text-xs font-black text-[#219ebc]">
                {completionPercentage.toLocaleString("fa-IR")}٪
              </p>
            </div>
            <div className="w-24">
              <Progress
                value={completionPercentage}
                className="h-1.5 bg-slate-200"
              />
            </div>
          </div>

          {/* Mobile Sidebar Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="lg:hidden text-slate-700 hover:text-[#004e75] hover:bg-slate-100 border border-slate-200 rounded-xl"
            title="سرفصل‌ها"
          >
            {mobileSidebarOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>

          {/* Desktop Sidebar Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden lg:flex text-slate-600 hover:text-[#004e75] hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
            title={sidebarOpen ? "بستن سرفصل‌ها" : "باز کردن سرفصل‌ها"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4.5 w-4.5" />
            ) : (
              <PanelLeft className="h-4.5 w-4.5" />
            )}
          </Button>
        </div>
      </header>

      {/* Main Grid: Split Layout */}
      <div className="flex-1 flex flex-col lg:flex-row relative">
        {/* Main Content Area: Video Player & Info */}
        <main
          className={`flex-1 flex flex-col transition-all duration-300 ${
            sidebarOpen ? "lg:mr-0" : ""
          }`}
        >
          {/* Video Player Container with ambient styling */}
          <div className="w-full bg-slate-950 relative flex items-center justify-center aspect-video max-h-[72vh] border-b border-slate-200/80 shadow-md">
            {currentLesson?.videoUrl ? (
              <GlassVideoPlayer
                key={currentLesson.id}
                src={currentLesson.videoUrl}
                poster={currentLesson.thumbnailImage || undefined}
                title={currentLesson.title}
                currentChapterTitle={currentChapter?.title}
                watermarkText={`${userName || userMobile || "جهت"} - پخش اختصاصی`}
                autoPlay={false}
                onEnded={handleVideoEnded}
                className="w-full h-full"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg">
                  <Play className="h-8 w-8 text-[#219ebc]" />
                </div>
                <p className="font-extrabold text-sm text-slate-200">
                  ویدیویی برای این درس بارگذاری نشده است.
                </p>
                <p className="text-xs text-slate-400 max-w-sm">
                  می‌توانید از بخش توضیحات و فایل‌های ضمیمه این مبحث استفاده
                  کنید.
                </p>
              </div>
            )}
          </div>

          {/* Lesson Action Bar & Navigation */}
          <div className="border-b border-slate-200/80 bg-white p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5 font-medium flex-wrap">
                <span className="text-[#219ebc] font-bold truncate max-w-50 sm:max-w-none">
                  {currentChapter?.title || "سرفصل دوره"}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 shrink-0">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {currentLesson?.duration
                    ? `${currentLesson.duration} دقیقه`
                    : "مدت نامشخص"}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-[#004e75] leading-snug">
                {currentLesson?.title || "درسی انتخاب نشده است"}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0">
              {/* Prev Lesson */}
              <Button
                variant="outline"
                size="sm"
                disabled={!prevLesson}
                onClick={() => prevLesson && handleSelectLesson(prevLesson.id)}
                className="flex-1 sm:flex-initial justify-center rounded-xl text-xs font-bold border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#004e75] disabled:opacity-40 px-2.5 sm:px-3.5 h-9"
              >
                <ChevronRight className="h-4 w-4 ml-1 text-slate-400 shrink-0" />
                <span className="truncate">درس قبلی</span>
              </Button>

              {/* Toggle Completed Button */}
              {currentLesson && (
                <Button
                  size="sm"
                  onClick={() => handleToggleCompleted(currentLesson.id)}
                  className={`flex-1 sm:flex-initial justify-center rounded-xl text-[11px] sm:text-xs font-black transition-all shadow-md px-2.5 sm:px-3.5 h-9 ${
                    completedMap[currentLesson.id]
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100/80 shadow-emerald-100/50"
                      : "bg-[#219ebc] hover:bg-[#1a8da9] text-white shadow-[#219ebc]/20"
                  }`}
                >
                  {completedMap[currentLesson.id] ? (
                    <>
                      <Check className="h-4 w-4 ml-1 text-emerald-600 shrink-0" />
                      <span className="truncate">تکمیل شد</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 ml-1 shrink-0" />
                      <span className="truncate">ثبت تکمیل</span>
                    </>
                  )}
                </Button>
              )}

              {/* Next Lesson */}
              <Button
                variant="outline"
                size="sm"
                disabled={!nextLesson}
                onClick={() => nextLesson && handleSelectLesson(nextLesson.id)}
                className="flex-1 sm:flex-initial justify-center rounded-xl text-xs font-bold border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#004e75] disabled:opacity-40 px-2.5 sm:px-3.5 h-9"
              >
                <span className="truncate">درس بعدی</span>
                <ChevronLeft className="h-4 w-4 mr-1 text-slate-400 shrink-0" />
              </Button>
            </div>
          </div>

          {/* Lesson Details Tabs */}
          <div className="p-4 sm:p-6 max-w-5xl">
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="space-y-6"
            >
              <div className="overflow-x-auto pb-1.5 scrollbar-none">
                <TabsList className="bg-slate-100 border border-slate-200 p-1 rounded-2xl inline-flex w-max sm:w-auto min-w-full sm:min-w-0 h-auto gap-1">
                  <TabsTrigger
                    value="overview"
                    className="flex-1 sm:flex-initial shrink-0 rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-slate-600 gap-1.5 transition-all py-2 px-3 whitespace-nowrap"
                  >
                    <FileText className="h-4 w-4 shrink-0" />
                    <span>توضیحات و مباحث</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="resources"
                    className="flex-1 sm:flex-initial shrink-0 rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-slate-600 gap-1.5 transition-all py-2 px-3 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>فایل‌های ضمیمه</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="discussion"
                    className="flex-1 sm:flex-initial shrink-0 rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-slate-600 gap-1.5 transition-all py-2 px-3 whitespace-nowrap"
                  >
                    <MessageSquare className="h-4 w-4 shrink-0" />
                    <span>پرسش و پاسخ</span>
                    <span className="text-[10px] bg-slate-200/80 data-[state=active]:bg-white/25 px-1.5 py-0.5 rounded-full mr-0.5 font-black">
                      {comments.length.toLocaleString("fa-IR")}
                    </span>
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Tab 1: Overview & Notes */}
              <TabsContent value="overview" className="space-y-4">
                <div
                  className="bg-white border border-slate-100 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm text-right"
                  dir="rtl"
                >
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Sparkles className="h-4 w-4 text-[#219ebc]" />
                    <h3 className="text-sm font-extrabold text-[#004e75]">
                      درباره این جلسه
                    </h3>
                  </div>
                  {currentLesson?.description ? (
                    <div
                      className="text-sm text-slate-700 leading-loose font-normal text-right prose prose-slate max-w-none prose-p:my-2 prose-headings:text-[#004e75]"
                      dir="rtl"
                    >
                      <MDXRenderer content={currentLesson.description} />
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 font-medium">
                      توضیحات متنی برای این جلسه ثبت نشده است.
                    </p>
                  )}

                  {courseDescription && (
                    <div className="pt-6 border-t border-slate-100 space-y-3">
                      <h4 className="text-xs font-extrabold text-slate-500">
                        معرفی و اهداف کلی دوره
                      </h4>
                      <div
                        className="text-xs text-slate-600 leading-relaxed text-right prose prose-slate max-w-none"
                        dir="rtl"
                      >
                        <MDXRenderer content={courseDescription} />
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 2: Resources & Attachments */}
              <TabsContent value="resources" className="space-y-4">
                <div className="bg-white border border-slate-100 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Download className="h-4 w-4 text-[#219ebc]" />
                    <h3 className="text-sm font-extrabold text-[#004e75]">
                      فایل‌های ضمیمه و منابع تمرینی
                    </h3>
                  </div>
                  {currentLesson?.attachmentUrl ? (
                    <div className="flex items-center justify-between p-4 sm:p-5 bg-slate-50 border border-slate-100 rounded-2xl">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-[#219ebc]/10 border border-[#219ebc]/20 text-[#219ebc] flex items-center justify-center shrink-0">
                          <Download className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs sm:text-sm font-extrabold text-[#004e75]">
                            پیوست درس {currentLesson.title}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            فایل تمرین، جزوه یا کدهای مربوط به این جلسه
                          </p>
                        </div>
                      </div>
                      <a
                        href={currentLesson.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                      >
                        <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white text-xs font-bold rounded-xl gap-2 shadow-md shadow-[#219ebc]/20">
                          <Download className="h-4 w-4" />
                          دانلود مستقیم
                        </Button>
                      </a>
                    </div>
                  ) : (
                    <div className="text-center py-10 text-slate-400 space-y-2">
                      <Download className="h-10 w-10 mx-auto text-slate-300" />
                      <p className="text-xs">
                        فایل ضمیمه‌ای برای این درس تعریف نشده است.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 3: Q&A / Comments */}
              <TabsContent value="discussion" className="space-y-6">
                <div className="bg-white border border-slate-100 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <MessageSquare className="h-4 w-4 text-[#219ebc]" />
                    <h3 className="text-sm font-extrabold text-[#004e75]">
                      پرسش و پاسخ و رفع اشکال
                    </h3>
                  </div>

                  {/* Comment Form */}
                  <form onSubmit={handleCommentSubmit} className="space-y-3">
                    <textarea
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="پرسش یا نکته آموزشی خود را درباره این جلسه بنویسید..."
                      rows={3}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 resize-none transition-all"
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={submittingComment || !newCommentText.trim()}
                        className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-5 py-2.5 gap-2 shadow-md shadow-[#219ebc]/20"
                      >
                        {submittingComment ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        ارسال پرسش
                      </Button>
                    </div>
                  </form>

                  {/* Comments List */}
                  <div className="space-y-4 pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-extrabold text-slate-500">
                      نظرات و پرسش‌های دانش آموزان
                    </h4>

                    {loadingComments ? (
                      <div className="text-center py-6 text-slate-400 text-xs">
                        در حال بارگذاری نظرات...
                      </div>
                    ) : comments.length > 0 ? (
                      <div className="space-y-3">
                        {comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 sm:p-5 space-y-2.5 text-right"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-extrabold text-[#004e75]">
                                {comment.user?.name || "دانش‌آموز"}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(comment.createdAt).toLocaleDateString(
                                  "fa-IR",
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed font-normal">
                              {comment.content}
                            </p>

                            {/* Replies */}
                            {comment.replies && comment.replies.length > 0 && (
                              <div className="mr-4 mt-3 pt-3 border-r-2 border-[#219ebc] pr-3 space-y-2">
                                {comment.replies.map((reply) => (
                                  <div key={reply.id} className="space-y-1">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="font-extrabold text-[#219ebc]">
                                        پاسخ مدرس ({reply.user?.name || "استاد"}
                                        )
                                      </span>
                                      <span className="text-[10px] text-slate-400">
                                        {new Date(
                                          reply.createdAt,
                                        ).toLocaleDateString("fa-IR")}
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-600">
                                      {reply.content}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center py-8 text-xs text-slate-400">
                        هنوز پرسشی برای این دوره ثبت نشده است. اولین نفری باشید
                        که دیدگاه خود را می‌نویسد!
                      </p>
                    )}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </main>

        {/* Desktop Sidebar Panel */}
        <aside
          className={`w-80 xl:w-96 border-r border-slate-200/80 bg-white flex-col shrink-0 transition-all duration-300 sticky top-16 h-[calc(100vh-4rem)] overflow-hidden shadow-sm ${
            sidebarOpen ? "hidden lg:flex" : "hidden"
          }`}
        >
          {/* Sidebar Top: Search & Course Overview */}
          <div className="p-4 border-b border-slate-100 space-y-3 shrink-0 bg-white/90 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-[#004e75]">
                سرفصل‌های آموزشی
              </h3>
              <span className="text-[11px] text-[#219ebc] font-black">
                {completedCount.toLocaleString("fa-IR")} از{" "}
                {totalLessonsCount.toLocaleString("fa-IR")} درس
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در سرفصل‌ها..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all"
              />
            </div>
          </div>

          {/* Chapters and Lessons Tree */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
            <Accordion
              type="multiple"
              defaultValue={defaultAccordionValue}
              className="space-y-2.5"
            >
              {filteredChapters.map((chapter) => {
                const chapterCompletedLessons = chapter.lessons.filter(
                  (l) => completedMap[l.id],
                ).length;

                return (
                  <AccordionItem
                    key={chapter.id}
                    value={chapter.id}
                    className="border border-slate-200/80 rounded-2xl bg-slate-50/50 overflow-hidden shadow-2xs"
                  >
                    <AccordionTrigger className="px-4 py-3.5 text-xs font-extrabold text-[#004e75] hover:bg-slate-100/80 hover:no-underline flex items-center justify-between transition-colors">
                      <div className="flex items-center gap-2 text-right">
                        <span>{chapter.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 font-bold ml-2 bg-slate-200/60 px-2 py-0.5 rounded-full">
                        {chapterCompletedLessons}/{chapter.lessons.length}
                      </span>
                    </AccordionTrigger>

                    <AccordionContent className="p-0 border-t border-slate-200/60 bg-white">
                      <div className="divide-y divide-slate-100">
                        {chapter.lessons.map((lesson) => {
                          const isActive = lesson.id === activeLessonId;
                          const isCompleted = completedMap[lesson.id];

                          return (
                            <button
                              key={lesson.id}
                              onClick={() => handleSelectLesson(lesson.id)}
                              className={`w-full text-right p-3.5 flex items-start gap-3 transition-colors text-xs ${
                                isActive
                                  ? "bg-[#219ebc]/10 text-[#004e75] font-black border-r-4 border-[#219ebc]"
                                  : "text-slate-600 hover:bg-slate-50 hover:text-[#004e75]"
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                {isCompleted ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                ) : isActive ? (
                                  <Play className="h-4 w-4 text-[#219ebc] fill-current" />
                                ) : (
                                  <Circle className="h-4 w-4 text-slate-300" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="leading-snug truncate">
                                  {lesson.title}
                                </p>
                                <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-medium">
                                  <span>
                                    {lesson.duration
                                      ? `${lesson.duration} دقیقه`
                                      : "ویدیو"}
                                  </span>
                                  {lesson.attachmentUrl && (
                                    <>
                                      <span>•</span>
                                      <span className="flex items-center gap-0.5 text-slate-500">
                                        <Download className="h-3 w-3" />
                                        فایل ضمیمه
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </div>
        </aside>

        {/* Mobile Drawer / Bottom Sheet */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col bg-white/98 backdrop-blur-xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-black text-[#004e75]">
                سرفصل‌های دوره
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileSidebarOpen(false)}
                className="text-slate-600 hover:text-[#004e75] rounded-xl"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="p-4 border-b border-slate-200">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در درس‌ها..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#219ebc]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {filteredChapters.map((chapter) => (
                <div
                  key={chapter.id}
                  className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-2xs"
                >
                  <div className="p-3 bg-slate-50 font-bold text-xs text-[#004e75] border-b border-slate-200">
                    {chapter.title}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {chapter.lessons.map((lesson) => {
                      const isActive = lesson.id === activeLessonId;
                      const isCompleted = completedMap[lesson.id];
                      return (
                        <button
                          key={lesson.id}
                          onClick={() => handleSelectLesson(lesson.id)}
                          className={`w-full text-right p-3.5 flex items-start gap-3 text-xs ${
                            isActive
                              ? "bg-[#219ebc]/10 text-[#004e75] font-black"
                              : "text-slate-600"
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : isActive ? (
                              <Play className="h-4 w-4 text-[#219ebc] fill-current" />
                            ) : (
                              <Circle className="h-4 w-4 text-slate-300" />
                            )}
                          </div>
                          <div className="flex-1">
                            <p>{lesson.title}</p>
                            <span className="text-[10px] text-slate-400">
                              {lesson.duration
                                ? `${lesson.duration} دقیقه`
                                : "ویدیو"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
