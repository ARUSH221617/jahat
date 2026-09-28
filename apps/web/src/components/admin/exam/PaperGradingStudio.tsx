"use client";

import React, { useState, useRef } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  CheckCircle2,
  XCircle,
  Save,
  MessageSquare,
  FileText,
} from "lucide-react";

interface PaperGradingStudioProps {
  submissionId: string;
  studentName: string;
  examTitle: string;
  paperImageUrl: string;
  initialScore?: number;
  initialFeedback?: string;
  onGradeSubmitted?: (result: { score: number; feedback: string; isPassed: boolean }) => void;
}

export function PaperGradingStudio({
  submissionId,
  studentName,
  examTitle,
  paperImageUrl,
  initialScore = 0,
  initialFeedback = "",
  onGradeSubmitted,
}: PaperGradingStudioProps) {
  const [zoom, setZoom] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [score, setScore] = useState(initialScore);
  const [feedback, setFeedback] = useState(initialFeedback);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const isPassed = score >= 75;

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.25, 3.0));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.25, 0.5));
  };

  const handleResetView = () => {
    setZoom(1.0);
    setRotation(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/exams/submissions/${submissionId}/grade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score: Number(score),
          feedback,
          isPassed,
        }),
      });
      if (res.ok) {
        setSubmittedSuccess(true);
        if (onGradeSubmitted) {
          onGradeSubmitted({ score: Number(score), feedback, isPassed });
        }
      }
    } catch (err) {
      console.error("Grading submit error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-6 rounded-[32px] bg-card border border-border shadow-xs" dir="rtl">
      {/* Interactive Paper Viewer Canvas */}
      <div className="flex-1 flex flex-col rounded-[28px] bg-muted/40 border border-border overflow-hidden min-h-[500px]">
        {/* Controls Toolbar */}
        <div className="flex items-center justify-between p-3.5 bg-card border-b border-border text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-2 rounded-[18px] hover:bg-muted text-foreground transition"
              title="بزرگ‌نمایی"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-2 rounded-[18px] hover:bg-muted text-foreground transition"
              title="کوچک‌نمایی"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRotate}
              className="p-2 rounded-[18px] hover:bg-muted text-foreground transition"
              title="چرخش ۹۰ درجه"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="p-2 rounded-[18px] hover:bg-muted text-foreground transition"
              title="تنظیم مجدد اندازه"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
          <span className="font-mono text-muted-foreground text-[11px]">
            بزرگ‌نمایی: {Math.round(zoom * 100)}% | چرخش: {rotation}°
          </span>
        </div>

        {/* Paper Canvas Display */}
        <div className="flex-1 overflow-auto flex items-center justify-center p-8 bg-zinc-950/5 dark:bg-black/40">
          <div
            className="transition-transform duration-200 shadow-md origin-center"
            style={{
              transform: `scale(${zoom}) rotate(${rotation}deg)`,
            }}
          >
            {paperImageUrl ? (
              <img
                src={paperImageUrl}
                alt="برگه دست‌نویس دانش‌آموز"
                className="max-w-[700px] rounded-lg object-contain pointer-events-none select-none"
              />
            ) : (
              <div className="w-[500px] h-[650px] bg-card border border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
                <FileText className="w-8 h-8 opacity-40" />
                <span>تصویر برگه آزمون بارگذاری نشده است</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grading Evaluation Sidebar */}
      <div className="w-full lg:w-[360px] flex flex-col justify-between p-6 rounded-[28px] bg-card border border-border space-y-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-[#0381fe] uppercase tracking-wider">
              استودیوی تصحیح اوراق
            </span>
            <h2 className="text-lg font-bold text-foreground">{studentName}</h2>
            <p className="text-xs text-muted-foreground">{examTitle}</p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-foreground flex items-center justify-between">
              <span>نمره نهایی (از ۱۰۰):</span>
              <span className={`font-mono text-sm font-extrabold ${isPassed ? "text-emerald-500" : "text-destructive"}`}>
                {score} / ۱۰۰
              </span>
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              className="w-full px-4 py-3 rounded-[20px] bg-muted/50 border border-border text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#0381fe]"
            />
          </div>

          <div className="p-3.5 rounded-[20px] bg-muted/30 border border-border/70 flex items-center gap-2.5 text-xs">
            {isPassed ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  وضعیت قبولی: حد نصاب قبولی (۷۵٪) کسب شده است.
                </span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-destructive shrink-0" />
                <span className="text-destructive font-medium">
                  وضعیت قبولی: زیر حد نصاب قبولی (نیاز به بازآموزی).
                </span>
              </>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-foreground">
              توضیحات و بازخورد آموزشی استاد:
            </label>
            <textarea
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="نکات قوت، اشکالات مفهومی و راهنمای حل مجدد را برای دانش‌آموز بنویسید..."
              className="w-full p-4 rounded-[20px] bg-muted/50 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#0381fe] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-6 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs hover:shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? "در حال ثبت نمره..." : "تایید و ثبت نهایی کارنامه"}</span>
          </button>

          {submittedSuccess && (
            <p className="text-xs text-emerald-500 text-center font-bold animate-fade-in">
              نمره و کارنامه آزمون با موفقیت ذخیره شد.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
