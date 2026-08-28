"use client";

import React, { useState } from "react";
import {
  HelpCircle,
  Plus,
  Edit2,
  Trash2,
  Play,
  CheckCircle2,
  XCircle,
  Eye,
  Award,
  Sparkles,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Textarea } from "@/components/ui/admin/textarea";
import { Badge } from "@/components/ui/admin/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/admin/radio-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/admin/dialog";
import { toast } from "sonner";

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface QuizItem {
  id: string;
  timestampSec: number;
  question: string;
  type: string;
  options: any; // QuizOption[] or JSON
  explanation?: string | null;
  xpReward: number;
  _count?: {
    answers: number;
  };
}

interface QuizManagerProps {
  lessonId: string;
  duration: number;
  currentTime: number;
  quizzes: QuizItem[];
  onSeek: (seconds: number) => void;
  onRefresh: () => void;
  createModalOpen: boolean;
  setCreateModalOpen: (open: boolean) => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function QuizManager({
  lessonId,
  duration,
  currentTime,
  quizzes,
  onSeek,
  onRefresh,
  createModalOpen,
  setCreateModalOpen,
}: QuizManagerProps) {
  const [editingQuiz, setEditingQuiz] = useState<QuizItem | null>(null);
  const [timestampSec, setTimestampSec] = useState<number>(0);
  const [question, setQuestion] = useState("");
  const [type, setType] = useState<"MULTIPLE_CHOICE" | "TRUE_FALSE">("MULTIPLE_CHOICE");
  const [options, setOptions] = useState<QuizOption[]>([
    { id: "opt_1", text: "", isCorrect: true },
    { id: "opt_2", text: "", isCorrect: false },
    { id: "opt_3", text: "", isCorrect: false },
    { id: "opt_4", text: "", isCorrect: false },
  ]);
  const [explanation, setExplanation] = useState("");
  const [xpReward, setXpReward] = useState<number>(15);
  const [loading, setLoading] = useState(false);

  // Student Preview Modal
  const [previewQuiz, setPreviewQuiz] = useState<QuizItem | null>(null);
  const [selectedPreviewOpt, setSelectedPreviewOpt] = useState<string | null>(null);
  const [previewSubmitted, setPreviewSubmitted] = useState(false);

  const openCreateDialog = () => {
    setEditingQuiz(null);
    setTimestampSec(Math.floor(currentTime));
    setQuestion("");
    setType("MULTIPLE_CHOICE");
    setOptions([
      { id: "opt_1", text: "", isCorrect: true },
      { id: "opt_2", text: "", isCorrect: false },
      { id: "opt_3", text: "", isCorrect: false },
      { id: "opt_4", text: "", isCorrect: false },
    ]);
    setExplanation("");
    setXpReward(15);
    setCreateModalOpen(true);
  };

  const openEditDialog = (quiz: QuizItem) => {
    setEditingQuiz(quiz);
    setTimestampSec(quiz.timestampSec);
    setQuestion(quiz.question);
    setType(quiz.type === "TRUE_FALSE" ? "TRUE_FALSE" : "MULTIPLE_CHOICE");

    const parsedOptions: QuizOption[] = Array.isArray(quiz.options)
      ? quiz.options
      : typeof quiz.options === "string"
      ? JSON.parse(quiz.options)
      : [];

    setOptions(
      parsedOptions.length > 0
        ? parsedOptions
        : [
            { id: "opt_1", text: "", isCorrect: true },
            { id: "opt_2", text: "", isCorrect: false },
          ]
    );
    setExplanation(quiz.explanation || "");
    setXpReward(quiz.xpReward || 15);
    setCreateModalOpen(true);
  };

  const handleOptionTextChange = (idx: number, text: string) => {
    setOptions((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], text };
      return next;
    });
  };

  const handleSetCorrectOption = (idx: number) => {
    setOptions((prev) =>
      prev.map((opt, i) => ({
        ...opt,
        isCorrect: i === idx,
      }))
    );
  };

  const handleAddOption = () => {
    if (options.length >= 6) return;
    setOptions((prev) => [
      ...prev,
      { id: `opt_${Date.now()}`, text: "", isCorrect: false },
    ]);
  };

  const handleRemoveOption = (idx: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      // If we removed the correct one, make the first one correct
      if (!next.some((o) => o.isCorrect) && next.length > 0) {
        next[0].isCorrect = true;
      }
      return next;
    });
  };

  const handleTypeChange = (newType: "MULTIPLE_CHOICE" | "TRUE_FALSE") => {
    setType(newType);
    if (newType === "TRUE_FALSE") {
      setOptions([
        { id: "opt_true", text: "درست (صحیح)", isCorrect: true },
        { id: "opt_false", text: "نادرست (غلط)", isCorrect: false },
      ]);
    } else if (options.length === 2 && options[0].id === "opt_true") {
      setOptions([
        { id: "opt_1", text: "", isCorrect: true },
        { id: "opt_2", text: "", isCorrect: false },
        { id: "opt_3", text: "", isCorrect: false },
        { id: "opt_4", text: "", isCorrect: false },
      ]);
    }
  };

  const handleSave = async () => {
    if (!question.trim()) {
      toast.error("لطفاً صورت سؤال را وارد کنید");
      return;
    }

    const filledOptions = options.filter((o) => o.text.trim().length > 0);
    if (filledOptions.length < 2) {
      toast.error("حداقل دو گزینه باید تکمیل شوند");
      return;
    }

    if (!filledOptions.some((o) => o.isCorrect)) {
      toast.error("حتماً یک گزینه صحیح مشخص کنید");
      return;
    }

    try {
      setLoading(true);
      const action = editingQuiz ? "update-quiz" : "create-quiz";
      const payload = {
        action,
        quizId: editingQuiz?.id,
        timestampSec,
        question: question.trim(),
        type,
        options: filledOptions,
        explanation: explanation.trim() || null,
        xpReward,
      };

      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "خطا در ذخیره آزمونک");
      }

      toast.success(editingQuiz ? "آزمونک ویرایش شد" : "آزمونک جدید افزوده شد");
      setCreateModalOpen(false);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "خطا در برقراری ارتباط");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (quizId: string) => {
    if (!confirm("آیا از حذف این آزمونک ویدیویی مطمئن هستید؟")) return;

    try {
      setLoading(true);
      const res = await fetch(`/api/admin/lessons/${lessonId}/interactive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-quiz", quizId }),
      });

      if (!res.ok) throw new Error("خطا در حذف آزمونک");

      toast.success("آزمونک حذف شد");
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || "خطا در حذف");
    } finally {
      setLoading(false);
    }
  };

  const openStudentPreview = (quiz: QuizItem) => {
    setPreviewQuiz(quiz);
    setSelectedPreviewOpt(null);
    setPreviewSubmitted(false);
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-cyan-500" />
            آزمونک‌های درون ویدیو (In-Video Quizzes)
          </h3>
          <p className="text-xs text-muted-foreground">
            توقف خودکار ویدیو در ثانیه مشخص و نمایش کوئیز تستی برای تثبیت یادگیری و اهدای XP
          </p>
        </div>

        <Button size="sm" onClick={openCreateDialog} className="text-xs h-8 gap-1.5 bg-[#219ebc] hover:bg-[#1a8da9] text-white">
          <Plus className="w-3.5 h-3.5" />
          افزودن آزمونک
        </Button>
      </div>

      {/* Quizzes List */}
      {quizzes.length === 0 ? (
        <div className="border border-dashed rounded-xl p-8 text-center space-y-2 bg-muted/20">
          <HelpCircle className="w-8 h-8 text-muted-foreground/40 mx-auto" />
          <p className="text-xs font-semibold text-muted-foreground">
            هنوز آزمونکی برای این ویدیو طراحی نشده است.
          </p>
          <p className="text-[11px] text-muted-foreground/80 max-w-sm mx-auto">
            آزمونک‌های تعاملی وسط ویدیو مانع از حواس‌پرتی دانش‌آموز شده و نرخ تکمیل دوره را به شدت بالا می‌برند.
          </p>
          <Button size="sm" variant="outline" onClick={openCreateDialog} className="text-xs mt-2">
            افزودن اولین آزمونک
          </Button>
        </div>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {quizzes.map((quiz, idx) => {
            const isCurrent = Math.abs(currentTime - quiz.timestampSec) < 3;
            const parsedOpts: QuizOption[] = Array.isArray(quiz.options)
              ? quiz.options
              : typeof quiz.options === "string"
              ? JSON.parse(quiz.options)
              : [];

            return (
              <div
                key={quiz.id}
                className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  isCurrent
                    ? "bg-cyan-500/10 border-cyan-500/50 shadow-xs"
                    : "bg-card hover:bg-muted/40 border-border"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold truncate">{quiz.question}</h4>
                      <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30">
                        <Sparkles className="w-2.5 h-2.5 ml-0.5" />
                        {quiz.xpReward} XP
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                      <span className="font-mono text-cyan-600 dark:text-cyan-400 font-medium">
                        ثانیه: {formatTime(quiz.timestampSec)}
                      </span>
                      <span>•</span>
                      <span>{parsedOpts.length} گزینه</span>
                      {quiz._count?.answers !== undefined && (
                        <>
                          <span>•</span>
                          <span>{quiz._count.answers} پاسخ ثبت شده</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openStudentPreview(quiz)}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1"
                    title="پیش‌نمایش دید دانش‌آموز"
                  >
                    <Eye className="w-3 h-3" />
                    پیش‌نمایش
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onSeek(quiz.timestampSec)}
                    className="h-7 px-2 text-xs text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 gap-1"
                    title="پرش به زمان کوئیز"
                  >
                    <Play className="w-3 h-3" />
                    پرش
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEditDialog(quiz)}
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(quiz.id)}
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiz Editor Modal */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-cyan-500" />
              {editingQuiz ? "ویرایش آزمونک ویدیویی" : "طراحی آزمونک ویدیویی جدید"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Timestamp & XP Row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">لحظه توقف ویدیو</Label>
                  <button
                    type="button"
                    onClick={() => setTimestampSec(Math.floor(currentTime))}
                    className="text-[10px] text-primary hover:underline"
                  >
                    زمان فعلی ({formatTime(currentTime)})
                  </button>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={duration}
                  value={timestampSec}
                  onChange={(e) => setTimestampSec(parseInt(e.target.value, 10) || 0)}
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">پاداش XP پاسخ صحیح</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={xpReward}
                  onChange={(e) => setXpReward(parseInt(e.target.value, 10) || 10)}
                  className="text-xs font-mono"
                />
              </div>
            </div>

            {/* Type selector */}
            <div className="space-y-1.5">
              <Label className="text-xs">نوع سؤال</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={type === "MULTIPLE_CHOICE" ? "default" : "outline"}
                  onClick={() => handleTypeChange("MULTIPLE_CHOICE")}
                  className="text-xs h-8"
                >
                  چهار گزینه‌ای / چند گزینه‌ای
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={type === "TRUE_FALSE" ? "default" : "outline"}
                  onClick={() => handleTypeChange("TRUE_FALSE")}
                  className="text-xs h-8"
                >
                  صحیح / غلط (دو گزینه‌ای)
                </Button>
              </div>
            </div>

            {/* Question Text */}
            <div className="space-y-1.5">
              <Label className="text-xs">صورت سؤال</Label>
              <Textarea
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="مثلاً: خروجی قطعه کد نمایش داده شده چیست؟"
                className="text-xs"
              />
            </div>

            {/* Options List */}
            <div className="space-y-2 border rounded-xl p-3 bg-muted/20">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold">گزینه‌ها و انتخاب پاسخ صحیح</Label>
                {type === "MULTIPLE_CHOICE" && options.length < 6 && (
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="text-[11px] text-primary hover:underline font-bold"
                  >
                    + افزودن گزینه
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {options.map((opt, idx) => (
                  <div key={opt.id || idx} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSetCorrectOption(idx)}
                      className={`w-6 h-6 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                        opt.isCorrect
                          ? "bg-emerald-500 border-emerald-600 text-white"
                          : "border-muted-foreground/40 hover:border-emerald-500 text-transparent"
                      }`}
                      title={opt.isCorrect ? "گزینه صحیح" : "انتخاب به عنوان گزینه صحیح"}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>

                    <Input
                      value={opt.text}
                      disabled={type === "TRUE_FALSE"}
                      onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                      placeholder={`متن گزینه ${idx + 1}`}
                      className={`text-xs ${opt.isCorrect ? "border-emerald-500/50 bg-emerald-500/5" : ""}`}
                    />

                    {type === "MULTIPLE_CHOICE" && options.length > 2 && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => handleRemoveOption(idx)}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Explanation */}
            <div className="space-y-1.5">
              <Label className="text-xs">توضیح تشریحی / نکته آموزشی (اختیاری)</Label>
              <Textarea
                rows={2}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="توضیحی که پس از پاسخ به دانش‌آموز نمایش داده می‌شود..."
                className="text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCreateModalOpen(false)}
              disabled={loading}
              className="text-xs"
            >
              انصراف
            </Button>
            <Button size="sm" onClick={handleSave} disabled={loading} className="text-xs">
              {loading ? "در حال ذخیره..." : "ذخیره آزمونک"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Student View Interactive Preview Modal */}
      {previewQuiz && (
        <Dialog open={!!previewQuiz} onOpenChange={() => setPreviewQuiz(null)}>
          <DialogContent className="sm:max-w-md bg-slate-950 text-slate-100 border-slate-800 shadow-2xl">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="text-sm font-bold flex items-center gap-2 text-cyan-400">
                  <HelpCircle className="w-4 h-4" />
                  آزمونک تعاملی وسط ویدیو (دید دانش‌آموز)
                </DialogTitle>
                <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-xs">
                  +{previewQuiz.xpReward} XP
                </Badge>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-3">
              <p className="text-sm font-extrabold text-white leading-relaxed">
                {previewQuiz.question}
              </p>

              <div className="space-y-2">
                {((Array.isArray(previewQuiz.options)
                  ? previewQuiz.options
                  : typeof previewQuiz.options === "string"
                  ? JSON.parse(previewQuiz.options)
                  : []) as QuizOption[]).map((opt) => {
                  const isSelected = selectedPreviewOpt === opt.id;
                  const isCorrect = opt.isCorrect;

                  let optClass = "border-slate-800 bg-slate-900/80 hover:bg-slate-900 text-slate-200";

                  if (previewSubmitted) {
                    if (isCorrect) {
                      optClass = "border-emerald-500 bg-emerald-950/60 text-emerald-200";
                    } else if (isSelected && !isCorrect) {
                      optClass = "border-rose-500 bg-rose-950/60 text-rose-200";
                    }
                  } else if (isSelected) {
                    optClass = "border-cyan-500 bg-cyan-950/40 text-cyan-200 ring-1 ring-cyan-500";
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={previewSubmitted}
                      onClick={() => setSelectedPreviewOpt(opt.id)}
                      className={`w-full p-3 rounded-xl border text-xs font-bold text-right transition-all flex items-center justify-between gap-2 ${optClass}`}
                    >
                      <span>{opt.text}</span>
                      {previewSubmitted && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      {previewSubmitted && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {previewSubmitted && previewQuiz.explanation && (
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 space-y-1">
                  <span className="font-bold text-cyan-400 block">توضیح پاسخ:</span>
                  <p>{previewQuiz.explanation}</p>
                </div>
              )}
            </div>

            <DialogFooter>
              {!previewSubmitted ? (
                <Button
                  size="sm"
                  disabled={!selectedPreviewOpt}
                  onClick={() => setPreviewSubmitted(true)}
                  className="w-full bg-[#219ebc] hover:bg-[#1a8da9] text-white text-xs font-bold"
                >
                  ثبت پاسخ و بررسی نتیجه
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPreviewQuiz(null)}
                  className="w-full text-xs border-slate-700 hover:bg-slate-900 text-slate-200"
                >
                  ادامه تماشای ویدیو
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
