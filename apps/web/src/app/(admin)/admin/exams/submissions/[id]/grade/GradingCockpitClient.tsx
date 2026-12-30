"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Badge } from "@/components/ui/admin/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/admin/avatar";
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RefreshCw,
  Save,
  CheckCircle2,
  XCircle,
  FileCheck2,
  ArrowRight,
  HelpCircle,
  ExternalLink,
  Swords,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  FileText,
  User,
} from "lucide-react";
import { BOSS_PRESETS } from "@/lib/constants/bosses";
import { toast } from "sonner";

interface SingleSubmissionAnswer {
  id?: string;
  questionId: string;
  answerText?: string | null;
  selectedOption?: string | null;
  uploadedFileUrl?: string | null;
  scoreAwarded: number;
  isCorrect?: boolean | null;
  instructorNote?: string | null;
  question: {
    id: string;
    questionText: string;
    mediaUrl?: string | null;
    type: string;
    submissionType: string;
    options?: any;
    correctAnswer?: string | null;
    rubric?: string | null;
    score: number;
    damagePoints: number;
    order: number;
  };
}

interface SingleSubmissionData {
  id: string;
  examId: string;
  userId: string;
  assignedBoss?: string | null;
  assignedDiff?: string | null;
  totalScore: number;
  isPassed: boolean;
  bossDefeated: boolean;
  status: "PENDING_REVIEW" | "AUTO_GRADED" | "GRADED";
  feedback?: string | null;
  startedAt: string;
  submittedAt?: string | null;
  exitPenaltyApplied: boolean;
  exitEvents: { eventId: string; occurredAt: string; receivedAt: string }[];
  user: {
    id: string;
    name?: string | null;
    mobile: string;
    avatar?: string | null;
  };
  exam: {
    id: string;
    title: string;
    description?: string | null;
    type: string;
    difficulty: string;
    bossType?: string | null;
    passScore: number;
    xpReward: number;
    course?: {
      product?: {
        title: string;
        thumbnail?: string | null;
      };
    };
    questions: {
      id: string;
      questionText: string;
      mediaUrl?: string | null;
      type: string;
      submissionType: string;
      options?: any;
      correctAnswer?: string | null;
      rubric?: string | null;
      score: number;
      damagePoints: number;
      order: number;
    }[];
  };
  answers: SingleSubmissionAnswer[];
}

interface GradingCockpitClientProps {
  submission: SingleSubmissionData;
}

export function GradingCockpitClient({ submission }: GradingCockpitClientProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const gradingLocked = !submission.submittedAt || submission.exitPenaltyApplied;
  const exitDateFormatter = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: "Asia/Tehran",
  });

  // Initialize answer grading states
  const [grades, setGrades] = useState<
    Record<
      string,
      {
        scoreAwarded: number;
        isCorrect: boolean;
        instructorNote: string;
      }
    >
  >(() => {
    const map: Record<
      string,
      { scoreAwarded: number; isCorrect: boolean; instructorNote: string }
    > = {};

    submission.exam.questions.forEach((q) => {
      const existing = submission.answers.find((a) => a.questionId === q.id);
      map[q.id] = {
        scoreAwarded: existing?.scoreAwarded ?? (existing?.isCorrect ? q.score : 0),
        isCorrect: existing?.isCorrect ?? false,
        instructorNote: existing?.instructorNote || "",
      };
    });

    return map;
  });

  const [generalFeedback, setGeneralFeedback] = useState(submission.feedback || "");

  // Paper viewer controls
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [zoom, setZoom] = useState<number>(100); // 50 to 400 %
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [isPanning, setIsPanning] = useState(false);
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const viewerRef = useRef<HTMLDivElement>(null);

  const currentQuestion = submission.exam.questions[activeQuestionIndex];
  const currentAnswer = submission.answers.find((a) => a.questionId === currentQuestion?.id);

  // Find student uploaded paper url or in-app answer
  const studentUploadedPaper =
    currentAnswer?.uploadedFileUrl ||
    (currentAnswer?.answerText?.startsWith("http") ? currentAnswer?.answerText : null);

  // Compute live totals
  const totalScoreCalculated = submission.exitPenaltyApplied ? 0 : Object.entries(grades).reduce(
    (sum, [_, g]) => sum + (Number(g.scoreAwarded) || 0),
    0
  );

  const maxTotalScore = submission.exam.questions.reduce(
    (sum, q) => sum + (q.score || 0),
    0
  );

  const isPassedCalculated = !submission.exitPenaltyApplied && totalScoreCalculated >= submission.exam.passScore;
  const bossDefeatedCalculated = isPassedCalculated;

  const bossInfo = submission.assignedBoss
    ? BOSS_PRESETS[submission.assignedBoss as keyof typeof BOSS_PRESETS]
    : null;

  // Zoom / Pan handlers
  const handleZoomIn = () => setZoom((z) => Math.min(z + 25, 400));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 25, 50));
  const handleRotate = () => setRotation((r) => (r + 90) % 360);
  const handleResetView = () => {
    setZoom(100);
    setRotation(0);
    setPanPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsPanning(true);
    setDragStart({ x: e.clientX - panPosition.x, y: e.clientY - panPosition.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPanPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => setIsPanning(false);

  const handleScoreChange = (qId: string, val: number, maxScore: number) => {
    const safeVal = Math.max(0, Math.min(val, maxScore));
    setGrades((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        scoreAwarded: safeVal,
        isCorrect: safeVal >= maxScore * 0.75,
      },
    }));
  };

  const handleNoteChange = (qId: string, note: string) => {
    setGrades((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        instructorNote: note,
      },
    }));
  };

  const handleQuickGrade = (qId: string, full: boolean, maxScore: number) => {
    setGrades((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        scoreAwarded: full ? maxScore : 0,
        isCorrect: full,
      },
    }));
  };

  const handleSaveGrading = async (finalSubmit = false) => {
    setSubmitting(true);
    try {
      const answersPayload = Object.entries(grades).map(([qId, g]) => ({
        questionId: qId,
        scoreAwarded: g.scoreAwarded,
        isCorrect: g.isCorrect,
        instructorNote: g.instructorNote || null,
      }));

      const res = await fetch(`/api/admin/exams/submissions/${submission.id}/grade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: answersPayload,
          feedback: generalFeedback || null,
          status: finalSubmit ? "GRADED" : "PENDING_REVIEW",
          overridePassed: isPassedCalculated,
          overrideBossDefeated: bossDefeatedCalculated,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "خطا در ثبت نمرات");
      }

      toast.success(finalSubmit ? "کارنامه و نمرات نهایی با موفقیت ثبت شد" : "پیش‌نویس نمرات ذخیره شد");
      if (finalSubmit) {
        router.push("/admin/exams/submissions");
      }
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "خطا در ذخیره‌سازی کاکپیت");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-right font-sans" dir="rtl">
      {/* Samsung One UI Header / Hero Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <Avatar className="w-14 h-14 rounded-[20px] border border-border/60 shadow-xs">
              <AvatarImage src={submission.user.avatar || undefined} />
              <AvatarFallback className="rounded-[20px] text-base font-bold bg-[#0381fe]/10 text-[#0381fe]">
                {submission.user.name ? submission.user.name.charAt(0) : "U"}
              </AvatarFallback>
            </Avatar>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
                <Link
                  href="/admin/exams/submissions"
                  className="hover:underline text-muted-foreground hover:text-[#0381fe] transition flex items-center gap-1"
                >
                  <ArrowRight className="w-3 h-3" />
                  <span>میز تصحیح</span>
                </Link>
                <span>•</span>
                <span>کاکپیت ارزیابی هوشمند</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
                <span>{submission.user.name || "دانش‌آموز ناشناس"}</span>
                {submission.user.mobile && (
                  <span className="font-mono text-xs font-normal text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                    {submission.user.mobile}
                  </span>
                )}
              </h1>
              <p className="text-xs text-muted-foreground">
                آزمون: <span className="font-bold text-foreground">{submission.exam.title}</span> ({submission.exam.course?.product?.title || "دوره"})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={submitting || gradingLocked}
              onClick={() => handleSaveGrading(false)}
              className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <Save className="w-4 h-4 text-muted-foreground" />
              <span>ذخیره پیش‌نویس</span>
            </button>
            <button
              type="button"
              disabled={submitting || gradingLocked}
              onClick={() => handleSaveGrading(true)}
              className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>{submitting ? "در حال ثبت..." : "ثبت نهایی کارنامه"}</span>
            </button>
          </div>
        </div>

        <details className="rounded-xl border border-border p-4 text-sm">
          <summary className="cursor-pointer font-semibold">
            خروج از برنامه در حین آزمون ({submission.exitEvents.length.toLocaleString("fa-IR")})
          </summary>
          {submission.exitPenaltyApplied && (
            <p className="mt-2 font-medium text-destructive">نمره به دلیل ثبت بیش از سه خروج، صفر شده است.</p>
          )}
          <p className="mt-2 text-muted-foreground">
            زمان رخداد از دستگاه و زمان ثبت از سرور است. این رخدادها به تنهایی دلیل خروج یا نشانهٔ تقلب را مشخص نمی‌کنند.
          </p>
          {submission.exitEvents.length > 0 && (
            <ol className="mt-3 list-decimal space-y-2 ps-5">
              {submission.exitEvents.map((event) => (
                <li key={event.eventId}>
                  رخداد: {exitDateFormatter.format(new Date(event.occurredAt))}
                  {" · "}
                  ثبت: {exitDateFormatter.format(new Date(event.receivedAt))}
                </li>
              ))}
            </ol>
          )}
        </details>

        {/* Live Score & Boss Summary Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border/50">
          <div className="p-4 rounded-[22px] bg-background border border-border/50 space-y-1 shadow-xs">
            <span className="text-[11px] text-muted-foreground font-medium block">مجموع نمره مکتسبه</span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold font-mono text-[#0381fe]">{totalScoreCalculated}</span>
              <span className="text-xs text-muted-foreground font-mono">/ {maxTotalScore}</span>
            </div>
          </div>

          <div className="p-4 rounded-[22px] bg-background border border-border/50 space-y-1 shadow-xs">
            <span className="text-[11px] text-muted-foreground font-medium block">وضعیت قبولی</span>
            <div className="flex items-center gap-1.5 pt-0.5">
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-[10px] ${
                  isPassedCalculated
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                }`}
              >
                {isPassedCalculated ? "قبول شده" : "نرسیده به حدنصاب"}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-[22px] bg-background border border-border/50 space-y-1 shadow-xs">
            <span className="text-[11px] text-muted-foreground font-medium block">حدنصاب قبولی آزمون</span>
            <span className="text-lg font-bold font-mono text-foreground">{submission.exam.passScore} نمره</span>
          </div>

          <div className="p-4 rounded-[22px] bg-background border border-border/50 space-y-1 shadow-xs">
            <span className="text-[11px] text-muted-foreground font-medium block">نبرد با باس (Boss Battle)</span>
            <div className="flex items-center gap-1.5 pt-0.5">
              {bossInfo ? (
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-[10px] flex items-center gap-1 ${
                    bossDefeatedCalculated
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Swords className="w-3.5 h-3.5 text-rose-500" />
                  <span>{bossDefeatedCalculated ? `${bossInfo.titleEn} شکست خورد` : bossInfo.titleEn}</span>
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">-</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left/Main Column: Questions Navigation & Grading Controls (7 cols on desktop) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Question Index Pills Carousel */}
          <div className="flex items-center gap-2 overflow-x-auto p-3 bg-card rounded-[24px] border border-border/70 shadow-xs scrollbar-none">
            {submission.exam.questions.map((q, idx) => {
              const currentG = grades[q.id];
              const isCurrent = idx === activeQuestionIndex;
              const hasScore = (currentG?.scoreAwarded || 0) > 0;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveQuestionIndex(idx)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-[16px] text-xs font-mono font-bold transition-all shrink-0 ${
                    isCurrent
                      ? "bg-[#0381fe] text-white shadow-xs ring-2 ring-[#0381fe]/30"
                      : hasScore
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                        : "bg-muted/50 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <span>سوال {idx + 1}</span>
                  <span className="text-[10px] opacity-80 font-normal">
                    ({currentG?.scoreAwarded ?? 0}/{q.score})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Current Question Grading Card */}
          {currentQuestion && (
            <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-7 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-border/40">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe] text-xs font-bold font-mono flex items-center justify-center shadow-xs">
                    {activeQuestionIndex + 1}
                  </span>
                  <h2 className="text-sm font-bold text-foreground">
                    بررسی سوال و ثبت نمره
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-[10px] bg-muted/60 text-foreground border border-border/50">
                    بارم: {currentQuestion.score} نمره
                  </span>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-[10px] bg-rose-500/10 text-rose-500 border border-rose-500/20">
                    {currentQuestion.damagePoints} HP
                  </span>
                </div>
              </div>

              {/* Question Statement */}
              <div className="p-4 bg-muted/20 rounded-[22px] border border-border/40 space-y-2.5">
                <p className="text-xs sm:text-sm font-semibold text-foreground leading-relaxed">
                  {currentQuestion.questionText}
                </p>
                {currentQuestion.mediaUrl && (
                  <div className="pt-2">
                    <img
                      src={currentQuestion.mediaUrl}
                      alt="تصویر سوال"
                      className="max-h-52 rounded-[16px] border border-border/50 object-contain mx-auto shadow-xs"
                    />
                  </div>
                )}
              </div>

              {/* Rubric Guide Box */}
              {currentQuestion.rubric && (
                <div className="p-4 bg-amber-500/5 rounded-[20px] border border-amber-500/20 space-y-1.5">
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4" />
                    راهنمای بارم‌بندی و کلید تصحیح:
                  </span>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {currentQuestion.rubric}
                  </p>
                </div>
              )}

              {/* Student's Textual / In-App Answer */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                  پاسخ متنی / گزینه‌ای ثبت شده توسط دانش‌آموز:
                </span>
                <div className="p-4 bg-muted/40 rounded-[20px] border border-border/50 text-xs font-mono min-h-[52px] flex items-center">
                  {currentAnswer?.selectedOption ? (
                    <span className="font-bold text-[#0381fe]">
                      گزینه انتخابی: {currentAnswer.selectedOption}
                      {currentQuestion.correctAnswer && ` (پاسخ صحیح: ${currentQuestion.correctAnswer})`}
                    </span>
                  ) : currentAnswer?.answerText ? (
                    <span className="whitespace-pre-wrap leading-relaxed">{currentAnswer.answerText}</span>
                  ) : (
                    <span className="text-muted-foreground italic">
                      پاسخ متنی ثبت نشده (برگه دست‌نویس ارسال شده را در پنل مقابل بررسی کنید)
                    </span>
                  )}
                </div>
              </div>

              {/* Scoring Input and Quick Actions */}
              <div className="p-5 bg-muted/20 rounded-[24px] border border-border/50 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-foreground">
                      نمره اختصاص یافته (از {currentQuestion.score}):
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.25"
                        min="0"
                        max={currentQuestion.score}
                        value={grades[currentQuestion.id]?.scoreAwarded ?? 0}
                        onChange={(e) =>
                          handleScoreChange(
                            currentQuestion.id,
                            parseFloat(e.target.value) || 0,
                            currentQuestion.score
                          )
                        }
                        className="w-28 h-11 rounded-[16px] text-sm font-bold font-mono text-center border-border/70 bg-background/50"
                      />
                      <span className="text-xs text-muted-foreground font-medium">نمره</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickGrade(currentQuestion.id, true, currentQuestion.score)}
                      className="px-3.5 py-2 rounded-[16px] text-xs font-bold border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 bg-card transition flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>نمره کامل ({currentQuestion.score})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickGrade(currentQuestion.id, false, currentQuestion.score)}
                      className="px-3.5 py-2 rounded-[16px] text-xs font-bold border border-rose-500/30 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 bg-card transition flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5 text-rose-500" />
                      <span>صفر</span>
                    </button>
                  </div>
                </div>

                {/* Instructor Feedback Note per question */}
                <div className="space-y-2 pt-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    یادداشت مصحح برای این سوال (جهت نمایش در کارنامه دانش‌آموز):
                  </label>
                  <Textarea
                    value={grades[currentQuestion.id]?.instructorNote || ""}
                    onChange={(e) => handleNoteChange(currentQuestion.id, e.target.value)}
                    placeholder="مثال: در محاسبه مخرج کسر اشتباه محاسباتی رخ داده است..."
                    className="rounded-[18px] min-h-[65px] text-xs border-border/60 bg-background/50 leading-relaxed"
                  />
                </div>
              </div>

              {/* Bottom Question Nav Arrows */}
              <div className="flex items-center justify-between pt-2 border-t border-border/40">
                <button
                  type="button"
                  disabled={activeQuestionIndex === 0}
                  onClick={() => setActiveQuestionIndex((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 rounded-[18px] bg-muted/60 hover:bg-muted text-foreground text-xs font-bold transition disabled:opacity-40 flex items-center gap-1.5"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>سوال قبلی</span>
                </button>
                <button
                  type="button"
                  disabled={activeQuestionIndex === submission.exam.questions.length - 1}
                  onClick={() =>
                    setActiveQuestionIndex((i) =>
                      Math.min(submission.exam.questions.length - 1, i + 1)
                    )
                  }
                  className="px-4 py-2 rounded-[18px] bg-muted/60 hover:bg-muted text-foreground text-xs font-bold transition disabled:opacity-40 flex items-center gap-1.5"
                >
                  <span>سوال بعدی</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* General Overall Feedback */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-foreground">
              بازخورد و تحلیل کلی آزمون (Overall Feedback)
            </h3>
            <Textarea
              value={generalFeedback}
              onChange={(e) => setGeneralFeedback(e.target.value)}
              placeholder="تحلیل نقاط قوت، مباحث نیازمند تمرین بیشتر و توصیه‌های آموزشی برای دانش‌آموز..."
              className="rounded-[20px] min-h-[90px] text-xs border-border/60 bg-background/50 leading-relaxed"
            />
          </div>
        </div>

        {/* Right Column: High-Res Interactive Student Paper Viewer (5 cols on desktop) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-[28px] bg-card border border-border/70 shadow-xs overflow-hidden flex flex-col h-[760px]">
            {/* Viewer Toolbar */}
            <div className="p-3.5 bg-muted/40 border-b border-border/50 shrink-0 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0381fe]" />
                <span className="text-xs font-bold text-foreground">
                  نمای برگه دست‌نویس دانش‌آموز
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleZoomIn}
                  className="p-1.5 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                  title="بزرگنمایی"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-mono font-bold w-10 text-center">
                  {zoom}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomOut}
                  className="p-1.5 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                  title="کوچکنمایی"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate}
                  className="p-1.5 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                  title="چرخش ۹۰ درجه ساعتگرد"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  className="p-1.5 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                  title="بازنشانی وضعیت"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                {studentUploadedPaper && (
                  <button
                    type="button"
                    onClick={() => window.open(studentUploadedPaper, "_blank")}
                    className="p-1.5 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                    title="نمایش در تب جدید"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Canvas / Paper Viewport */}
            <div
              ref={viewerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="flex-1 bg-neutral-900 overflow-hidden relative select-none flex items-center justify-center cursor-grab active:cursor-grabbing"
            >
              {studentUploadedPaper ? (
                <div
                  style={{
                    transform: `translate(${panPosition.x}px, ${panPosition.y}px) scale(${
                      zoom / 100
                    }) rotate(${rotation}deg)`,
                    transformOrigin: "center center",
                    transition: isPanning ? "none" : "transform 0.15s ease-out",
                  }}
                  className="max-w-none pointer-events-none"
                >
                  <img
                    src={studentUploadedPaper}
                    alt="برگه دست‌نویس دانش‌آموز"
                    className="max-h-[650px] object-contain rounded-[16px] shadow-2xl"
                    draggable={false}
                  />
                </div>
              ) : (
                <div className="text-center p-8 space-y-3 text-neutral-400">
                  <FileText className="w-12 h-12 mx-auto opacity-40" />
                  <p className="text-xs font-medium">
                    برای این سوال برگه دست‌نویس تصویری آپلود نشده است.
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    پاسخ به صورت مستقیم از طریق محیط آزمون ثبت شده است.
                  </p>
                </div>
              )}
            </div>

            {/* Viewer Footer Tips */}
            <div className="p-3 bg-muted/40 border-t border-border/40 text-[10px] text-muted-foreground flex items-center justify-between shrink-0">
              <span>راهنما: با کلیک و درگ ماوس برگه را جابجا کنید.</span>
              <span className="font-mono">زاویه: {rotation}°</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
