"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Clock,
  Send,
  Loader2,
  Trash2,
  Copy,
  Check,
  Plus,
  Search,
  FileArchive,
  Download,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Play,
  User,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MDXRenderer } from "@/components/mdx/MDXRenderer";
import type { SerializedLesson, UserPersonalNote, CommentItem } from "./types";

interface WorkstationTabsProps {
  currentLesson: SerializedLesson | null;
  courseTitle: string;
  courseDescription: string | null;
  instructorName?: string;
  activeCourseId: string;
  currentPlaybackTime: number;
  onSeekToTime?: (seconds: number) => void;
  activeTab: string;
  onTabChange: (tab: string) => void;
  comments: CommentItem[];
  loadingComments: boolean;
  onPostComment: (content: string, parentId?: string) => Promise<boolean>;
  onVoteComment?: (commentId: string, type: "LIKE" | "DISLIKE") => Promise<void> | void;
}

export function WorkstationTabs({
  currentLesson,
  courseTitle,
  courseDescription,
  instructorName = "موسسه آموزشی جهت",
  activeCourseId,
  currentPlaybackTime,
  onSeekToTime,
  activeTab,
  onTabChange,
  comments,
  loadingComments,
  onPostComment,
  onVoteComment,
}: WorkstationTabsProps) {
  // Expandable Description State (Screenshot 2)
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [showMoments, setShowMoments] = useState(true);

  // Personal Notes State
  const [notes, setNotes] = useState<UserPersonalNote[]>([]);
  const [newNoteText, setNewNoteText] = useState("");
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  // Transcript Search
  const [transcriptSearch, setTranscriptSearch] = useState("");

  // Comment Submission & Replies
  const [newCommentText, setNewCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [expandedReplies, setExpandedReplies] = useState<
    Record<string, boolean>
  >({});

  // Load Notes from API (with LocalStorage fallback) on lesson change
  useEffect(() => {
    if (!currentLesson?.id) return;
    const lessonId = currentLesson.id;
    const storageKey = `jahat_notes_${activeCourseId}_${lessonId}`;

    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setNotes(JSON.parse(saved));
      } else {
        setNotes([]);
      }
    } catch (e) {
      setNotes([]);
    }

    let cancelled = false;
    fetch(`/api/user/notes?lessonId=${encodeURIComponent(lessonId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.notes)) {
          const mapped: UserPersonalNote[] = data.notes.map((n: any) => {
            const m = Math.floor(n.timestampSec / 60);
            const s = Math.floor(n.timestampSec % 60);
            return {
              id: n.id,
              lessonId: n.lessonId,
              timestampSec: n.timestampSec,
              formattedTime: `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`,
              text: n.content,
              createdAt: n.createdAt,
            };
          });
          setNotes(mapped);
          try {
            localStorage.setItem(storageKey, JSON.stringify(mapped));
          } catch {}
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeCourseId, currentLesson?.id]);

  // Save Note with optimistic update and server persistence
  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim() || !currentLesson?.id) return;

    const m = Math.floor(currentPlaybackTime / 60);
    const s = Math.floor(currentPlaybackTime % 60);
    const formatted = `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    const tempId = "note_" + Date.now();

    const newNote: UserPersonalNote = {
      id: tempId,
      lessonId: currentLesson.id,
      timestampSec: Math.floor(currentPlaybackTime),
      formattedTime: formatted,
      text: newNoteText.trim(),
      createdAt: new Date().toISOString(),
    };

    const updated = [newNote, ...notes];
    setNotes(updated);
    setNewNoteText("");

    try {
      const storageKey = `jahat_notes_${activeCourseId}_${currentLesson.id}`;
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save note to localStorage:", e);
    }

    fetch("/api/user/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: activeCourseId,
        lessonId: currentLesson.id,
        timestampSec: Math.floor(currentPlaybackTime),
        content: newNote.text,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.id && data.id !== tempId) {
          setNotes((prev) =>
            prev.map((n) => (n.id === tempId ? { ...n, id: data.id } : n))
          );
        }
      })
      .catch((err) => console.error("Failed to sync note to server:", err));
  };

  // Delete Note with optimistic update and server deletion
  const handleDeleteNote = (noteId: string) => {
    const updated = notes.filter((n) => n.id !== noteId);
    setNotes(updated);
    if (!currentLesson?.id) return;
    try {
      const storageKey = `jahat_notes_${activeCourseId}_${currentLesson.id}`;
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to delete note from localStorage:", e);
    }

    fetch(`/api/user/notes?id=${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    }).catch((err) => console.error("Failed to delete note from server:", err));
  };

  // Copy Note Text
  const handleCopyNote = (note: UserPersonalNote) => {
    navigator.clipboard.writeText(`[زمان: ${note.formattedTime}] ${note.text}`);
    setCopiedNoteId(note.id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  // Comment Submit
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    const success = await onPostComment(newCommentText.trim());
    if (success) {
      setNewCommentText("");
    }
    setSubmittingComment(false);
  };

  // Reply Submission
  const handleReplySubmit = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!replyText.trim() || submittingReply) return;
    setSubmittingReply(true);
    const success = await onPostComment(replyText.trim(), parentId);
    if (success) {
      setReplyText("");
      setReplyingToId(null);
      setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
    }
    setSubmittingReply(false);
  };

  const handleVote = (commentId: string, type: "LIKE" | "DISLIKE") => {
    if (onVoteComment) {
      onVoteComment(commentId, type);
    }
  };

  // Total comments count including nested replies
  const totalCommentsCount = useMemo(() => {
    return comments.reduce(
      (acc, c) => acc + 1 + (c.replies?.length || 0),
      0,
    );
  }, [comments]);

  // Filter transcript chunks
  const transcriptChunks = currentLesson?.transcriptChunks || [];
  const filteredTranscript = useMemo(() => {
    if (!transcriptSearch.trim()) return transcriptChunks;
    const q = transcriptSearch.toLowerCase().trim();
    return transcriptChunks.filter((chunk) =>
      chunk.text.toLowerCase().includes(q),
    );
  }, [transcriptChunks, transcriptSearch]);

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Moments / Chapters for Horizontal Strip (Screenshot 2)
  const moments = useMemo(() => {
    const durSec = (currentLesson?.duration || 15) * 60;
    if (
      currentLesson?.videoChapters &&
      currentLesson.videoChapters.length > 0
    ) {
      const sorted = [...currentLesson.videoChapters].sort(
        (a, b) => a.startTime - b.startTime
      );
      const result: {
        id?: string;
        title: string;
        startTime: number;
        endTime?: number;
      }[] = [];

      if (sorted[0].startTime > 0) {
        result.push({
          id: "m-intro-auto",
          title: "مقدمه",
          startTime: 0,
          endTime: sorted[0].startTime,
        });
      }

      for (let i = 0; i < sorted.length; i++) {
        const ch = sorted[i];
        const next = sorted[i + 1];
        const startTime = ch.startTime;
        const endTime = next
          ? ch.endTime && ch.endTime > startTime && ch.endTime <= next.startTime
            ? ch.endTime
            : next.startTime
          : ch.endTime && ch.endTime > startTime
          ? Math.min(ch.endTime, durSec)
          : durSec;

        result.push({
          id: ch.id || `m-${i}`,
          title: ch.title,
          startTime,
          endTime,
        });

        if (next && ch.endTime && ch.endTime < next.startTime) {
          result.push({
            id: `m-gap-${i}`,
            title: "ادامه ویدیو",
            startTime: ch.endTime,
            endTime: next.startTime,
          });
        }
      }

      const lastEnd = result[result.length - 1]?.endTime || 0;
      if (durSec > lastEnd && durSec - lastEnd > 2) {
        result.push({
          id: "m-outro-auto",
          title:
            sorted.length === 1
              ? "ادامه ویدیو"
              : durSec - lastEnd > durSec * 0.3
              ? "ادامه ویدیو"
              : "بخش پایانی",
          startTime: lastEnd,
          endTime: durSec,
        });
      }

      return result;
    }
    return [
      { id: "m-0", title: "مقدمه و تعاریف اولیه", startTime: 0, endTime: 62 },
      {
        id: "m-1",
        title: "وزیر می‌گوید اینترنت گران شد",
        startTime: 62,
        endTime: 325,
      },
      {
        id: "m-2",
        title: "برق نیست آنتن می‌رود",
        startTime: 325,
        endTime: 497,
      },
      {
        id: "m-3",
        title: "کل صنعت هوایی ایران تحریم شد",
        startTime: 497,
        endTime: 681,
      },
      {
        id: "m-4",
        title: "آی‌اواس ۲۷ دوشنبه منتشر می‌شود",
        startTime: 681,
        endTime: 776,
      },
      {
        id: "m-5",
        title: "آیفون‌های قدیمی ۱۰۰ دلار گران شد",
        startTime: 776,
        endTime: 866,
      },
      {
        id: "m-6",
        title: "آیفون دوئو رونمایی شد",
        startTime: 866,
        endTime: 925,
      },
      {
        id: "m-7",
        title: "جمع‌بندی و نکات پایانی",
        startTime: 925,
        endTime: durSec,
      },
    ];
  }, [currentLesson]);

  const activeMoment = useMemo(() => {
    return (
      moments.find(
        (m) =>
          currentPlaybackTime >= m.startTime &&
          (m.endTime ? currentPlaybackTime < m.endTime : true),
      ) || moments[0]
    );
  }, [moments, currentPlaybackTime]);

  const toggleReplies = (commentId: string) => {
    setExpandedReplies((prev) => ({
      ...prev,
      [commentId]: !prev[commentId],
    }));
  };

  return (
    <div className="flex flex-col space-y-5 text-foreground" dir="rtl">
      {/* ================= Expandable Description Box (Matching Reference 2) ================= */}
      <div
        className="rounded-2xl bg-card border border-border p-4 sm:p-5 transition-all text-xs sm:text-sm text-card-foreground space-y-3 cursor-pointer select-none shadow-xs"
        onClick={() => setIsDescExpanded(!isDescExpanded)}
      >
        {/* Top Meta Line: Views, Date & Hashtags */}
        <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-bold">
          <div className="flex items-center gap-2 text-foreground">
            <span>۱,۴۲۰ بازدید</span>
            <span className="text-muted-foreground">•</span>
            <span>۱ روز پیش</span>
          </div>

          <div className="flex items-center gap-2 text-primary font-medium">
            <span>#آموزش</span>
            <span>#ریاضی</span>
            <span>#کنکور</span>
            <span>#جهت</span>
          </div>
        </div>

        {/* Description Body */}
        <div className="text-muted-foreground leading-relaxed font-normal">
          {currentLesson?.description ? (
            <div
              className={`prose prose-invert max-w-none text-xs sm:text-sm ${!isDescExpanded ? "line-clamp-2" : ""}`}
            >
              <MDXRenderer content={currentLesson.description} />
            </div>
          ) : (
            <p className={`${!isDescExpanded ? "line-clamp-2" : ""}`}>
              اپیزود جدید و آموزش جامع با حل تمرینات سطح‌بندی‌شده، تحلیل اشکالات
              متداول دانش‌آموزان و تبیین تعاریف اولیه جهت آمادگی در آزمون‌های
              نهایی و سراسری.
            </p>
          )}

          {isDescExpanded && (
            <div className="mt-4 pt-4 border-t border-border space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-background/80 border border-border rounded-xl p-3 space-y-1">
                  <h4 className="text-xs font-bold text-foreground">
                    محورهای تدریس
                  </h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    تبیین تعاریف اولیه، حل تمرینات سطح‌بندی‌شده و تحلیل اشکالات
                    متداول دانش‌آموزان.
                  </p>
                </div>
                <div className="bg-background/80 border border-border rounded-xl p-3 space-y-1">
                  <h4 className="text-xs font-bold text-foreground">
                    توصیه مطالعه
                  </h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    هم‌زمان با مشاهده ویدیو، نکات طلایی را در زبانه «یادداشت‌ها»
                    ثبت نمایید.
                  </p>
                </div>
              </div>

              {courseDescription && (
                <div className="pt-2">
                  <h4 className="text-xs font-bold text-foreground mb-1">
                    درباره و اهداف کلی دوره:
                  </h4>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <MDXRenderer content={courseDescription} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Show More / Show Less Button */}
        <div className="pt-1">
          <button
            type="button"
            className="text-xs font-bold text-primary hover:text-primary/80 transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{isDescExpanded ? "نمایش کمتر" : "نمایش بیشتر"}</span>
            {isDescExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* ================= Moments / Chapters Carousel Strip (Matching Reference 2) ================= */}
      <div id="video-moments" className="rounded-2xl bg-card border border-border p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-card-foreground">
              {activeMoment?.title || "مقدمه"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowMoments(!showMoments)}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>{moments.length.toLocaleString("fa-IR")} لحظه</span>
            {showMoments ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showMoments && (
          <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 custom-scrollbar snap-x">
            {moments.map((moment) => {
              const isMomentActive =
                currentPlaybackTime >= moment.startTime &&
                (moment.endTime ? currentPlaybackTime < moment.endTime : true);

              return (
                <div
                  key={moment.id}
                  onClick={() => onSeekToTime && onSeekToTime(moment.startTime)}
                  className={`snap-start shrink-0 w-36 sm:w-44 group cursor-pointer transition-all ${
                    isMomentActive
                      ? "scale-102"
                      : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <div
                    className={`aspect-video rounded-xl bg-background border overflow-hidden relative transition-colors ${
                      isMomentActive
                        ? "border-primary shadow-lg shadow-primary/20"
                        : "border-border group-hover:border-muted-foreground/40"
                    }`}
                  >
                    {currentLesson?.thumbnailImage ? (
                      <img
                        src={currentLesson.thumbnailImage}
                        alt={moment.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted/40">
                        <Play className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                      </div>
                    )}

                    <span className="absolute bottom-1.5 left-1.5 bg-black/85 font-mono text-[10px] text-white px-1.5 py-0.5 rounded leading-none backdrop-blur-xs">
                      {formatSec(moment.startTime)}
                    </span>
                  </div>

                  <p
                    className={`text-xs font-medium truncate mt-1.5 leading-snug ${
                      isMomentActive
                        ? "text-primary font-bold"
                        : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  >
                    {moment.title}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= Workspace Tabs Bar & Content ================= */}
      <Tabs
        id="workstation-tabs"
        value={activeTab}
        onValueChange={onTabChange}
        className="w-full space-y-4 scroll-mt-20 sm:scroll-mt-24"
        dir="rtl"
      >
        {/* Studio-styled Tabs List */}
        <div
          className="border-b border-border flex items-center justify-start w-full overflow-x-auto custom-scrollbar"
          dir="rtl"
        >
          <TabsList
            className="bg-transparent h-auto p-0 rounded-none inline-flex gap-4 sm:gap-6 justify-start shrink-0"
            dir="rtl"
          >
            <TabsTrigger
              value="discussion"
              className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary text-muted-foreground hover:text-foreground py-3 px-1 text-xs font-bold transition-all cursor-pointer"
            >
              <span>دیدگاه‌ها</span>
              <span className="text-[10px] bg-muted text-muted-foreground data-[state=active]:bg-primary/15 data-[state=active]:text-primary px-1.5 py-0.2 rounded-full font-mono mr-1.5">
                {totalCommentsCount.toLocaleString("fa-IR")}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="overview"
              className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary text-muted-foreground hover:text-foreground py-3 px-1 text-xs font-bold transition-all cursor-pointer"
            >
              <span>درباره و اهداف جلسه</span>
            </TabsTrigger>

            <TabsTrigger
              value="notes"
              className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary text-muted-foreground hover:text-foreground py-3 px-1 text-xs font-bold transition-all cursor-pointer"
            >
              <span>یادداشت‌ها</span>
              {notes.length > 0 && (
                <span className="text-[10px] bg-muted text-muted-foreground data-[state=active]:bg-primary/15 data-[state=active]:text-primary px-1.5 py-0.2 rounded-full font-mono mr-1.5">
                  {notes.length.toLocaleString("fa-IR")}
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="transcript"
              className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary text-muted-foreground hover:text-foreground py-3 px-1 text-xs font-bold transition-all cursor-pointer"
            >
              <span>رونوشت</span>
            </TabsTrigger>

            <TabsTrigger
              value="resources"
              className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary text-muted-foreground hover:text-foreground py-3 px-1 text-xs font-bold transition-all cursor-pointer"
            >
              <span>پیوست‌ها</span>
              {currentLesson?.attachmentUrl && (
                <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block mr-1.5" />
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ================= Tab Content 1: Discussion / Comments (Matching Reference 3) ================= */}
        <TabsContent
          id="comments-section"
          value="discussion"
          className="space-y-6 mt-0 scroll-mt-24 sm:scroll-mt-28"
        >
          <div className="flex items-center justify-between pb-2">
            <h2 className="text-base sm:text-lg font-black text-foreground">
              دیدگاه‌ها
            </h2>
            <span className="text-xs text-muted-foreground">
              {totalCommentsCount.toLocaleString("fa-IR")}{" "}
              دیدگاه ثبت شده
            </span>
          </div>

          {/* Add Comment Input Bar */}
          <form
            onSubmit={handleSubmitComment}
            className="rounded-2xl bg-card border border-border p-3.5 sm:p-4 flex items-center gap-3 focus-within:border-primary/60 transition-colors shadow-xs"
          >
            <div className="w-8 h-8 rounded-full bg-muted border border-border flex items-center justify-center text-xs font-bold text-muted-foreground shrink-0">
              <User className="w-4 h-4 text-muted-foreground" />
            </div>

            <input
              type="text"
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="دیدگاه یا پرسش درسی خود را وارد کنید..."
              className="flex-1 bg-transparent border-0 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />

            <button
              type="submit"
              disabled={submittingComment || !newCommentText.trim()}
              className="p-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-30 transition-colors cursor-pointer"
              title="ارسال دیدگاه"
            >
              {submittingComment ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>

          {/* Comments Feed */}
          <div className="space-y-4 pt-1">
            {loadingComments ? (
              <div className="text-center py-8 text-muted-foreground text-xs">
                در حال بارگذاری دیدگاه‌ها...
              </div>
            ) : comments.length > 0 ? (
              comments.map((comment) => {
                const replies = comment.replies || [];
                const isRepliesOpen = expandedReplies[comment.id];
                const isReplying = replyingToId === comment.id;
                const commentLikes = comment.likes ?? 0;
                const commentDislikes = comment.dislikes ?? 0;
                const userVote = comment.userVote ?? null;

                return (
                  <div
                    key={comment.id}
                    className="space-y-2 py-3 border-b border-border/80 last:border-0"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        {comment.user?.avatar ? (
                          <img
                            src={comment.user.avatar}
                            alt={comment.user.name || "کاربر"}
                            className="w-8 h-8 rounded-full object-cover border border-primary/20 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                            {comment.user?.name
                              ? comment.user.name.charAt(0)
                              : "ک"}
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-foreground">
                            {comment.user?.name ||
                              "دانش‌آموز_" + comment.id.slice(-4)}
                          </span>
                          {comment.user?.role === "ADMIN" && (
                            <span className="bg-primary/15 text-primary text-[10px] px-1.5 py-0.5 rounded-full font-medium">
                              مدیریت
                            </span>
                          )}
                          <span className="text-muted-foreground/60">•</span>
                          <span className="text-muted-foreground">
                            {new Date(comment.createdAt).toLocaleDateString(
                              "fa-IR",
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const tsMatch = /زمان\s*\[(\d{1,2}):(\d{2})\]/.exec(comment.content);
                      const tsSec = tsMatch ? parseInt(tsMatch[1], 10) * 60 + parseInt(tsMatch[2], 10) : null;
                      const cleanContent = tsMatch ? comment.content.replace(/زمان\s*\[\d{1,2}:\d{2}\]:?\s*/, "") : comment.content;

                      return (
                        <div className="pr-10 text-xs sm:text-sm text-foreground/90 leading-relaxed flex items-start gap-2 flex-wrap">
                          {tsSec !== null && onSeekToTime && (
                            <button
                              type="button"
                              onClick={() => onSeekToTime(tsSec)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/15 text-primary text-[11px] font-mono font-bold hover:bg-primary/25 transition-colors cursor-pointer shrink-0"
                              title="پرش به این بخش در ویدیو"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>
                                {tsMatch?.[1]}:{tsMatch?.[2]}
                              </span>
                            </button>
                          )}
                          <p className="flex-1">{cleanContent}</p>
                        </div>
                      );
                    })()}

                    <div className="flex items-center gap-4 pr-10 text-xs">
                      {/* Like button */}
                      <button
                        type="button"
                        onClick={() => handleVote(comment.id, "LIKE")}
                        className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                          userVote === "LIKE"
                            ? "text-emerald-500 font-bold"
                            : "text-muted-foreground hover:text-emerald-500"
                        }`}
                        title="پسندیدم"
                      >
                        <ThumbsUp
                          className={`w-3.5 h-3.5 ${userVote === "LIKE" ? "fill-current" : ""}`}
                        />
                        <span className="font-mono">
                          {commentLikes.toLocaleString("fa-IR")}
                        </span>
                      </button>

                      {/* Dislike button */}
                      <button
                        type="button"
                        onClick={() => handleVote(comment.id, "DISLIKE")}
                        className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                          userVote === "DISLIKE"
                            ? "text-rose-500 font-bold"
                            : "text-muted-foreground hover:text-rose-500"
                        }`}
                        title="نپسندیدم"
                      >
                        <ThumbsDown
                          className={`w-3.5 h-3.5 ${userVote === "DISLIKE" ? "fill-current" : ""}`}
                        />
                        <span className="font-mono">
                          {commentDislikes.toLocaleString("fa-IR")}
                        </span>
                      </button>

                      {/* Reply button */}
                      <button
                        type="button"
                        onClick={() => {
                          if (isReplying) {
                            setReplyingToId(null);
                            setReplyText("");
                          } else {
                            setReplyingToId(comment.id);
                            setReplyText("");
                          }
                        }}
                        className={`flex items-center gap-1 transition-colors cursor-pointer ${
                          isReplying
                            ? "text-primary font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>پاسخ</span>
                      </button>
                    </div>

                    {/* Inline Reply Input */}
                    {isReplying && (
                      <form
                        onSubmit={(e) => handleReplySubmit(e, comment.id)}
                        className="mt-2.5 flex items-center gap-2 pr-10"
                      >
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={`پاسخ به ${comment.user?.name || "این دیدگاه"}...`}
                          className="flex-1 bg-card border border-border rounded-xl px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/70 transition-colors"
                          autoFocus
                        />
                        <button
                          type="submit"
                          disabled={submittingReply || !replyText.trim()}
                          className="p-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-30 transition-colors cursor-pointer shrink-0"
                          title="ارسال پاسخ"
                        >
                          {submittingReply ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(null);
                            setReplyText("");
                          }}
                          className="px-2.5 py-1.5 rounded-xl border border-border text-muted-foreground hover:text-foreground text-xs shrink-0 cursor-pointer"
                        >
                          انصراف
                        </button>
                      </form>
                    )}

                    {/* Replies Toggle */}
                    {replies.length > 0 && (
                      <div className="pr-10 pt-1">
                        <button
                          type="button"
                          onClick={() => toggleReplies(comment.id)}
                          className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>
                            {isRepliesOpen
                              ? "بستن پاسخ‌ها"
                              : `نمایش ${replies.length.toLocaleString("fa-IR")} پاسخ`}
                          </span>
                          {isRepliesOpen ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>

                        {isRepliesOpen && (
                          <div className="mt-3 space-y-3 border-r-2 border-primary/40 bg-muted/30 p-2.5 rounded-l-xl pr-3">
                            {replies.map((reply) => (
                              <div key={reply.id} className="space-y-1">
                                <div className="flex items-center gap-2 text-xs">
                                  {reply.user?.avatar ? (
                                    <img
                                      src={reply.user.avatar}
                                      alt={reply.user.name || "کاربر"}
                                      className="w-5 h-5 rounded-full object-cover border border-primary/20 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-5 h-5 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                                      {reply.user?.name
                                        ? reply.user.name.charAt(0)
                                        : "پ"}
                                    </div>
                                  )}
                                  <span className="font-bold text-foreground">
                                    {reply.user?.name || "موسسه آموزشی جهت"}
                                  </span>
                                  {reply.user?.role === "ADMIN" && (
                                    <span className="bg-primary/15 text-primary text-[9px] px-1 py-0.2 rounded-full font-medium">
                                      مدیریت
                                    </span>
                                  )}
                                  <span className="text-muted-foreground/60">
                                    •
                                  </span>
                                  <span className="text-muted-foreground">
                                    {new Date(
                                      reply.createdAt,
                                    ).toLocaleDateString("fa-IR")}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed pr-7">
                                  {reply.content}
                                </p>
                                <div className="flex items-center gap-3 pr-7 pt-1 text-[11px]">
                                  <button
                                    type="button"
                                    onClick={() => handleVote(reply.id, "LIKE")}
                                    className={`flex items-center gap-1 transition-colors cursor-pointer ${
                                      reply.userVote === "LIKE"
                                        ? "text-emerald-500 font-bold"
                                        : "text-muted-foreground hover:text-emerald-500"
                                    }`}
                                    title="پسندیدم"
                                  >
                                    <ThumbsUp
                                      className={`w-3 h-3 ${reply.userVote === "LIKE" ? "fill-current" : ""}`}
                                    />
                                    <span className="font-mono">
                                      {(reply.likes ?? 0).toLocaleString("fa-IR")}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleVote(reply.id, "DISLIKE")}
                                    className={`flex items-center gap-1 transition-colors cursor-pointer ${
                                      reply.userVote === "DISLIKE"
                                        ? "text-rose-500 font-bold"
                                        : "text-muted-foreground hover:text-rose-500"
                                    }`}
                                    title="نپسندیدم"
                                  >
                                    <ThumbsDown
                                      className={`w-3 h-3 ${reply.userVote === "DISLIKE" ? "fill-current" : ""}`}
                                    />
                                    <span className="font-mono">
                                      {(reply.dislikes ?? 0).toLocaleString("fa-IR")}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              /* Friendly Empty State for Q&A */
              <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-border/80 bg-card/40 space-y-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs sm:text-sm font-bold text-foreground">
                    هنوز دیدگاهی برای این دوره ثبت نشده است
                  </h3>
                  <p className="text-[11px] sm:text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                    به عنوان دانشجوی این دوره، اولین پرسش یا دیدگاه خود را ارسال کنید تا مدرس و هم‌دوره‌ای‌ها به آن پاسخ دهند.
                  </p>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ================= Tab Content 2: Overview ================= */}
        <TabsContent value="overview" className="space-y-6 mt-0">
          <div className="space-y-3 text-right">
            <h3 className="text-sm font-bold text-foreground">
              درباره و اهداف این جلسه
            </h3>
            {currentLesson?.description ? (
              <div className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-normal prose prose-invert max-w-none text-right">
                <MDXRenderer content={currentLesson.description} />
              </div>
            ) : (
              <div className="space-y-3 text-right">
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed text-right">
                  در این جلسه آموزشی، مفاهیم بنیادین کتاب درسی به صورت خط‌به‌خط
                  تدریس شده و نکات کلیدی آزمون‌های نهایی مورد تحلیل و بررسی قرار
                  گرفته است.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-card border border-border rounded-xl p-3.5 space-y-1 text-right">
                    <h4 className="text-xs font-bold text-foreground">
                      محورهای تدریس
                    </h4>
                    <p className="text-[11px] text-muted-foreground leading-relaxed text-right">
                      تبیین تعاریف اولیه، حل تمرینات سطح‌بندی‌شده و تحلیل
                      اشکالات متداول دانش‌آموزان.
                    </p>
                  </div>
                  <div className="bg-card border border-border rounded-xl p-3.5 space-y-1 text-right">
                    <h4 className="text-xs font-bold text-foreground">
                      توصیه مطالعه
                    </h4>
                    <p className="text-[11px] text-muted-foreground leading-relaxed text-right">
                      هم‌زمان با مشاهده ویدیو، نکات طلایی را در زبانه
                      «یادداشت‌ها» ثبت نمایید.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {courseDescription && (
            <div className="pt-5 border-t border-border space-y-2 text-right">
              <h4 className="text-xs font-bold text-foreground">
                معرفی و سرفصل کلی دوره
              </h4>
              <div className="text-xs text-muted-foreground leading-relaxed prose prose-invert max-w-none text-right">
                <MDXRenderer content={courseDescription} />
              </div>
            </div>
          )}
        </TabsContent>

        {/* ================= Tab Content 3: Notes ================= */}
        <TabsContent value="notes" className="space-y-6 mt-0">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <Clock className="h-4.5 w-4.5 text-primary" />
              <h3 className="text-sm font-bold text-foreground">
                یادداشت‌های شخصی با مهر زمانی
              </h3>
            </div>
            <span className="text-[11px] text-muted-foreground">
              ذخیره در حافظه محلی مرورگر
            </span>
          </div>

          <form
            onSubmit={handleAddNote}
            className="bg-card border border-border rounded-2xl p-4 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">
                  ثبت در ثانیه فعلی:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onSeekToTime && onSeekToTime(currentPlaybackTime)
                  }
                  className="bg-primary/10 text-primary border border-primary/20 font-mono text-xs px-2 py-0.5 rounded hover:bg-primary/20 transition-colors cursor-pointer"
                >
                  {formatSec(currentPlaybackTime)}
                </button>
              </div>
            </div>

            <textarea
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              placeholder="نکته یا خلاصه این ثانیه از ویدیو را یادداشت کنید..."
              rows={3}
              className="w-full bg-background border border-border rounded-xl p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary resize-none transition-colors"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!newNoteText.trim()}
                className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground font-bold rounded-xl text-xs px-4 py-2 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>ثبت یادداشت</span>
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {notes.length > 0 ? (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="bg-card border border-border hover:border-border/80 rounded-xl p-3.5 flex items-start justify-between gap-3 transition-colors group shadow-xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      onClick={() =>
                        onSeekToTime && onSeekToTime(note.timestampSec)
                      }
                      className="mt-0.5 shrink-0 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-mono text-[11px] font-semibold px-2 py-0.5 rounded flex items-center gap-1 transition-colors cursor-pointer"
                      title="پرش به این ثانیه از ویدیو"
                    >
                      <Clock className="h-3 w-3" />
                      <span>{note.formattedTime}</span>
                    </button>
                    <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-wrap">
                      {note.text}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleCopyNote(note)}
                      className="p-1 text-muted-foreground hover:text-foreground rounded transition-colors cursor-pointer"
                      title="کپی متن"
                    >
                      {copiedNoteId === note.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDeleteNote(note.id)}
                      className="p-1 text-muted-foreground hover:text-destructive rounded transition-colors cursor-pointer"
                      title="حذف یادداشت"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-muted-foreground space-y-2">
                <Clock className="h-8 w-8 mx-auto text-muted-foreground/60" />
                <p className="text-xs font-medium">
                  هنوز یادداشتی برای این جلسه ثبت نشده است.
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ================= Tab Content 4: Transcript ================= */}
        <TabsContent value="transcript" className="space-y-4 mt-0">
          <div className="flex items-center justify-between pb-3 border-b border-border flex-wrap gap-3">
            <h3 className="text-sm font-bold text-foreground">
              رونوشت متنی و پیاده‌سازی صوت جلسه
            </h3>

            <div className="relative w-full sm:w-60">
              <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={transcriptSearch}
                onChange={(e) => setTranscriptSearch(e.target.value)}
                placeholder="جستجو در متن ویدیو..."
                className="w-full bg-card border border-border focus:border-primary rounded-xl pr-9 pl-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-125 overflow-y-auto pr-1 custom-scrollbar">
            {filteredTranscript.length > 0 ? (
              filteredTranscript.map((chunk) => {
                const isActive =
                  currentPlaybackTime >= chunk.startSecond &&
                  (chunk.endSecond
                    ? currentPlaybackTime <= chunk.endSecond
                    : true);

                return (
                  <div
                    key={chunk.id}
                    onClick={() =>
                      onSeekToTime && onSeekToTime(chunk.startSecond)
                    }
                    className={`p-3 rounded-xl flex items-start gap-3 cursor-pointer transition-all ${
                      isActive
                        ? "bg-primary/15 border border-primary/30 text-primary font-semibold shadow-xs"
                        : "bg-card/80 hover:bg-muted border border-border/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="shrink-0 bg-muted text-muted-foreground font-mono text-[11px] px-2 py-0.5 rounded border border-border">
                      {formatSec(chunk.startSecond)}
                    </span>
                    <p className="text-xs leading-relaxed font-normal">
                      {chunk.text}
                    </p>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-10 text-muted-foreground space-y-2">
                <p className="text-xs font-medium">
                  رونوشت متنی برای این جلسه در دسترس نیست.
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ================= Tab Content 5: Resources ================= */}
        <TabsContent value="resources" className="space-y-4 mt-0">
          <div className="pb-3 border-b border-border">
            <h3 className="text-sm font-bold text-foreground">
              فایل‌های ضمیمه و منابع تمرینی
            </h3>
          </div>

          {currentLesson?.attachmentUrl ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-card border border-border hover:border-primary/40 rounded-2xl p-4 flex items-center justify-between transition-colors shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
                    <FileArchive className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">
                      پیوست درس {currentLesson.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      فایل تمرین یا منابع مربوطه
                    </p>
                  </div>
                </div>
                <a
                  href={currentLesson.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="shrink-0 mr-2"
                >
                  <button className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold px-3.5 py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer">
                    <Download className="h-3.5 w-3.5" />
                    <span>دانلود</span>
                  </button>
                </a>
              </div>
            </div>
          ) : (
            <div className="text-center py-10 text-muted-foreground space-y-2">
              <p className="text-xs font-medium">
                فایل ضمیمه‌ای برای این جلسه تعریف نشده است.
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
