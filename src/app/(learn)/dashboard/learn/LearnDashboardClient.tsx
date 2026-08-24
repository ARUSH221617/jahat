"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import type {
  EnrolledCourseItem,
  SerializedChapter,
  SerializedLesson,
} from "./page";

interface LearnDashboardClientProps {
  enrolledCourses: EnrolledCourseItem[];
  activeCourseId: string;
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
  enrolledCourses,
  activeCourseId,
  courseTitle,
  courseDescription,
  chapters,
  initialLessonId,
  userMobile,
  userName,
  userId,
}: LearnDashboardClientProps) {
  const router = useRouter();

  // State
  const [activeLessonId, setActiveLessonId] = useState<string>(initialLessonId);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("overview");

  // Progress state mapping: lessonId -> boolean
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(() => {
    const initialMap: Record<string, boolean> = {};
    for (const chap of chapters) {
      for (const les of chap.lessons) {
        if (les.completed) {
          initialMap[les.id] = true;
        }
      }
    }
    return initialMap;
  });

  const [savingProgress, setSavingProgress] = useState(false);

  // Flattened lessons list
  const allLessons = useMemo(() => {
    return chapters.flatMap((c) => c.lessons);
  }, [chapters]);

  // Active Lesson
  const currentLesson = useMemo(() => {
    return (
      allLessons.find((l) => l.id === activeLessonId) ||
      allLessons[0] ||
      null
    );
  }, [allLessons, activeLessonId]);

  // Current Chapter
  const currentChapter = useMemo(() => {
    if (!currentLesson) return null;
    return chapters.find((c) =>
      c.lessons.some((l) => l.id === currentLesson.id)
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
          `/api/comments?type=course&connectId=${activeCourseId}`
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
      console.error("Failed to update progress, reverting optimistic update:", err);
      setCompletedMap((prev) => ({ ...prev, [lessonId]: prevState }));
      return false;
    } finally {
      setSavingProgress(false);
    }
  };

  // Video ended callback: mark completed and auto-advance
  const handleVideoEnded = async () => {
    if (currentLesson && !completedMap[currentLesson.id]) {
      await handleToggleCompleted(currentLesson.id);
    }
    if (nextLesson) {
      setActiveLessonId(nextLesson.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Switch active lesson
  const handleSelectLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Filter lessons in sidebar
  const filteredChapters = useMemo(() => {
    if (!searchQuery.trim()) return chapters;
    const query = searchQuery.toLowerCase().trim();
    return chapters
      .map((chap) => {
        const matchingLessons = chap.lessons.filter((l) =>
          l.title.toLowerCase().includes(query)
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
      className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans selection:bg-[#219ebc] selection:text-white"
    >
      {/* Top Header Bar */}
      <header className="h-16 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/courses"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 px-3 py-2 rounded-xl transition-all shrink-0"
          >
            <ArrowRight className="h-4 w-4" />
            <span className="hidden sm:inline">بازگشت به پنل</span>
          </Link>

          <div className="h-5 w-[1px] bg-slate-800 hidden sm:block" />

          {/* Course selector dropdown if multiple courses */}
          {enrolledCourses.length > 1 ? (
            <select
              value={activeCourseId}
              onChange={(e) => {
                router.push(`/dashboard/learn?courseId=${e.target.value}`);
              }}
              className="bg-slate-900 text-white font-bold text-xs sm:text-sm rounded-xl px-3 py-2 border border-slate-800 focus:outline-none focus:border-[#219ebc] max-w-[200px] sm:max-w-xs truncate"
            >
              {enrolledCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="text-xs sm:text-sm font-extrabold text-white truncate max-w-[220px] sm:max-w-md">
              {courseTitle}
            </h1>
          )}
        </div>

        {/* Header Right / Stats & Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Progress Indicator */}
          <div className="hidden md:flex items-center gap-3 bg-slate-900/90 border border-slate-800 px-3.5 py-1.5 rounded-xl">
            <div className="text-right">
              <p className="text-[10px] text-slate-400 font-medium">پیشرفت دوره</p>
              <p className="text-xs font-extrabold text-[#219ebc]">
                {completionPercentage.toLocaleString("fa-IR")}٪
              </p>
            </div>
            <div className="w-20">
              <Progress value={completionPercentage} className="h-1.5 bg-slate-800" />
            </div>
          </div>

          {/* Mobile Sidebar Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="lg:hidden text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl"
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
            className="hidden lg:flex text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl"
            title={sidebarOpen ? "بستن سرفصل‌ها" : "باز کردن سرفصل‌ها"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-5 w-5" />
            ) : (
              <PanelLeft className="h-5 w-5" />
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
          {/* Video Player Container */}
          <div className="w-full bg-black relative flex items-center justify-center aspect-video max-h-[75vh]">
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
                <div className="w-16 h-16 rounded-full bg-slate-800/80 flex items-center justify-center">
                  <Play className="h-8 w-8 text-slate-500" />
                </div>
                <p className="font-bold text-sm text-slate-300">
                  ویدیویی برای این درس بارگذاری نشده است.
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  می‌توانید از بخش توضیحات و منابع آموزشی این درس استفاده کنید.
                </p>
              </div>
            )}
          </div>

          {/* Lesson Action Bar & Navigation */}
          <div className="border-b border-slate-800 bg-slate-950/60 p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <span>{currentChapter?.title || "سرفصل دوره"}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {currentLesson?.duration ? `${currentLesson.duration} دقیقه` : "زمان نامشخص"}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                {currentLesson?.title || "درسی انتخاب نشده است"}
              </h2>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              {/* Prev Lesson */}
              <Button
                variant="outline"
                size="sm"
                disabled={!prevLesson}
                onClick={() => prevLesson && handleSelectLesson(prevLesson.id)}
                className="border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl text-xs"
              >
                <ChevronRight className="h-4 w-4 ml-1" />
                درس قبلی
              </Button>

              {/* Toggle Completed Button */}
              {currentLesson && (
                <Button
                  size="sm"
                  onClick={() => handleToggleCompleted(currentLesson.id)}
                  className={`rounded-xl text-xs font-bold transition-all ${
                    completedMap[currentLesson.id]
                      ? "bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-600/30"
                      : "bg-[#219ebc] hover:bg-[#1a8da9] text-white"
                  }`}
                >
                  {completedMap[currentLesson.id] ? (
                    <>
                      <Check className="h-4 w-4 ml-1 text-emerald-400" />
                      تکمیل شده
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 ml-1" />
                      علامت به عنوان تکمیل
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
                className="border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl text-xs"
              >
                درس بعدی
                <ChevronLeft className="h-4 w-4 mr-1" />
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
              <TabsList className="bg-slate-950 border border-slate-800 p-1 rounded-2xl">
                <TabsTrigger
                  value="overview"
                  className="rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-slate-400 gap-1.5"
                >
                  <FileText className="h-4 w-4" />
                  توضیحات و نکات
                </TabsTrigger>
                <TabsTrigger
                  value="resources"
                  className="rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-slate-400 gap-1.5"
                >
                  <Download className="h-4 w-4" />
                  فایل‌ها و پیوست‌ها
                </TabsTrigger>
                <TabsTrigger
                  value="discussion"
                  className="rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-slate-400 gap-1.5"
                >
                  <MessageSquare className="h-4 w-4" />
                  پرسش و پاسخ ({comments.length.toLocaleString("fa-IR")})
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Overview & Notes */}
              <TabsContent value="overview" className="space-y-4">
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-3xl p-6 space-y-4">
                  <h3 className="text-sm font-bold text-[#219ebc]">
                    درباره این درس
                  </h3>
                  {currentLesson?.description ? (
                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line font-medium">
                      {currentLesson.description}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 font-medium">
                      توضیحات متنی برای این جلسه ثبت نشده است.
                    </p>
                  )}

                  {courseDescription && (
                    <div className="pt-4 border-t border-slate-800/60">
                      <h4 className="text-xs font-bold text-slate-400 mb-2">
                        معرفی کلی دوره
                      </h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {courseDescription}
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 2: Resources & Attachments */}
              <TabsContent value="resources" className="space-y-4">
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-3xl p-6 space-y-4">
                  <h3 className="text-sm font-bold text-[#219ebc]">
                    فایل‌های ضمیمه و کدهای پروژه
                  </h3>
                  {currentLesson?.attachmentUrl ? (
                    <div className="flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#219ebc]/10 text-[#219ebc] flex items-center justify-center">
                          <Download className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">
                            پیوست درس {currentLesson.title}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            فایل تمرین یا جزوه مربوط به این جلسه
                          </p>
                        </div>
                      </div>
                      <a
                        href={currentLesson.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                      >
                        <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white text-xs font-bold rounded-xl gap-2">
                          <Download className="h-4 w-4" />
                          دانلود فایل
                        </Button>
                      </a>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-slate-500 space-y-2">
                      <Download className="h-10 w-10 mx-auto text-slate-600" />
                      <p className="text-xs">
                        فایل ضمیمه‌ای برای این درس تعریف نشده است.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 3: Q&A / Comments */}
              <TabsContent value="discussion" className="space-y-6">
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-3xl p-6 space-y-6">
                  <h3 className="text-sm font-bold text-[#219ebc]">
                    ارسال پرسش یا دیدگاه
                  </h3>

                  {/* Comment Form */}
                  <form onSubmit={handleCommentSubmit} className="space-y-3">
                    <textarea
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="پرسش یا نظر خود را درباره این مبحث بنویسید..."
                      rows={3}
                      className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#219ebc] resize-none"
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={submittingComment || !newCommentText.trim()}
                        className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-5 py-2.5 gap-2"
                      >
                        {submittingComment ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        ارسال نظر
                      </Button>
                    </div>
                  </form>

                  {/* Comments List */}
                  <div className="space-y-4 pt-4 border-t border-slate-800/80">
                    <h4 className="text-xs font-bold text-slate-400">
                      نظرات و پرسش‌های دانشجویان
                    </h4>

                    {loadingComments ? (
                      <div className="text-center py-6 text-slate-500 text-xs">
                        در حال بارگذاری نظرات...
                      </div>
                    ) : comments.length > 0 ? (
                      <div className="space-y-3">
                        {comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="bg-slate-900 border border-slate-800/90 rounded-2xl p-4 space-y-2 text-right"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-200">
                                {comment.user?.name || "دانشجو"}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {new Date(comment.createdAt).toLocaleDateString(
                                  "fa-IR"
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed font-medium">
                              {comment.content}
                            </p>

                            {/* Replies */}
                            {comment.replies && comment.replies.length > 0 && (
                              <div className="mr-4 mt-3 pt-3 border-r-2 border-[#219ebc]/40 pr-3 space-y-2">
                                {comment.replies.map((reply) => (
                                  <div key={reply.id} className="space-y-1">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="font-bold text-[#219ebc]">
                                        پاسخ مدرس (
                                        {reply.user?.name || "استاد"})
                                      </span>
                                      <span className="text-[10px] text-slate-500">
                                        {new Date(
                                          reply.createdAt
                                        ).toLocaleDateString("fa-IR")}
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-300">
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
                      <p className="text-center py-6 text-xs text-slate-500">
                        هنوز پرسشی برای این دوره ثبت نشده است. اولین نفری باشید که
                        دیدگاه خود را می‌نویسد!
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
          className={`w-80 xl:w-96 border-r border-slate-800 bg-slate-950 flex-col shrink-0 transition-all duration-300 sticky top-16 h-[calc(100vh-4rem)] overflow-hidden ${
            sidebarOpen ? "hidden lg:flex" : "hidden"
          }`}
        >
          {/* Sidebar Top: Search & Course Overview */}
          <div className="p-4 border-b border-slate-800 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-white">
                سرفصل‌های آموزشی
              </h3>
              <span className="text-[11px] text-[#219ebc] font-bold">
                {completedCount.toLocaleString("fa-IR")} از{" "}
                {totalLessonsCount.toLocaleString("fa-IR")} درس
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در درس‌ها..."
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#219ebc]"
              />
            </div>
          </div>

          {/* Chapters and Lessons Tree */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-slate-800">
            <Accordion
              type="multiple"
              defaultValue={defaultAccordionValue}
              className="space-y-2"
            >
              {filteredChapters.map((chapter) => {
                const chapterCompletedLessons = chapter.lessons.filter(
                  (l) => completedMap[l.id]
                ).length;
                const isChapterFullyCompleted =
                  chapter.lessons.length > 0 &&
                  chapterCompletedLessons === chapter.lessons.length;

                return (
                  <AccordionItem
                    key={chapter.id}
                    value={chapter.id}
                    className="border border-slate-800/80 rounded-2xl bg-slate-900/60 overflow-hidden"
                  >
                    <AccordionTrigger className="px-4 py-3 text-xs font-bold text-slate-200 hover:text-white hover:no-underline flex items-center justify-between">
                      <div className="flex items-center gap-2 text-right">
                        <span>{chapter.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 font-normal ml-2">
                        {chapterCompletedLessons}/{chapter.lessons.length}
                      </span>
                    </AccordionTrigger>

                    <AccordionContent className="p-0 border-t border-slate-800/60 bg-slate-950/40">
                      <div className="divide-y divide-slate-800/40">
                        {chapter.lessons.map((lesson) => {
                          const isActive = lesson.id === activeLessonId;
                          const isCompleted = completedMap[lesson.id];

                          return (
                            <button
                              key={lesson.id}
                              onClick={() => handleSelectLesson(lesson.id)}
                              className={`w-full text-right p-3.5 flex items-start gap-3 transition-colors text-xs ${
                                isActive
                                  ? "bg-[#219ebc]/15 text-white font-bold border-r-4 border-[#219ebc]"
                                  : "text-slate-400 hover:bg-slate-900/80 hover:text-slate-200"
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                {isCompleted ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                ) : isActive ? (
                                  <Play className="h-4 w-4 text-[#219ebc] fill-current" />
                                ) : (
                                  <Circle className="h-4 w-4 text-slate-600" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="leading-snug truncate">
                                  {lesson.title}
                                </p>
                                <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500 font-medium">
                                  <span>
                                    {lesson.duration
                                      ? `${lesson.duration} دقیقه`
                                      : "ویدیو"}
                                  </span>
                                  {lesson.attachmentUrl && (
                                    <>
                                      <span>•</span>
                                      <span className="flex items-center gap-0.5 text-slate-400">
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
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col bg-slate-950/95 backdrop-blur-md">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                سرفصل‌های دوره
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileSidebarOpen(false)}
                className="text-slate-400 hover:text-white rounded-xl"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="p-4 border-b border-slate-800">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در درس‌ها..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#219ebc]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filteredChapters.map((chapter) => (
                <div
                  key={chapter.id}
                  className="border border-slate-800 rounded-2xl bg-slate-900/60 overflow-hidden"
                >
                  <div className="p-3 bg-slate-900 font-bold text-xs text-white border-b border-slate-800">
                    {chapter.title}
                  </div>
                  <div className="divide-y divide-slate-800/50">
                    {chapter.lessons.map((lesson) => {
                      const isActive = lesson.id === activeLessonId;
                      const isCompleted = completedMap[lesson.id];
                      return (
                        <button
                          key={lesson.id}
                          onClick={() => handleSelectLesson(lesson.id)}
                          className={`w-full text-right p-3.5 flex items-start gap-3 text-xs ${
                            isActive
                              ? "bg-[#219ebc]/15 text-white font-bold"
                              : "text-slate-400"
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            ) : isActive ? (
                              <Play className="h-4 w-4 text-[#219ebc] fill-current" />
                            ) : (
                              <Circle className="h-4 w-4 text-slate-600" />
                            )}
                          </div>
                          <div className="flex-1">
                            <p>{lesson.title}</p>
                            <span className="text-[10px] text-slate-500">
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
