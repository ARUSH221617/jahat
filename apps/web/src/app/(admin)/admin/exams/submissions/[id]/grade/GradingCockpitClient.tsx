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
  Maximize2,
  Minimize2,
  RefreshCw,
  Save,
  CheckCircle2,
  XCircle,
  FileCheck2,
  ArrowRight,
  HelpCircle,
  ExternalLink,
  Flame,
  Swords,
  Award,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  FileText,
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const viewerRef = useRef<HTMLDivElement>(null);

  const currentQuestion = submission.exam.questions[activeQuestionIndex];
  const currentAnswer = submission.answers.find((a) => a.questionId === currentQuestion?.id);

  // Find student uploaded paper url or in-app answer
  const studentUploadedPaper =
    currentAnswer?.uploadedFileUrl ||
    (currentAnswer?.answerText?.startsWith("http") ? currentAnswer?.answerText : null);

  // Compute live totals
  const totalScoreCalculated = Object.entries(grades).reduce(
    (sum, [_, g]) => sum + (Number(g.scoreAwarded) || 0),
    0
  );

  const maxTotalScore = submission.exam.questions.reduce(
    (sum, q) => sum + (q.score || 0),
    0
  );

  const isPassedCalculated = totalScoreCalculated >= submission.exam.passScore;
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
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12 text-right">
      {/* Top Cockpit Header Bar */}
      <div className="bg-card p-4 rounded-[24px] border border-border/60 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => router.push("/admin/exams/submissions")}
            className="rounded-[14px] h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="w-5 h-5" />
          </Button>

          <Avatar className="w-10 h-10 rounded-[14px] border border-border/60">
            <AvatarImage src={submission.user.avatar || undefined} />
            <AvatarFallback className="rounded-[14px] text-xs font-bold bg-[#0381fe]/10 text-[#0381fe]">
              {submission.user.name ? submission.user.name.charAt(0) : "U"}
            </AvatarFallback>
          </Avatar>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-foreground">
                کاکپیت تصحیح: {submission.user.name || "دانش‌آموز ناشناس"}
              </h1>
              <Badge variant="outline" className="font-mono text-[10px] rounded-[8px]">
                {submission.user.mobile}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {submission.exam.title} ({submission.exam.course?.product?.title || "دوره"})
            </p>
          </div>
        </div>

        {/* Live Metrics Header */}
        <div className="flex flex-wrap items-center gap-3 mr-auto md:mr-0">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/40 rounded-[16px] border border-border/40 text-xs">
            <span className="text-muted-foreground">جمع نمرات:</span>
            <span className="font-bold font-mono text-base text-[#0381fe]">
              {totalScoreCalculated}
            </span>
            <span className="text-muted-foreground font-mono">/ {maxTotalScore}</span>
          </div>

          <Badge
            variant="outline"
            className={`text-xs px-2.5 py-1 rounded-[12px] font-bold ${
              isPassedCalculated
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30"
            }`}
          >
            {isPassedCalculated ? "حدنصاب قبولی کسب شده" : "نرسیده به حدنصاب"}
          </Badge>

          {bossInfo && (
            <Badge
              variant="outline"
              className={`text-xs px-2.5 py-1 rounded-[12px] font-bold ${
                bossDefeatedCalculated
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  : "bg-muted text-muted-foreground border-border/50"
              }`}
            >
              <Swords className="w-3.5 h-3.5 ml-1 text-rose-500" />
              {bossDefeatedCalculated ? `${bossInfo.titleEn} شکست خورد!` : `Boss Active: ${bossInfo.titleEn}`}
            </Badge>
          )}

          <Button
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={() => handleSaveGrading(false)}
            className="rounded-[16px] text-xs h-9"
          >
            <Save className="w-3.5 h-3.5 ml-1 text-muted-foreground" />
            ذخیره پیش‌نویس
          </Button>

          <Button
            size="sm"
            disabled={submitting}
            onClick={() => handleSaveGrading(true)}
            className="rounded-[16px] bg-[#0381fe] hover:bg-[#0381fe]/90 text-white text-xs h-9 px-4 font-bold shadow-xs"
          >
            <FileCheck2 className="w-4 h-4 ml-1.5" />
            ثبت نهایی کارنامه
          </Button>
        </div>
      </div>

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left/Main Column: Questions Navigation & Grading Controls (7 cols on desktop) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Question Index Pills Carousel */}
          <div className="flex items-center gap-1.5 overflow-x-auto p-2 bg-card rounded-[20px] border border-border/60 scrollbar-none">
            {submission.exam.questions.map((q, idx) => {
              const currentG = grades[q.id];
              const isCurrent = idx === activeQuestionIndex;
              const hasScore = (currentG?.scoreAwarded || 0) > 0;

              return (
                <button
                  key={q.id}
                  onClick={() => setActiveQuestionIndex(idx)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[14px] text-xs font-mono font-bold transition-all shrink-0 ${
                    isCurrent
                      ? "bg-[#0381fe] text-white shadow-xs"
                      : hasScore
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                        : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <span>سوال {idx + 1}</span>
                  <span className="text-[10px] opacity-80">({currentG?.scoreAwarded ?? 0}/{q.score})</span>
                </button>
              );
            })}
          </div>

          {/* Current Question Grading Card */}
          {currentQuestion && (
            <Card className="rounded-[24px] border-border/60 shadow-xs">
              <CardHeader className="pb-3 border-b border-border/40">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-[10px] bg-[#0381fe]/10 text-[#0381fe] text-xs font-bold font-mono flex items-center justify-center">
                      {activeQuestionIndex + 1}
                    </span>
                    <CardTitle className="text-sm font-bold text-foreground">
                      بررسی سوال و ثبت نمره
                    </CardTitle>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[11px] rounded-[8px]">
                      بارم: {currentQuestion.score} نمره
                    </Badge>
                    <Badge variant="outline" className="text-[11px] rounded-[8px] text-rose-500 font-mono">
                      {currentQuestion.damagePoints} HP
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {/* Question Statement */}
                <div className="p-3.5 bg-muted/20 rounded-[18px] border border-border/40 space-y-2">
                  <p className="text-xs font-semibold text-foreground leading-relaxed">
                    {currentQuestion.questionText}
                  </p>
                  {currentQuestion.mediaUrl && (
                    <div className="pt-2">
                      <img
                        src={currentQuestion.mediaUrl}
                        alt="Question media"
                        className="max-h-48 rounded-[12px] border border-border/50 object-contain mx-auto"
                      />
                    </div>
                  )}
                </div>

                {/* Rubric Guide Box */}
                {currentQuestion.rubric && (
                  <div className="p-3 bg-amber-500/5 rounded-[16px] border border-amber-500/20 space-y-1">
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                      <HelpCircle className="w-3.5 h-3.5" />
                      راهنمای بارم‌بندی و کلید تصحیح (Rubric Guide):
                    </span>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {currentQuestion.rubric}
                    </p>
                  </div>
                )}

                {/* Student's Textual / In-App Answer */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                    پاسخ متنی / گزینه‌ای ارسال شده توسط دانش‌آموز:
                  </span>
                  <div className="p-3 bg-muted/40 rounded-[16px] border border-border/50 text-xs font-mono min-h-[48px] flex items-center">
                    {currentAnswer?.selectedOption ? (
                      <span className="font-bold text-[#0381fe]">
                        گزینه انتخابی: {currentAnswer.selectedOption}
                        {currentQuestion.correctAnswer && ` (پاسخ صحیح: ${currentQuestion.correctAnswer})`}
                      </span>
                    ) : currentAnswer?.answerText ? (
                      <span className="whitespace-pre-wrap">{currentAnswer.answerText}</span>
                    ) : (
                      <span className="text-muted-foreground italic">
                        پاسخ متنی ثبت نشده (برگه دست‌نویس ارسال شده را در پنل مقابل بررسی کنید)
                      </span>
                    )}
                  </div>
                </div>

                {/* Scoring Input and Quick Actions */}
                <div className="p-4 bg-muted/20 rounded-[20px] border border-border/50 space-y-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-foreground">
                        نمره اختصاص یافته به این سوال (از {currentQuestion.score}):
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
                          className="w-24 h-10 rounded-[12px] text-sm font-bold font-mono text-center"
                        />
                        <span className="text-xs text-muted-foreground">نمره</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuickGrade(currentQuestion.id, true, currentQuestion.score)}
                        className="rounded-[12px] text-xs gap-1 hover:border-emerald-500 hover:text-emerald-600 bg-card"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        نمره کامل ({currentQuestion.score})
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuickGrade(currentQuestion.id, false, currentQuestion.score)}
                        className="rounded-[12px] text-xs gap-1 hover:border-rose-500 hover:text-rose-600 bg-card"
                      >
                        <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        صفر
                      </Button>
                    </div>
                  </div>

                  {/* Instructor Feedback Note per question */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] font-bold text-muted-foreground">
                      یادداشت و فیدبک مصحح برای این سوال (جهت نمایش به دانش‌آموز):
                    </label>
                    <Textarea
                      value={grades[currentQuestion.id]?.instructorNote || ""}
                      onChange={(e) => handleNoteChange(currentQuestion.id, e.target.value)}
                      placeholder="مثال: در محاسبه مخرج کسر اشتباه محاسباتی رخ داده است..."
                      className="rounded-[14px] min-h-[60px] text-xs"
                    />
                  </div>
                </div>

                {/* Bottom Question Nav Arrows */}
                <div className="flex items-center justify-between pt-2 border-t border-border/40">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={activeQuestionIndex === 0}
                    onClick={() => setActiveQuestionIndex((i) => Math.max(0, i - 1))}
                    className="rounded-[12px] text-xs gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                    سوال قبلی
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={activeQuestionIndex === submission.exam.questions.length - 1}
                    onClick={() =>
                      setActiveQuestionIndex((i) =>
                        Math.min(submission.exam.questions.length - 1, i + 1)
                      )
                    }
                    className="rounded-[12px] text-xs gap-1"
                  >
                    سوال بعدی
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* General Overall Feedback */}
          <Card className="rounded-[24px] border-border/60 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-bold text-foreground">
                بازخورد و تحلیل کلی آزمون (Overall Feedback)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={generalFeedback}
                onChange={(e) => setGeneralFeedback(e.target.value)}
                placeholder="تحلیل نقاط قوت، مباحث نیازمند تمرین بیشتر و توصیه‌های آموزشی برای دانش‌آموز..."
                className="rounded-[16px] min-h-[90px] text-xs"
              />
            </CardContent>
          </Card>
        </div>

        {/* Right Column: High-Res Interactive Student Paper Viewer (5 cols on desktop) */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="rounded-[24px] border-border/60 shadow-xs overflow-hidden flex flex-col h-[760px]">
            {/* Viewer Toolbar */}
            <CardHeader className="p-3 bg-muted/40 border-b border-border/50 shrink-0 flex flex-row items-center justify-between space-y-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0381fe]" />
                <span className="text-xs font-bold text-foreground">
                  نمای برگه دست‌نویس دانش‌آموز
                </span>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleZoomIn}
                  className="h-8 w-8 rounded-[10px]"
                  title="بزرگنمایی"
                >
                  <ZoomIn className="w-4 h-4" />
                </Button>
                <span className="text-[10px] font-mono font-bold w-10 text-center">
                  {zoom}%
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleZoomOut}
                  className="h-8 w-8 rounded-[10px]"
                  title="کوچکنمایی"
                >
                  <ZoomOut className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleRotate}
                  className="h-8 w-8 rounded-[10px]"
                  title="چرخش ۹۰ درجه ساعتگرد"
                >
                  <RotateCw className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleResetView}
                  className="h-8 w-8 rounded-[10px]"
                  title="بازنشانی وضعیت"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </Button>
                {studentUploadedPaper && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => window.open(studentUploadedPaper, "_blank")}
                    className="h-8 w-8 rounded-[10px]"
                    title="نمایش در تب جدید"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </CardHeader>

            {/* Interactive Canvas / Paper Viewport */}
            <div
              ref={viewerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className={`flex-1 bg-neutral-900 overflow-hidden relative select-none flex items-center justify-center cursor-grab active:cursor-grabbing`}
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
                    alt="برگه دانش‌آموز"
                    className="max-h-[650px] object-contain rounded shadow-2xl"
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
            <div className="p-2.5 bg-muted/40 border-t border-border/40 text-[10px] text-muted-foreground flex items-center justify-between shrink-0">
              <span>راهنما: با کلیک و درگ ماوس برگه را جابجا کنید.</span>
              <span className="font-mono">زاویه: {rotation}°</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
