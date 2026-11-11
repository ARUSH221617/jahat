"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Label } from "@/components/ui/admin/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Switch } from "@/components/ui/admin/switch";
import { BossCatalogSelector } from "./BossCatalogSelector";
import { QuestionListBuilder } from "./QuestionListBuilder";
import { QuestionEditorModal, QuestionFormData } from "./QuestionEditorModal";
import { EXAM_TYPES, EXAM_DIFFICULTIES, PredefinedBossType } from "@/lib/constants/bosses";
import {
  Swords,
  Plus,
  Save,
  ArrowRight,
  Clock,
  Award,
  Sparkles,
  AlertCircle,
  FileQuestion,
  BookOpen,
  HelpCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

interface CourseOption {
  id: string;
  title: string;
}

interface ExamFormProps {
  initialData?: any;
  courses: CourseOption[];
  isEditing?: boolean;
}

export function ExamForm({ initialData, courses, isEditing = false }: ExamFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Form State
  const [courseId, setCourseId] = useState<string>(initialData?.courseId || (courses[0]?.id || ""));
  const [title, setTitle] = useState<string>(initialData?.title || "");
  const [description, setDescription] = useState<string>(initialData?.description || "");
  const [type, setType] = useState<string>(initialData?.type || "CHAPTER_EXAM");
  const [difficulty, setDifficulty] = useState<string>(initialData?.difficulty || "MEDIUM");
  const [isRandomDiff, setIsRandomDiff] = useState<boolean>(initialData?.isRandomDiff || false);
  const [bossType, setBossType] = useState<PredefinedBossType | null>(initialData?.bossType || null);
  const [isRandomBoss, setIsRandomBoss] = useState<boolean>(initialData?.isRandomBoss || false);
  const [durationMin, setDurationMin] = useState<number>(initialData?.durationMin ?? 30);
  const [passScore, setPassScore] = useState<number>(initialData?.passScore ?? 50);
  const [xpReward, setXpReward] = useState<number>(initialData?.xpReward ?? 100);

  // Questions state
  const [questions, setQuestions] = useState<QuestionFormData[]>(() => {
    if (initialData?.questions && Array.isArray(initialData.questions)) {
      return initialData.questions.map((q: any, idx: number) => ({
        id: q.id,
        questionText: q.questionText,
        mediaUrl: q.mediaUrl,
        type: q.type,
        submissionType: q.submissionType,
        options: q.options,
        correctAnswer: q.correctAnswer,
        rubric: q.rubric,
        score: q.score,
        damagePoints: q.damagePoints,
        order: q.order !== undefined ? q.order : idx,
      }));
    }
    return [];
  });

  // Modal State for questions
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<{
    data: QuestionFormData | null;
    index: number;
  }>({ data: null, index: -1 });

  const handleOpenAddQuestion = () => {
    setEditingQuestion({ data: null, index: -1 });
    setIsModalOpen(true);
  };

  const handleEditQuestion = (q: QuestionFormData, index: number) => {
    setEditingQuestion({ data: q, index });
    setIsModalOpen(true);
  };

  const handleSaveQuestion = (qData: QuestionFormData) => {
    if (editingQuestion.index >= 0) {
      // Editing existing question
      const updated = [...questions];
      updated[editingQuestion.index] = {
        ...qData,
        order: editingQuestion.index,
      };
      setQuestions(updated);
    } else {
      // Adding new question
      setQuestions([...questions, { ...qData, order: questions.length }]);
    }
  };

  const totalPossibleScore = questions.reduce((sum, q) => sum + (q.score || 0), 0);
  const totalBossDamage = questions.reduce((sum, q) => sum + (q.damagePoints || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("لطفاً عنوان آزمون را وارد کنید");
      return;
    }
    if (!courseId) {
      toast.error("لطفاً دوره آموزشی مرتبط را انتخاب کنید");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        courseId,
        title,
        description: description || null,
        type,
        difficulty,
        isRandomDiff,
        bossType: isRandomBoss ? null : bossType,
        isRandomBoss,
        durationMin,
        passScore,
        xpReward,
        questions,
      };

      const url = isEditing ? `/api/admin/exams/${initialData.id}` : "/api/admin/exams";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "عملیات با خطا مواجه شد");
      }

      toast.success(isEditing ? "آزمون با موفقیت ویرایش شد" : "آزمون با موفقیت ایجاد شد");
      router.push("/admin/exams");
      router.refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "خطا در برقراری ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-6xl mx-auto pb-16 text-right font-sans" dir="rtl">
      {/* Samsung One UI Header / Hero Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              <Link
                href="/admin/exams"
                className="hover:underline text-muted-foreground hover:text-[#0381fe] transition flex items-center gap-1"
              >
                <span>بانک آزمون‌ها</span>
              </Link>
              <span>•</span>
              <span>{isEditing ? "ویرایش آزمون" : "طراحی آزمون جدید"}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe] shrink-0">
                <FileQuestion className="w-7 h-7" />
              </div>
              <span>{isEditing ? `ویرایش آزمون: ${title || initialData?.title}` : "طراحی و ایجاد آزمون جدید"}</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              تنظیم مشخصات و بارم‌بندی، اتصال به دوره‌های آموزشی، مکانیزم باس‌بتل گیمیفیکیشن و بانک سوالات تستی و تشریحی.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => router.push("/admin/exams")}
              className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition"
            >
              انصراف و بازگشت
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{loading ? "در حال ذخیره..." : isEditing ? "ذخیره تغییرات آزمون" : "ایجاد و انتشار آزمون"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Form Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Form Details & Questions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Exam Info */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-7 shadow-xs space-y-5">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">مشخصات پایه آزمون</h2>
              <p className="text-xs text-muted-foreground">
                دوره آموزشی مرتبط، عنوان و راهنمای شرکت در آزمون را وارد نمایید.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#0381fe]" />
                  <span>دوره آموزشی مرتبط</span>
                  <span className="text-[#ff647c]">*</span>
                </Label>
                <Select value={courseId} onValueChange={setCourseId}>
                  <SelectTrigger className="rounded-[18px] h-11 text-xs border-border/70 bg-background/50">
                    <SelectValue placeholder="دوره آموزشی را انتخاب کنید" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[20px] max-h-72">
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id} className="text-xs font-medium">
                        {course.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <FileQuestion className="w-3.5 h-3.5 text-[#0381fe]" />
                  <span>عنوان آزمون</span>
                  <span className="text-[#ff647c]">*</span>
                </Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: کوییز فصل دوم - مبحث ماتریس‌ها و دترمینان"
                  className="rounded-[18px] text-xs h-11 border-border/70 bg-background/50 focus-visible:ring-2 focus-visible:ring-[#0381fe]/30"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-foreground">توضیحات و راهنمای شرکت در آزمون (اختیاری)</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="دستورالعمل آزمون، بارم‌بندی، نکات مهم و ابزارهای مجاز در حین آزمون..."
                  className="rounded-[20px] min-h-[90px] text-xs border-border/70 bg-background/50 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">نوع آزمون</Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="rounded-[18px] h-11 text-xs border-border/70 bg-background/50">
                      <SelectValue placeholder="نوع آزمون" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[20px]">
                      {EXAM_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value} className="text-xs font-medium">
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">سطح دشواری</Label>
                  <Select value={difficulty} onValueChange={setDifficulty} disabled={isRandomDiff}>
                    <SelectTrigger className="rounded-[18px] h-11 text-xs border-border/70 bg-background/50 disabled:opacity-60">
                      <SelectValue placeholder="دشواری" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[20px]">
                      {EXAM_DIFFICULTIES.map((d) => (
                        <SelectItem key={d.value} value={d.value} className="text-xs font-medium">
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-[20px] border border-border/50">
                <div className="space-y-0.5">
                  <Label htmlFor="random-diff-switch" className="text-xs font-bold text-foreground cursor-pointer">
                    سطح دشواری تطبیقی و پویا (Adaptive / Random Difficulty)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    تنظیم چالش هوشمند متغیر برای هر دانش‌آموز بر اساس پیشینه پاسخ‌دهی
                  </p>
                </div>
                <Switch
                  id="random-diff-switch"
                  checked={isRandomDiff}
                  onCheckedChange={setIsRandomDiff}
                />
              </div>
            </div>
          </div>

          {/* Boss Battle Configuration */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-[18px] bg-rose-500/10 text-rose-500 shadow-xs">
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  پیکربندی باس‌بتل گیمیفیکیشن (Boss Battle)
                </h2>
                <p className="text-xs text-muted-foreground">
                  غول مبارزه‌ای اختصاص‌یافته به این آزمون یا تخصیص تصادفی برای افزایش انگیزه دانش‌آموزان
                </p>
              </div>
            </div>

            <BossCatalogSelector
              selectedBoss={bossType}
              onSelectBoss={setBossType}
              isRandomBoss={isRandomBoss}
              onToggleRandomBoss={setIsRandomBoss}
            />
          </div>

          {/* Questions Builder Section */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/40">
              <div>
                <h2 className="text-base font-bold text-foreground">بانک سوالات و بارم‌بندی</h2>
                <p className="text-xs text-muted-foreground">
                  سوالات تستی، تشریحی و ارسال دست‌نویس با قابلیت مرتب‌سازی ترتیبی (Drag & Drop)
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenAddQuestion}
                className="px-5 py-2.5 rounded-[20px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن سوال جدید</span>
              </button>
            </div>

            <QuestionListBuilder
              questions={questions}
              onChange={setQuestions}
              onEditQuestion={handleEditQuestion}
            />
          </div>
        </div>

        {/* Right Column (1 Col): Live Metrics & Numerical Settings */}
        <div className="space-y-6">
          <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs sticky top-20 space-y-5">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-foreground">تنظیمات نمره و پاداش</h3>
              <p className="text-xs text-muted-foreground">حدنصاب قبولی و زمان‌بندی پاسخگویی</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0381fe]" />
                  <span>مدت زمان آزمون (دقیقه)</span>
                </Label>
                <Input
                  type="number"
                  min="1"
                  value={durationMin}
                  onChange={(e) => setDurationMin(parseInt(e.target.value) || 1)}
                  className="rounded-[16px] text-xs font-mono h-11 border-border/70 bg-background/50"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#00c9a7]" />
                  <span>حدنصاب قبولی / شکست غول (نمره)</span>
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={passScore}
                  onChange={(e) => setPassScore(parseFloat(e.target.value) || 0)}
                  className="rounded-[16px] text-xs font-mono h-11 border-border/70 bg-background/50"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#ffa100]" />
                  <span>امتیاز تجربه (XP Reward)</span>
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={xpReward}
                  onChange={(e) => setXpReward(parseInt(e.target.value) || 0)}
                  className="rounded-[16px] text-xs font-mono h-11 border-border/70 bg-background/50"
                />
              </div>

              <div className="pt-4 border-t border-border/50 space-y-3">
                <h4 className="text-xs font-bold text-muted-foreground">خلاصه وضعیت بانک سوالات</h4>

                <div className="p-4 bg-muted/40 rounded-[20px] space-y-2.5 text-xs border border-border/40">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-muted-foreground" />
                      تعداد کل سوالات:
                    </span>
                    <span className="font-bold font-mono text-foreground">{questions.length} سوال</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#0381fe]" />
                      مجموع بارم سوالات:
                    </span>
                    <span className="font-bold font-mono text-[#0381fe]">{totalPossibleScore} نمره</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-rose-500" />
                      مجموع ضربه به باس (Damage):
                    </span>
                    <span className="font-bold font-mono text-rose-500">{totalBossDamage} HP</span>
                  </div>
                </div>

                {questions.length === 0 && (
                  <div className="flex items-start gap-2.5 p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-[18px] text-[11px] text-amber-700 dark:text-amber-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>آزمون بدون سوال قابل برگزاری نخواهد بود. لطفاً حداقل یک سوال اضافه کنید.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal for Question add / edit */}
      <QuestionEditorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveQuestion}
        initialData={editingQuestion.data}
      />
    </form>
  );
}
