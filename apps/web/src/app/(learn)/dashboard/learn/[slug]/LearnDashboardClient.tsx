"use client";

import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Menu } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { VideoStage } from "@/components/learn/VideoStage";
import { LessonActionBar } from "@/components/learn/LessonActionBar";
import { WorkstationTabs } from "@/components/learn/WorkstationTabs";
import { CurriculumSidebar } from "@/components/learn/CurriculumSidebar";
import { CurriculumBottomSheet } from "@/components/learn/CurriculumBottomSheet";
import { MobileStickyThumbBar } from "@/components/learn/MobileStickyThumbBar";
import { useToast } from "@/hooks/use-toast";
import { useTrackView } from "@/hooks/use-track-view";
import type {
  EnrolledCourseItem,
  SerializedChapter,
  SerializedLesson,
  CommentItem,
  CourseTagItem,
} from "@/components/learn/types";

interface LearnDashboardClientProps {
  enrolledCourses?: EnrolledCourseItem[];
  activeCourseId: string;
  activeCourseSlug: string;
  courseTitle: string;
  courseDescription: string | null;
  courseTags?: CourseTagItem[];
  instructorName?: string;
  chapters: SerializedChapter[];
  initialLessonId: string;
  initialTab?: string;
  userMobile: string;
  userName: string;
  userAvatar?: string;
  userId: string;
}

export function LearnDashboardClient({
  activeCourseId,
  activeCourseSlug,
  courseTitle,
  courseDescription,
  courseTags = [],
  instructorName = "موسسه آموزشی جهت",
  chapters,
  initialLessonId,
  initialTab = "overview",
  userMobile,
  userName = "کاربر جهت",
  userAvatar = "",
  userId,
}: LearnDashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  // User state with live session fallback
  const [currentUser, setCurrentUser] = useState<{
    name: string;
    avatar: string;
  }>({
    name: userName,
    avatar: userAvatar,
  });

  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) {
          setCurrentUser({
            name: data.user.name || userName,
            avatar: data.user.avatar || data.user.image || userAvatar,
          });
        }
      })
      .catch(() => {});
  }, [userName, userAvatar]);

  // Active lesson state
  const [activeLessonId, setActiveLessonId] = useState<string>(() => {
    const urlLesson =
      searchParams.get("lesson") || searchParams.get("lessonId");
    return urlLesson || initialLessonId;
  });

  // Active tab state
  const [activeTab, setActiveTab] = useState<string>(() => {
    const urlTab = searchParams.get("tab");
    return urlTab || initialTab || "overview";
  });

  // Layout states
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileBottomSheetOpen, setMobileBottomSheetOpen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Playback tracking
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState<number>(0);

  // Sync state with URL search params changes
  const prevLessonParamRef = useRef<string | null>(
    searchParams.get("lesson") || searchParams.get("lessonId"),
  );
  const prevTabParamRef = useRef<string | null>(searchParams.get("tab"));

  useEffect(() => {
    const currentLessonParam =
      searchParams.get("lesson") || searchParams.get("lessonId");
    if (
      currentLessonParam &&
      currentLessonParam !== prevLessonParamRef.current
    ) {
      prevLessonParamRef.current = currentLessonParam;
      setActiveLessonId(currentLessonParam);
    }
    const currentTabParam = searchParams.get("tab");
    if (currentTabParam && currentTabParam !== prevTabParamRef.current) {
      prevTabParamRef.current = currentTabParam;
      setActiveTab(currentTabParam);
    }
  }, [searchParams]);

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

  // Global View Counter tracking (live counts synced from /api/views)
  const [liveViewsMap, setLiveViewsMap] = useState<Record<string, number>>({});

  useTrackView({
    entityType: "COURSE",
    entityId: activeCourseId,
    source: "web-learn-player",
    metadata: { slug: activeCourseSlug },
  });

  useTrackView({
    entityType: "LESSON",
    entityId: currentLesson?.id,
    source: "web-learn-player",
    metadata: { courseId: activeCourseId, slug: activeCourseSlug },
    onTracked: ({ totalViews }) => {
      if (currentLesson?.id) {
        setLiveViewsMap((prev) => ({ ...prev, [currentLesson.id]: totalViews }));
      }
    },
  });

  const currentLessonWithViews = useMemo(() => {
    if (!currentLesson) return null;
    const liveCount = liveViewsMap[currentLesson.id];
    if (typeof liveCount === "number") {
      return { ...currentLesson, viewsCount: liveCount };
    }
    return currentLesson;
  }, [currentLesson, liveViewsMap]);

  // Parse initial seek time from URL query (?t=seconds) if present
  const queryTimeParam = searchParams.get("t") || searchParams.get("time");
  const querySeekTime = queryTimeParam ? parseInt(queryTimeParam, 10) : 0;
  const initialLessonSeekTime =
    Number.isFinite(querySeekTime) && querySeekTime > 0
      ? querySeekTime
      : currentLesson?.currentTime || 0;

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

  // Completion state map
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(
    () => {
      const map: Record<string, boolean> = {};
      for (const chap of chapters) {
        for (const les of chap.lessons) {
          if (les.completed) {
            map[les.id] = true;
          }
        }
      }
      return map;
    },
  );

  const totalLessonsCount = allLessons.length;
  const completedCount = useMemo(() => {
    return Object.values(completedMap).filter(Boolean).length;
  }, [completedMap]);

  const completionPercentage =
    totalLessonsCount > 0
      ? Math.round((completedCount / totalLessonsCount) * 100)
      : 0;

  // Debounced progress saving beacon
  const progressBeaconTimeout = useRef<NodeJS.Timeout | null>(null);

  const saveProgressBeacon = useCallback(
    (lessonId: string, completed: boolean, currentTimeSec: number) => {
      if (progressBeaconTimeout.current) {
        clearTimeout(progressBeaconTimeout.current);
      }
      progressBeaconTimeout.current = setTimeout(async () => {
        try {
          await fetch("/api/user/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lessonId,
              completed,
              currentTime: Math.round(currentTimeSec),
            }),
          });
        } catch (err) {
          console.error("Failed to beacon lesson progress:", err);
        }
      }, 500);
    },
    [],
  );

  // Toggle lesson completed
  const handleToggleCompleted = async () => {
    if (!currentLesson) return;
    const lessonId = currentLesson.id;
    const prevState = !!completedMap[lessonId];
    const nextState = !prevState;

    // Optimistic update
    setCompletedMap((prev) => ({ ...prev, [lessonId]: nextState }));

    try {
      const res = await fetch("/api/user/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          completed: nextState,
          currentTime: Math.round(currentPlaybackTime),
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed with status ${res.status}`);
      }
    } catch (err) {
      console.error(
        "Failed to update progress, reverting optimistic update:",
        err,
      );
      setCompletedMap((prev) => ({ ...prev, [lessonId]: prevState }));
    }
  };

  // Switch active lesson and update URL
  const handleSelectLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setMobileBottomSheetOpen(false);

    const currentBase = `/dashboard/learn/${encodeURIComponent(activeCourseSlug)}`;
    router.replace(
      `${currentBase}?lesson=${encodeURIComponent(lessonId)}${activeTab !== "overview" ? `&tab=${encodeURIComponent(activeTab)}` : ""}`,
      { scroll: false },
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Switch active tab and update URL
  const handleTabChange = (newTab: string) => {
    setActiveTab(newTab);
    const currentBase = `/dashboard/learn/${encodeURIComponent(activeCourseSlug)}`;
    router.replace(
      `${currentBase}?lesson=${encodeURIComponent(activeLessonId)}&tab=${encodeURIComponent(newTab)}`,
      { scroll: false },
    );
  };

  // Open comments tab and scroll smoothly to comment section
  const handleOpenComments = () => {
    if (activeTab !== "discussion") {
      handleTabChange("discussion");
    }
    const scrollToComments = () => {
      const el =
        document.getElementById("comments-section") ||
        document.getElementById("workstation-tabs");
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };

    // Immediate attempt if element is already mounted
    scrollToComments();
    // Delayed attempt after React renders the tab
    requestAnimationFrame(() => {
      setTimeout(scrollToComments, 60);
    });
  };

  // Video finished callback
  const handleLessonEnded = async () => {
    if (currentLesson && !completedMap[currentLesson.id]) {
      setCompletedMap((prev) => ({ ...prev, [currentLesson.id]: true }));
      try {
        await fetch("/api/user/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lessonId: currentLesson.id,
            completed: true,
            currentTime: currentLesson.duration * 60,
          }),
        });
      } catch (e) {
        console.error("Failed to mark ended lesson completed:", e);
      }
    }
  };

  // Periodic time update from player
  const handleTimeUpdate = (seconds: number) => {
    setCurrentPlaybackTime(seconds);
    if (currentLesson && Math.floor(seconds) % 15 === 0) {
      saveProgressBeacon(
        currentLesson.id,
        !!completedMap[currentLesson.id],
        seconds,
      );
    }
  };

  // Comments state (connected to learning system comments)
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchComments() {
      const targetId = currentLesson?.id || activeCourseId;
      if (!targetId) return;
      setLoadingComments(true);
      try {
        const commentType = currentLesson?.id ? "lesson" : "learning";
        const res = await fetch(
          `/api/comments?type=${commentType}&connectId=${encodeURIComponent(targetId)}`,
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setComments(data);
          } else if (data && Array.isArray(data.comments)) {
            setComments(data.comments);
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
  }, [activeCourseId, currentLesson?.id]);

  const handlePostComment = async (
    content: string,
    parentId?: string,
  ): Promise<boolean> => {
    try {
      const targetId = currentLesson?.id || activeCourseId;
      const commentType = currentLesson?.id ? "lesson" : "learning";

      // If student is watching video, automatically prefix with timestamp for interactive synchronization
      let finalContent = content.trim();
      const playheadSec = Math.floor(currentPlaybackTime);
      if (currentLesson?.id && playheadSec > 0 && !parentId && !finalContent.startsWith("زمان [")) {
        const m = Math.floor(playheadSec / 60).toString().padStart(2, "0");
        const s = Math.floor(playheadSec % 60).toString().padStart(2, "0");
        finalContent = `زمان [${m}:${s}]: ${finalContent}`;
      }

      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: finalContent,
          type: commentType,
          connectId: targetId,
          timestampSec: playheadSec,
          ...(parentId ? { parentId } : {}),
        }),
      });
      if (res.ok) {
        const created = await res.json();
        if (parentId) {
          setComments((prev) =>
            prev.map((c) => {
              if (c.id === parentId) {
                return {
                  ...c,
                  replies: [...(c.replies || []), created],
                };
              }
              return c;
            }),
          );
        } else {
          setComments((prev) => [created, ...prev]);
        }
        return true;
      } else {
        const errData = await res.json().catch(() => ({}));
        toast({
          title: "خطا در ثبت دیدگاه",
          description:
            errData?.error || "ارسال دیدگاه با مشکل مواجه شد. لطفاً مجدداً تلاش کنید.",
          variant: "destructive",
        });
        return false;
      }
    } catch (err) {
      console.error("Failed to post comment:", err);
      toast({
        title: "خطا",
        description: "خطای ارتباط با سرور در ارسال دیدگاه.",
        variant: "destructive",
      });
      return false;
    }
  };

  const handleVoteComment = async (
    commentId: string,
    type: "LIKE" | "DISLIKE",
  ) => {
    // Helper to find a comment or reply in tree
    const findComment = (
      items: CommentItem[],
      id: string,
    ): CommentItem | null => {
      for (const item of items) {
        if (item.id === id) return item;
        if (item.replies) {
          const found = findComment(item.replies, id);
          if (found) return found;
        }
      }
      return null;
    };

    const target = findComment(comments, commentId);
    if (!target) return;

    const prevLikes = target.likes ?? 0;
    const prevDislikes = target.dislikes ?? 0;
    const prevVote = target.userVote ?? null;

    let nextLikes = prevLikes;
    let nextDislikes = prevDislikes;
    let nextVote: "LIKE" | "DISLIKE" | null = null;

    if (prevVote === type) {
      // Toggle off
      if (type === "LIKE") nextLikes = Math.max(0, prevLikes - 1);
      if (type === "DISLIKE") nextDislikes = Math.max(0, prevDislikes - 1);
      nextVote = null;
    } else {
      // Switch or new vote
      if (prevVote === "LIKE") nextLikes = Math.max(0, prevLikes - 1);
      if (prevVote === "DISLIKE") nextDislikes = Math.max(0, prevDislikes - 1);

      if (type === "LIKE") nextLikes += 1;
      if (type === "DISLIKE") nextDislikes += 1;
      nextVote = type;
    }

    const updateTree = (
      items: CommentItem[],
      id: string,
      updates: Partial<CommentItem>,
    ): CommentItem[] => {
      return items.map((c) => {
        if (c.id === id) {
          return { ...c, ...updates };
        }
        if (c.replies) {
          return { ...c, replies: updateTree(c.replies, id, updates) };
        }
        return c;
      });
    };

    // Optimistic update
    setComments((prev) =>
      updateTree(prev, commentId, {
        likes: nextLikes,
        dislikes: nextDislikes,
        userVote: nextVote,
      }),
    );

    try {
      const res = await fetch(`/api/comments/${commentId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: nextVote ? type : "UNLIKE" }),
      });

      if (res.status === 401) {
        setComments((prev) =>
          updateTree(prev, commentId, {
            likes: prevLikes,
            dislikes: prevDislikes,
            userVote: prevVote,
          }),
        );
        toast({
          title: "ورود به حساب کاربری",
          description: "برای ثبت نظر ابتدا وارد حساب کاربری خود شوید.",
          variant: "destructive",
        });
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setComments((prev) =>
          updateTree(prev, commentId, {
            likes: typeof data.likes === "number" ? data.likes : nextLikes,
            dislikes:
              typeof data.dislikes === "number" ? data.dislikes : nextDislikes,
            userVote: data.userVote ?? nextVote,
          }),
        );
      } else {
        // Rollback
        setComments((prev) =>
          updateTree(prev, commentId, {
            likes: prevLikes,
            dislikes: prevDislikes,
            userVote: prevVote,
          }),
        );
      }
    } catch (err) {
      console.error("Failed to vote on comment:", err);
      setComments((prev) =>
        updateTree(prev, commentId, {
          likes: prevLikes,
          dislikes: prevDislikes,
          userVote: prevVote,
        }),
      );
    }
  };

  const totalCommentsCount = useMemo(() => {
    return comments.reduce(
      (acc, c) => acc + 1 + (c.replies?.length || 0),
      0,
    );
  }, [comments]);

  // Keyboard shortcut (t) for theater mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === "t") {
        setIsTheaterMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary/20 selection:text-primary"
    >
      {/* Top Header Bar */}
      <header className="h-14 sm:h-16 sticky top-0 z-40 px-4 sm:px-6 bg-card/90 backdrop-blur-xl border-b border-border flex items-center justify-between gap-4">
        {/* Right side (Start in RTL): Real Jahat Logo & Brand Name */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Back to Dashboard Pill Link */}
          <Link
            href="/dashboard/courses"
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border border-border bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mr-2"
          >
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
            <span>بازگشت به پنل</span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2.5 group select-none"
          >
            <svg
              className="h-8 w-8 shrink-0"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="105 15 80 70"
            >
              <g className="fill-primary">
                <polygon points="144.02 19.88 149.08 23.37 118.14 40.35 127.37 45.53 158.19 28.32 163.59 32.03 133.22 48.45 143.45 54.19 174.05 37.03 179.67 40.02 144.02 60.27 111.07 41.67 108.24 40.07 144.02 19.88" />
                <path d="M111.78,42.07v19.03c0,.39-.21.75-.54.94h0c-.09.05-.18.14-.28.23-.56.61-.77,1.52-.45,2.28.18.44.48.82.89,1.07,0,0,.01,0,.02.01h0c.69.3,1.5.21,2.1-.26h0s.1-.1.1-.1c.06-.06.12-.12.17-.2.68-.93.41-2.25-.48-2.98l-.08-.07c-.25-.2-.39-.51-.39-.83l.12-18.48-1.18-.67Z" />
                <polygon points="119.51 50.61 124.8 53.94 124.8 64 143.96 74.58 163.39 63.66 163.39 53.94 167.78 50.61 167.78 67.15 144.71 79.54 142.91 79.54 119.51 66.81 119.51 50.61" />
              </g>
            </svg>
            <div className="flex flex-col justify-center">
              <span className="font-extrabold text-sm sm:text-base leading-tight text-foreground">
                موسسه آموزشی جهت
              </span>
              <span className="font-medium text-[10px] leading-tight text-muted-foreground hidden sm:inline">
                شتاب‌ دهنده آموزشی قدرتمند
              </span>
            </div>
          </Link>
        </div>

        {/* Left side (End in RTL): Real User Profile Pill Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* User Profile Pill Button with Real Avatar & Name */}
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-full border border-border bg-card hover:bg-muted text-foreground px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-xs font-bold transition-all shadow-xs group"
          >
            <Avatar className="w-6 h-6 border border-border/80 shrink-0">
              {currentUser.avatar ? (
                <AvatarImage
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="object-cover"
                />
              ) : null}
              <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                {currentUser.name ? currentUser.name.charAt(0) : "ک"}
              </AvatarFallback>
            </Avatar>
            <span className="truncate max-w-22.5 sm:max-w-32.5">
              {currentUser.name}
            </span>
          </Link>

          {/* Mobile Curriculum Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileBottomSheetOpen(true)}
            className="lg:hidden p-2 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title="سرفصل‌های دوره"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Container Layout */}
      <div
        className={`flex-1 w-full mx-auto p-3 sm:p-5 lg:p-6 flex flex-col ${
          isTheaterMode ? "max-w-full" : "max-w-[1850px]"
        }`}
      >
        {isTheaterMode ? (
          <div className="space-y-6">
            {/* Full-width cinema video stage */}
            <div className="w-full">
              <VideoStage
                currentLesson={currentLesson}
                currentChapterTitle={currentChapter?.title}
                watermarkText={userId || userMobile || "جهت"}
                nextLesson={nextLesson}
                onLessonEnded={handleLessonEnded}
                onAdvanceToNext={() =>
                  nextLesson && handleSelectLesson(nextLesson.id)
                }
                onTimeUpdate={handleTimeUpdate}
                initialSeekTime={initialLessonSeekTime}
                isTheaterMode={isTheaterMode}
                onToggleTheater={() => setIsTheaterMode(!isTheaterMode)}
              />
            </div>

            {/* Sub-stage columns in theater mode */}
            <div className="flex flex-col xl:flex-row gap-6">
              <main className="flex-1 min-w-0 flex flex-col space-y-4">
                <LessonActionBar
                  currentLesson={currentLesson}
                  currentChapterTitle={currentChapter?.title}
                  instructorName={instructorName}
                  courseTitle={courseTitle}
                  prevLesson={prevLesson}
                  nextLesson={nextLesson}
                  isCompleted={
                    !!currentLesson && !!completedMap[currentLesson.id]
                  }
                  onToggleComplete={handleToggleCompleted}
                  onSelectLesson={handleSelectLesson}
                  commentsCount={totalCommentsCount}
                  onOpenComments={handleOpenComments}
                  currentPlaybackTime={currentPlaybackTime}
                />
                <WorkstationTabs
                  currentLesson={currentLessonWithViews}
                  courseTitle={courseTitle}
                  courseDescription={courseDescription}
                  courseTags={courseTags}
                  instructorName={instructorName}
                  activeCourseId={activeCourseId}
                  currentPlaybackTime={currentPlaybackTime}
                  onSeekToTime={(time) => {
                    setCurrentPlaybackTime(time);
                    const videoEl = document.querySelector("video");
                    if (videoEl) {
                      videoEl.currentTime = time;
                      videoEl.play().catch(() => {});
                    }
                  }}
                  activeTab={activeTab}
                  onTabChange={handleTabChange}
                  comments={comments}
                  loadingComments={loadingComments}
                  onPostComment={handlePostComment}
                  onVoteComment={handleVoteComment}
                />
              </main>

              <aside className="w-full xl:w-96 2xl:w-105 shrink-0">
                <CurriculumSidebar
                  chapters={chapters}
                  activeLessonId={activeLessonId}
                  completedMap={completedMap}
                  onSelectLesson={handleSelectLesson}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  isOpen={true}
                  onToggleOpen={() => setSidebarOpen(!sidebarOpen)}
                  completedCount={completedCount}
                  totalLessonsCount={totalLessonsCount}
                  courseTitle={courseTitle}
                  instructorName={instructorName}
                />
              </aside>
            </div>
          </div>
        ) : (
          <div className="flex flex-col xl:flex-row gap-6">
            {/* In RTL: First child appears on the RIGHT side = Video Player & Main Stage */}
            <main className="flex-1 min-w-0 flex flex-col space-y-4">
              <VideoStage
                currentLesson={currentLesson}
                currentChapterTitle={currentChapter?.title}
                watermarkText={userId || userMobile || "جهت"}
                nextLesson={nextLesson}
                onLessonEnded={handleLessonEnded}
                onAdvanceToNext={() =>
                  nextLesson && handleSelectLesson(nextLesson.id)
                }
                onTimeUpdate={handleTimeUpdate}
                initialSeekTime={initialLessonSeekTime}
                isTheaterMode={isTheaterMode}
                onToggleTheater={() => setIsTheaterMode(!isTheaterMode)}
              />

              <LessonActionBar
                currentLesson={currentLesson}
                currentChapterTitle={currentChapter?.title}
                instructorName={instructorName}
                courseTitle={courseTitle}
                prevLesson={prevLesson}
                nextLesson={nextLesson}
                isCompleted={
                  !!currentLesson && !!completedMap[currentLesson.id]
                }
                onToggleComplete={handleToggleCompleted}
                onSelectLesson={handleSelectLesson}
                commentsCount={totalCommentsCount}
                onOpenComments={handleOpenComments}
                currentPlaybackTime={currentPlaybackTime}
              />

              <WorkstationTabs
                currentLesson={currentLessonWithViews}
                courseTitle={courseTitle}
                courseDescription={courseDescription}
                courseTags={courseTags}
                instructorName={instructorName}
                activeCourseId={activeCourseId}
                currentPlaybackTime={currentPlaybackTime}
                onSeekToTime={(time) => {
                  setCurrentPlaybackTime(time);
                  const videoEl = document.querySelector("video");
                  if (videoEl) {
                    videoEl.currentTime = time;
                    videoEl.play().catch(() => {});
                  }
                }}
                activeTab={activeTab}
                onTabChange={handleTabChange}
                comments={comments}
                loadingComments={loadingComments}
                onPostComment={handlePostComment}
                onVoteComment={handleVoteComment}
              />
            </main>

            {/* In RTL: Second child appears on the LEFT side = Playlist Card */}
            <aside className="w-full xl:w-96 2xl:w-105 shrink-0">
              <CurriculumSidebar
                chapters={chapters}
                activeLessonId={activeLessonId}
                completedMap={completedMap}
                onSelectLesson={handleSelectLesson}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                isOpen={sidebarOpen}
                onToggleOpen={() => setSidebarOpen(!sidebarOpen)}
                completedCount={completedCount}
                totalLessonsCount={totalLessonsCount}
                courseTitle={courseTitle}
                instructorName={instructorName}
              />
            </aside>
          </div>
        )}
      </div>

      {/* Mobile Slide-Up Bottom Sheet */}
      <CurriculumBottomSheet
        isOpen={mobileBottomSheetOpen}
        onClose={() => setMobileBottomSheetOpen(false)}
        chapters={chapters}
        activeLessonId={activeLessonId}
        completedMap={completedMap}
        onSelectLesson={handleSelectLesson}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        completedCount={completedCount}
        totalLessonsCount={totalLessonsCount}
      />

      {/* Mobile Sticky Bottom Thumb Bar */}
      <MobileStickyThumbBar
        currentLesson={currentLesson}
        prevLesson={prevLesson}
        nextLesson={nextLesson}
        isCompleted={!!currentLesson && !!completedMap[currentLesson.id]}
        onToggleComplete={handleToggleCompleted}
        onSelectLesson={handleSelectLesson}
        onOpenCurriculum={() => setMobileBottomSheetOpen(true)}
      />
    </div>
  );
}
