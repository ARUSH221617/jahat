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
import { MDXRenderer } from "@/components/mdx/MDXRenderer";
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
      className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-accent selection:text-foreground"
    >
      {/* Top Header Bar */}
      <header className="h-16 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/courses"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80 px-3.5 py-2 rounded-xl transition-all shrink-0 font-medium"
          >
            <ArrowRight className="h-4 w-4" />
            <span className="hidden sm:inline">بازگشت به پنل</span>
          </Link>

          <div className="h-5 w-[1px] bg-border hidden sm:block" />

          {/* Course selector dropdown if multiple courses */}
          {enrolledCourses.length > 1 ? (
            <select
              value={activeCourseId}
              onChange={(e) => {
                router.push(`/dashboard/learn?courseId=${e.target.value}`);
              }}
              className="bg-card text-foreground font-bold text-xs sm:text-sm rounded-xl px-3 py-2 border border-border focus:outline-none focus:ring-2 focus:ring-[#219ebc]/30 max-w-[200px] sm:max-w-xs truncate"
            >
              {enrolledCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="text-xs sm:text-sm font-extrabold text-[#004e75] truncate max-w-[220px] sm:max-w-md">
              {courseTitle}
            </h1>
          )}
        </div>

        {/* Header Right / Stats & Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Progress Indicator */}
          <div className="hidden md:flex items-center gap-3 bg-muted/60 border border-border px-3.5 py-1.5 rounded-xl">
            <div className="text-right">
              <p className="text-[10px] text-muted-foreground font-medium">پیشرفت دوره</p>
              <p className="text-xs font-extrabold text-[#219ebc]">
                {completionPercentage.toLocaleString("fa-IR")}٪
              </p>
            </div>
            <div className="w-20">
              <Progress value={completionPercentage} className="h-1.5 bg-muted" />
            </div>
          </div>

          {/* Mobile Sidebar Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="lg:hidden text-foreground hover:bg-muted rounded-xl"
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
            className="hidden lg:flex text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl"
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
          <div className="w-full bg-slate-950 relative flex items-center justify-center aspect-video max-h-[75vh]">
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
          <div className="border-b border-border bg-card p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <span>{currentChapter?.title || "سرفصل دوره"}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {currentLesson?.duration ? `${currentLesson.duration} دقیقه` : "زمان نامشخص"}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#004e75]">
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
                className="rounded-xl text-xs"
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
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20"
                      : "bg-[#219ebc] hover:bg-[#1a8da9] text-white shadow-sm"
                  }`}
                >
                  {completedMap[currentLesson.id] ? (
                    <>
                      <Check className="h-4 w-4 ml-1 text-emerald-600 dark:text-emerald-400" />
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
                className="rounded-xl text-xs"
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
              <TabsList className="bg-muted p-1 rounded-2xl">
                <TabsTrigger
                  value="overview"
                  className="rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-muted-foreground gap-1.5"
                >
                  <FileText className="h-4 w-4" />
                  توضیحات و نکات
                </TabsTrigger>
                <TabsTrigger
                  value="resources"
                  className="rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-muted-foreground gap-1.5"
                >
                  <Download className="h-4 w-4" />
                  فایل‌ها و پیوست‌ها
                </TabsTrigger>
                <TabsTrigger
                  value="discussion"
                  className="rounded-xl text-xs font-bold data-[state=active]:bg-[#219ebc] data-[state=active]:text-white text-muted-foreground gap-1.5"
                >
                  <MessageSquare className="h-4 w-4" />
                  پرسش و پاسخ ({comments.length.toLocaleString("fa-IR")})
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Overview & Notes */}
              <TabsContent value="overview" className="space-y-4">
                <div className="bg-card border border-border rounded-3xl p-6 space-y-4 shadow-sm text-right" dir="rtl">
                  <h3 className="text-sm font-bold text-[#004e75]">
                    درباره این درس
                  </h3>
                  {currentLesson?.description ? (
                    <div className="text-sm text-foreground/90 leading-relaxed font-medium text-right prose prose-slate dark:prose-invert max-w-none" dir="rtl">
                      <MDXRenderer content={currentLesson.description} />
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground font-medium">
                      توضیحات متنی برای این جلسه ثبت نشده است.
                    </p>
                  )}

                  {courseDescription && (
                    <div className="pt-4 border-t border-border">
                      <h4 className="text-xs font-bold text-muted-foreground mb-2">
                        معرفی کلی دوره
                      </h4>
                      <div className="text-xs text-muted-foreground leading-relaxed text-right prose prose-slate dark:prose-invert max-w-none" dir="rtl">
                        <MDXRenderer content={courseDescription} />
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 2: Resources & Attachments */}
              <TabsContent value="resources" className="space-y-4">
                <div className="bg-card border border-border rounded-3xl p-6 space-y-4 shadow-sm">
                  <h3 className="text-sm font-bold text-[#004e75]">
                    فایل‌های ضمیمه و کدهای پروژه
                  </h3>
                  {currentLesson?.attachmentUrl ? (
                    <div className="flex items-center justify-between p-4 bg-muted/50 border border-border rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#219ebc]/10 text-[#219ebc] flex items-center justify-center">
                          <Download className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground">
                            پیوست درس {currentLesson.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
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
                        <Button className="bg-[#219ebc] hover:bg-[#1a8da9] text-white text-xs font-bold rounded-xl gap-2 shadow-sm">
                          <Download className="h-4 w-4" />
                          دانلود فایل
                        </Button>
                      </a>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground space-y-2">
                      <Download className="h-10 w-10 mx-auto text-muted-foreground/40" />
                      <p className="text-xs">
                        فایل ضمیمه‌ای برای این درس تعریف نشده است.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 3: Q&A / Comments */}
              <TabsContent value="discussion" className="space-y-6">
                <div className="bg-card border border-border rounded-3xl p-6 space-y-6 shadow-sm">
                  <h3 className="text-sm font-bold text-[#004e75]">
                    ارسال پرسش یا دیدگاه
                  </h3>

                  {/* Comment Form */}
                  <form onSubmit={handleCommentSubmit} className="space-y-3">
                    <textarea
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="پرسش یا نظر خود را درباره این مبحث بنویسید..."
                      rows={3}
                      className="w-full bg-muted/40 border border-border rounded-2xl p-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#219ebc]/30 resize-none"
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={submittingComment || !newCommentText.trim()}
                        className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-5 py-2.5 gap-2 shadow-sm"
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
                  <div className="space-y-4 pt-4 border-t border-border">
                    <h4 className="text-xs font-bold text-muted-foreground">
                      نظرات و پرسش‌های دانش آموزان
                    </h4>

                    {loadingComments ? (
                      <div className="text-center py-6 text-muted-foreground text-xs">
                        در حال بارگذاری نظرات...
                      </div>
                    ) : comments.length > 0 ? (
                      <div className="space-y-3">
                        {comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="bg-muted/30 border border-border rounded-2xl p-4 space-y-2 text-right"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-foreground">
                                {comment.user?.name || "دانش‌آموز"}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {new Date(comment.createdAt).toLocaleDateString(
                                  "fa-IR"
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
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
                                      <span className="text-[10px] text-muted-foreground">
                                        {new Date(
                                          reply.createdAt
                                        ).toLocaleDateString("fa-IR")}
                                      </span>
                                    </div>
                                    <p className="text-xs text-foreground/90">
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
                      <p className="text-center py-6 text-xs text-muted-foreground">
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
          className={`w-80 xl:w-96 border-r border-border bg-card flex-col shrink-0 transition-all duration-300 sticky top-16 h-[calc(100vh-4rem)] overflow-hidden ${
            sidebarOpen ? "hidden lg:flex" : "hidden"
          }`}
        >
          {/* Sidebar Top: Search & Course Overview */}
          <div className="p-4 border-b border-border space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#004e75]">
                سرفصل‌های آموزشی
              </h3>
              <span className="text-[11px] text-[#219ebc] font-bold">
                {completedCount.toLocaleString("fa-IR")} از{" "}
                {totalLessonsCount.toLocaleString("fa-IR")} درس
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در درس‌ها..."
                className="w-full bg-muted/40 border border-border rounded-xl pr-9 pl-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#219ebc]/30"
              />
            </div>
          </div>

          {/* Chapters and Lessons Tree */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-muted">
            <Accordion
              type="multiple"
              defaultValue={defaultAccordionValue}
              className="space-y-2"
            >
              {filteredChapters.map((chapter) => {
                const chapterCompletedLessons = chapter.lessons.filter(
                  (l) => completedMap[l.id]
                ).length;

                return (
                  <AccordionItem
                    key={chapter.id}
                    value={chapter.id}
                    className="border border-border rounded-2xl bg-card overflow-hidden shadow-xs"
                  >
                    <AccordionTrigger className="px-4 py-3 text-xs font-bold text-foreground hover:bg-muted/50 hover:no-underline flex items-center justify-between">
                      <div className="flex items-center gap-2 text-right">
                        <span>{chapter.title}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-normal ml-2">
                        {chapterCompletedLessons}/{chapter.lessons.length}
                      </span>
                    </AccordionTrigger>

                    <AccordionContent className="p-0 border-t border-border bg-muted/20">
                      <div className="divide-y divide-border">
                        {chapter.lessons.map((lesson) => {
                          const isActive = lesson.id === activeLessonId;
                          const isCompleted = completedMap[lesson.id];

                          return (
                            <button
                              key={lesson.id}
                              onClick={() => handleSelectLesson(lesson.id)}
                              className={`w-full text-right p-3.5 flex items-start gap-3 transition-colors text-xs ${
                                isActive
                                  ? "bg-[#219ebc]/10 text-[#004e75] font-bold border-r-4 border-[#219ebc]"
                                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                {isCompleted ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                ) : isActive ? (
                                  <Play className="h-4 w-4 text-[#219ebc] fill-current" />
                                ) : (
                                  <Circle className="h-4 w-4 text-muted-foreground/40" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="leading-snug truncate">
                                  {lesson.title}
                                </p>
                                <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground font-medium">
                                  <span>
                                    {lesson.duration
                                      ? `${lesson.duration} دقیقه`
                                      : "ویدیو"}
                                  </span>
                                  {lesson.attachmentUrl && (
                                    <>
                                      <span>•</span>
                                      <span className="flex items-center gap-0.5 text-foreground/70">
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
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col bg-background/95 backdrop-blur-md">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#004e75]">
                سرفصل‌های دوره
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileSidebarOpen(false)}
                className="text-muted-foreground hover:text-foreground rounded-xl"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="p-4 border-b border-border">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در درس‌ها..."
                  className="w-full bg-muted/40 border border-border rounded-xl pr-9 pl-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#219ebc]/30"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filteredChapters.map((chapter) => (
                <div
                  key={chapter.id}
                  className="border border-border rounded-2xl bg-card overflow-hidden"
                >
                  <div className="p-3 bg-muted/60 font-bold text-xs text-[#004e75] border-b border-border">
                    {chapter.title}
                  </div>
                  <div className="divide-y divide-border">
                    {chapter.lessons.map((lesson) => {
                      const isActive = lesson.id === activeLessonId;
                      const isCompleted = completedMap[lesson.id];
                      return (
                        <button
                          key={lesson.id}
                          onClick={() => handleSelectLesson(lesson.id)}
                          className={`w-full text-right p-3.5 flex items-start gap-3 text-xs ${
                            isActive
                              ? "bg-[#219ebc]/10 text-[#004e75] font-bold"
                              : "text-muted-foreground"
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : isActive ? (
                              <Play className="h-4 w-4 text-[#219ebc] fill-current" />
                            ) : (
                              <Circle className="h-4 w-4 text-muted-foreground/40" />
                            )}
                          </div>
                          <div className="flex-1">
                            <p>{lesson.title}</p>
                            <span className="text-[10px] text-muted-foreground">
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
