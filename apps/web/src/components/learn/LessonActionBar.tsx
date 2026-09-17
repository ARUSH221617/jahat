"use client";

import React, { useState } from "react";
import {
  Heart,
  MessageSquare,
  Bookmark,
  Share2,
  CheckCircle2,
  Check,
  MoreHorizontal,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { SerializedLesson } from "./types";

interface LessonActionBarProps {
  currentLesson: SerializedLesson | null;
  currentChapterTitle?: string;
  instructorName?: string;
  courseTitle?: string;
  prevLesson: SerializedLesson | null;
  nextLesson: SerializedLesson | null;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onSelectLesson: (id: string) => void;
  commentsCount?: number;
  onOpenComments?: () => void;
}

export function LessonActionBar({
  currentLesson,
  currentChapterTitle,
  instructorName = "موسسه آموزشی جهت",
  prevLesson,
  nextLesson,
  isCompleted,
  onToggleComplete,
  onSelectLesson,
  commentsCount = 0,
  onOpenComments,
}: LessonActionBarProps) {
  const { toast } = useToast();
  const [likesCount, setLikesCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);

  // Fetch real vote state on lesson change
  React.useEffect(() => {
    let cancelled = false;
    if (!currentLesson?.id) {
      setLikesCount(0);
      setIsLiked(false);
      return;
    }

    async function loadVote() {
      try {
        const res = await fetch(`/api/lessons/${currentLesson?.id}/vote`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setLikesCount(typeof data.likes === "number" ? data.likes : 0);
          setIsLiked(data.userVote === "LIKE");
        }
      } catch (err) {
        console.error("Failed to fetch lesson vote:", err);
      }
    }

    loadVote();
    return () => {
      cancelled = true;
    };
  }, [currentLesson?.id]);

  const handleLikeToggle = async () => {
    if (!currentLesson?.id || isVoting) return;

    const previousLiked = isLiked;
    const previousLikesCount = likesCount;
    const nextLiked = !previousLiked;

    // Optimistic UI update
    setIsLiked(nextLiked);
    setLikesCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
    setIsVoting(true);

    try {
      const res = await fetch(`/api/lessons/${currentLesson.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: nextLiked ? "LIKE" : "UNLIKE" }),
      });

      if (res.status === 401) {
        setIsLiked(previousLiked);
        setLikesCount(previousLikesCount);
        toast({
          title: "ورود به حساب کاربری",
          description: "برای پسندیدن ویدیو ابتدا وارد حساب کاربری خود شوید.",
          variant: "destructive",
        });
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setLikesCount(typeof data.likes === "number" ? data.likes : (nextLiked ? previousLikesCount + 1 : Math.max(0, previousLikesCount - 1)));
        setIsLiked(data.userVote === "LIKE");
      } else {
        setIsLiked(previousLiked);
        setLikesCount(previousLikesCount);
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
      setIsLiked(previousLiked);
      setLikesCount(previousLikesCount);
    } finally {
      setIsVoting(false);
    }
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: "پیوند کپی شد",
        description: "لینک این جلسه با موفقیت در کلیپ‌بورد ذخیره شد.",
      });
    }
  };

  const handleBookmarkToggle = () => {
    setIsBookmarked((prev) => !prev);
    toast({
      title: isBookmarked ? "از ذخیره‌ها حذف شد" : "جلسه ذخیره شد",
      description: isBookmarked
        ? "این جلسه از لیست نشان‌شده‌ها برداشته شد."
        : "این جلسه در لیست ذخیره‌شده‌های شما قرار گرفت.",
    });
  };

  const handleCommentsClick = () => {
    if (onOpenComments) {
      onOpenComments();
    } else {
      const el =
        document.getElementById("comments-section") ||
        document.getElementById("workstation-tabs");
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <div dir="rtl" className="w-full space-y-3.5 pt-2">
      {/* Video Title (Matching Reference 2) */}
      <h1 className="text-xl sm:text-2xl font-black text-foreground leading-tight tracking-tight">
        {currentLesson?.title || "جلسه آموزشی انتخاب نشده"}
      </h1>

      {/* Channel / Instructor Bar & Action Pills (Matching Reference 2) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-border">
        {/* Right Side (RTL Start): Channel info + Subscribe / Follow Button */}
        <div className="flex items-center gap-3">
          {/* Channel Avatar */}
          <div className="w-10 sm:w-11 h-10 sm:h-11 rounded-full bg-primary/15 border border-primary/30 text-primary flex items-center justify-center font-bold shrink-0 overflow-hidden shadow-md">
            <span className="text-sm">ج</span>
          </div>

          {/* Channel Name & Subscribers */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-foreground truncate">
                موسسه آموزشی جهت
              </span>
              <span className="w-3.5 h-3.5 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center text-[9px] font-bold shrink-0">
                ✓
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              ۲۱.۳ هزار دنبال‌کننده • {currentChapterTitle || "سرفصل آموزشی"}
            </p>
          </div>

          {/* Follow / Subscribe Pill Button */}
          <button
            type="button"
            onClick={() => setIsFollowing(!isFollowing)}
            className={`mr-2 px-4 sm:px-5 py-2 rounded-full text-xs font-bold transition-all shrink-0 active:scale-95 cursor-pointer ${
              isFollowing
                ? "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground border border-border"
                : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
            }`}
          >
            {isFollowing ? "دنبال شده" : "دنبال کردن"}
          </button>
        </div>

        {/* Left Side (RTL End): Action Pill Buttons Group (Matching Reference 2) */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {/* Like Pill Button */}
          <button
            type="button"
            onClick={handleLikeToggle}
            className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors border cursor-pointer ${
              isLiked
                ? "bg-destructive/15 border-destructive/30 text-destructive"
                : "bg-card hover:bg-muted border-border text-foreground"
            }`}
            title="پسندیدن ویدیو"
          >
            <Heart
              className={`w-4 h-4 ${isLiked ? "fill-current text-destructive" : "text-muted-foreground"}`}
            />
            <span className="font-mono font-bold">{likesCount.toLocaleString("fa-IR")}</span>
          </button>

          {/* Comments Count Pill */}
          <button
            type="button"
            onClick={handleCommentsClick}
            className="h-9 px-3.5 rounded-full bg-card hover:bg-muted border border-border text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="مشاهده دیدگاه‌ها"
          >
            <MessageSquare className="w-3.5 h-3.5 text-muted-foreground" />
            <span>{commentsCount.toLocaleString("fa-IR")} دیدگاه</span>
          </button>

          {/* Save / Bookmark Pill */}
          <button
            type="button"
            onClick={handleBookmarkToggle}
            className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors border cursor-pointer ${
              isBookmarked
                ? "bg-accent/15 border-accent/30 text-accent"
                : "bg-card hover:bg-muted border-border text-foreground"
            }`}
            title="ذخیره ویدیو"
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? "fill-current text-accent" : "text-muted-foreground"}`} />
            <span>ذخیره</span>
          </button>

          {/* Share Pill */}
          <button
            type="button"
            onClick={handleShare}
            className="h-9 px-3.5 rounded-full bg-card hover:bg-muted border border-border text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="اشتراک‌گذاری"
          >
            <Share2 className="w-3.5 h-3.5 text-muted-foreground" />
            <span>اشتراک</span>
          </button>

          {/* Mark Complete Pill Button */}
          {currentLesson && (
            <button
              type="button"
              onClick={onToggleComplete}
              className={`h-9 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all border cursor-pointer active:scale-95 ${
                isCompleted
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                  : "bg-primary hover:bg-primary/90 border-primary text-primary-foreground shadow-md shadow-primary/20"
              }`}
              title={isCompleted ? "علامت‌گذاری به عنوان تکمیل نشده" : "ثبت تکمیل این جلسه"}
            >
              {isCompleted ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>تکمیل شد</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ثبت تکمیل</span>
                </>
              )}
            </button>
          )}

          {/* Previous / Next Lesson Mini-Pills */}
          <div className="hidden xl:flex items-center gap-1 mr-1">
            <button
              type="button"
              disabled={!prevLesson}
              onClick={() => prevLesson && onSelectLesson(prevLesson.id)}
              className="p-2 rounded-full bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              title={prevLesson ? `قبلی: ${prevLesson.title}` : "درس قبلی ندارد"}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!nextLesson}
              onClick={() => nextLesson && onSelectLesson(nextLesson.id)}
              className="p-2 rounded-full bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              title={nextLesson ? `بعدی: ${nextLesson.title}` : "درس بعدی ندارد"}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* More Options Button */}
          <button
            type="button"
            className="p-2 rounded-full bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title="گزینه‌های بیشتر"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
