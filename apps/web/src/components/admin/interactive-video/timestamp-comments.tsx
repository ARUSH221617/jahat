"use client";

import React, { useState } from "react";
import { MessageSquare, Play, Trash2, Reply, Send, UserCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Textarea } from "@/components/ui/admin/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/admin/avatar";
import { Badge } from "@/components/ui/admin/badge";
import { toast } from "sonner";

export interface CommentUser {
  id: string;
  name?: string | null;
  avatar?: string | null;
  mobile?: string | null;
  role?: string;
}

export interface CommentReply {
  id: string;
  content: string;
  createdAt: string;
  user: CommentUser;
}

export interface VideoCommentItem {
  id: string;
  timestampSec: number;
  content: string;
  createdAt: string;
  user: CommentUser;
  replies: CommentReply[];
}

interface TimestampCommentsProps {
  lessonId: string;
  currentTime: number;
  comments: VideoCommentItem[];
  onSeek: (seconds: number) => void;
  onRefresh: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function TimestampComments({
  lessonId,
  currentTime,
  comments,
  onSeek,
  onRefresh,
}: TimestampCommentsProps) {
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSendReply = async (commentId: string) => {
    if (!replyText.trim()) {
      toast.error("متن پاسخ را وارد کنید");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply-comment",
          commentId,
          content: replyText.trim(),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "خطا در ارسال پاسخ");
      }

      toast.success("پاسخ شما با موفقیت ثبت شد");
      setActiveReplyId(null);
      setReplyText("");
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "خطا در ارسال");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm("آیا از حذف این نظر مطمئن هستید؟")) return;

    try {
      setLoading(true);
      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-comment", commentId }),
      });

      if (!res.ok) throw new Error("خطا در حذف نظر");

      toast.success("نظر حذف شد");
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "خطا در حذف");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            پرسش‌وپاسخ و کامنت‌های تایم‌استمپ‌دار (Timestamped Q&A)
          </h3>
          <p className="text-xs text-muted-foreground">
            مشاهده پرسش‌های دانش‌آموزان روی ثانیه‌های خاص ویدیو و ارسال پاسخ رسمی مربی
          </p>
        </div>

        <Badge variant="outline" className="text-xs">
          {comments.length} پرسش / نظر
        </Badge>
      </div>

      {/* Comments List */}
      {comments.length === 0 ? (
        <div className="border border-dashed rounded-xl p-8 text-center space-y-2 bg-muted/20">
          <MessageSquare className="w-8 h-8 text-muted-foreground/40 mx-auto" />
          <p className="text-xs font-semibold text-muted-foreground">
            هنوز پرسش یا کامنتی برای این جلسه ثبت نشده است.
          </p>
          <p className="text-[11px] text-muted-foreground/80 max-w-sm mx-auto">
            دانش‌آموزان می‌توانند در هر ثانیه از ویدیو سؤال خود را مطرح کرده و پاسخ استاد را دریافت کنند.
          </p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
          {comments.map((comment) => {
            const isNear = Math.abs(currentTime - comment.timestampSec) < 4;

            return (
              <div
                key={comment.id}
                className={`p-3.5 rounded-xl border transition-all space-y-3 ${
                  isNear
                    ? "bg-emerald-500/10 border-emerald-500/50 shadow-xs"
                    : "bg-card hover:bg-muted/40 border-border"
                }`}
              >
                {/* Comment Top Meta */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar className="w-7 h-7 border">
                      <AvatarImage src={comment.user?.avatar || undefined} />
                      <AvatarFallback className="text-[10px]">
                        {comment.user?.name?.slice(0, 2) || "دانش‌آموز"}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold truncate">
                          {comment.user?.name || comment.user?.mobile || "کاربر"}
                        </span>
                        {comment.user?.role === "ADMIN" && (
                          <Badge variant="secondary" className="text-[9px]">
                            مدیر
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onSeek(comment.timestampSec)}
                      className="h-6 px-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 gap-1 rounded-md"
                      title="پرش به ثانیه این پرسش"
                    >
                      <Play className="w-2.5 h-2.5" />
                      {formatTime(comment.timestampSec)}
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDeleteComment(comment.id)}
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>

                {/* Comment Body */}
                <p className="text-xs text-foreground/90 leading-relaxed pr-9 whitespace-pre-wrap">
                  {comment.content}
                </p>

                {/* Replies List */}
                {comment.replies && comment.replies.length > 0 && (
                  <div className="mr-8 space-y-2 border-r-2 border-primary/40 pr-3 pt-1">
                    {comment.replies.map((reply) => (
                      <div
                        key={reply.id}
                        className="bg-muted/40 rounded-lg p-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-bold text-[11px] text-primary">
                            <UserCheck className="w-3 h-3" />
                            <span>{reply.user?.name || "پاسخ مربی"}</span>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteComment(reply.id)}
                            className="h-5 w-5 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </Button>
                        </div>
                        <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                          {reply.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply Button / Box */}
                <div className="pt-1 flex items-center justify-end">
                  {activeReplyId === comment.id ? (
                    <div className="w-full space-y-2 pt-2 border-t">
                      <Textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="پاسخ خود را به عنوان مربی بنویسید..."
                        className="text-xs"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setActiveReplyId(null);
                            setReplyText("");
                          }}
                          className="text-xs h-7"
                        >
                          انصراف
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleSendReply(comment.id)}
                          disabled={loading}
                          className="text-xs h-7 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <Send className="w-3 h-3" />
                          ارسال پاسخ
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setActiveReplyId(comment.id);
                        setReplyText("");
                      }}
                      className="text-xs h-7 text-primary hover:text-primary gap-1"
                    >
                      <Reply className="w-3 h-3" />
                      ارسال پاسخ به این پرسش
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
