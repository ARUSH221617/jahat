"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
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
import { Swords, Plus, Save, ArrowRight, Clock, Award, Sparkles, AlertCircle } from "lucide-react";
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
    <form onSubmit={handleSubmit} className="space-y-6 max-w-5xl mx-auto pb-16 text-right">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card p-5 rounded-[24px] border border-border/60 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => router.push("/admin/exams")}
            className="rounded-[14px] h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-foreground">
              {isEditing ? `ویرایش آزمون: ${title || initialData?.title}` : "طراحی و ایجاد آزمون جدید"}
            </h1>
            <p className="text-xs text-muted-foreground">
              تنظیم مشخصات آزمون، مکانیزم باس‌بتل گیمیفیکیشن، و طراحی بانک سوالات
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mr-auto sm:mr-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/admin/exams")}
            className="rounded-[16px] text-xs h-9"
          >
            انصراف
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="rounded-[16px] bg-[#0381fe] hover:bg-[#0381fe]/90 text-white text-xs h-9 px-5 gap-2"
          >
            <Save className="w-4 h-4" />
            {loading ? "در حال ذخیره..." : isEditing ? "ذخیره تغییرات" : "ایجاد و انتشار آزمون"}
          </Button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Form Details & Questions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Exam Info */}
          <Card className="rounded-[24px] border-border/60 shadow-xs">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-bold text-foreground">مشخصات پایه آزمون</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                عنوان، توضیحات و دوره مرتبط را وارد کنید.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  دوره آموزشی مرتبط <span className="text-destructive">*</span>
                </Label>
                <Select value={courseId} onValueChange={setCourseId}>
                  <SelectTrigger className="rounded-[14px] h-10 text-xs">
                    <SelectValue placeholder="دوره را انتخاب کنید" />
                  </SelectTrigger>
                  <SelectContent className="rounded-[16px]">
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id} className="text-xs">
                        {course.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  عنوان آزمون <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: کوییز فصل دوم - مبحث ماتریس‌ها و دترمینان"
                  className="rounded-[14px] text-xs h-10"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">توضیحات و راهنمای دانش‌آموز (اختیاری)</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="دستورالعمل آزمون، نکات مهم و ابزارهای مجاز در حین پاسخگویی..."
                  className="rounded-[16px] min-h-[80px] text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground">نوع آزمون</Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="rounded-[14px] h-10 text-xs">
                      <SelectValue placeholder="نوع آزمون" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[16px]">
                      {EXAM_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value} className="text-xs">
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground">سطح دشواری</Label>
                  <Select value={difficulty} onValueChange={setDifficulty} disabled={isRandomDiff}>
                    <SelectTrigger className="rounded-[14px] h-10 text-xs">
                      <SelectValue placeholder="دشواری" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[16px]">
                      {EXAM_DIFFICULTIES.map((d) => (
                        <SelectItem key={d.value} value={d.value} className="text-xs">
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-[16px] border border-border/40">
                <div>
                  <Label htmlFor="random-diff-switch" className="text-xs font-bold text-foreground cursor-pointer">
                    سطح دشواری پویا و تصادفی (Adaptive / Random Difficulty)
                  </Label>
                  <p className="text-[10px] text-muted-foreground">
                    تولید چالش متغیر برای هر دانش‌آموز بر اساس تاریخچه پاسخ‌دهی
                  </p>
                </div>
                <Switch
                  id="random-diff-switch"
                  checked={isRandomDiff}
                  onCheckedChange={setIsRandomDiff}
                />
              </div>
            </CardContent>
          </Card>

          {/* Boss Battle Configuration */}
          <Card className="rounded-[24px] border-border/60 shadow-xs">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-[12px] bg-rose-500/10 text-rose-500">
                  <Swords className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold text-foreground">
                    پیکربندی باس‌بتل گیمیفیکیشن (Boss Battle)
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    غول مبارزه‌ای اختصاص‌یافته به این آزمون یا انتخاب رندوم برای ایجاد هیجان دانش‌آموز
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <BossCatalogSelector
                selectedBoss={bossType}
                onSelectBoss={setBossType}
                isRandomBoss={isRandomBoss}
                onToggleRandomBoss={setIsRandomBoss}
              />
            </CardContent>
          </Card>

          {/* Questions Builder Section */}
          <Card className="rounded-[24px] border-border/60 shadow-xs">
            <CardHeader className="pb-4 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-foreground">بانک سوالات و بارم‌بندی</CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  سوالات تستی، تشریحی و آپلود برگه دست‌نویس با قابلیت جابجایی ترتیبی (Drag & Drop)
                </CardDescription>
              </div>

              <Button
                type="button"
                onClick={handleOpenAddQuestion}
                size="sm"
                className="rounded-[14px] bg-[#0381fe] hover:bg-[#0381fe]/90 text-white text-xs gap-1.5 h-8 px-3"
              >
                <Plus className="w-4 h-4" />
                افزودن سوال جدید
              </Button>
            </CardHeader>
            <CardContent>
              <QuestionListBuilder
                questions={questions}
                onChange={setQuestions}
                onEditQuestion={handleEditQuestion}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right Column (1 Col): Live Metrics & Numerical Settings */}
        <div className="space-y-6">
          <Card className="rounded-[24px] border-border/60 shadow-xs sticky top-20">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-foreground">تنظیمات نمره و پاداش</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                  مدت زمان آزمون (دقیقه)
                </Label>
                <Input
                  type="number"
                  min="1"
                  value={durationMin}
                  onChange={(e) => setDurationMin(parseInt(e.target.value) || 1)}
                  className="rounded-[14px] text-xs font-mono h-10"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-muted-foreground" />
                  حدنصاب قبولی / شکست غول (درصد یا نمره)
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={passScore}
                  onChange={(e) => setPassScore(parseFloat(e.target.value) || 0)}
                  className="rounded-[14px] text-xs font-mono h-10"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  امتیاز تجربه (XP Reward)
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={xpReward}
                  onChange={(e) => setXpReward(parseInt(e.target.value) || 0)}
                  className="rounded-[14px] text-xs font-mono h-10"
                />
              </div>

              <div className="pt-4 border-t border-border/50 space-y-3">
                <h4 className="text-xs font-bold text-muted-foreground">خلاصه وضعیت بانک سوالات</h4>

                <div className="p-3 bg-muted/40 rounded-[16px] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">تعداد کل سوالات:</span>
                    <span className="font-bold font-mono text-foreground">{questions.length} سوال</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">مجموع بارم سوالات:</span>
                    <span className="font-bold font-mono text-[#0381fe]">{totalPossibleScore} نمره</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">مجموع ضربه به باس (Damage):</span>
                    <span className="font-bold font-mono text-rose-500">{totalBossDamage} HP</span>
                  </div>
                </div>

                {questions.length === 0 && (
                  <div className="flex items-start gap-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-[14px] text-[11px] text-amber-700 dark:text-amber-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>آزمون بدون سوال قابل برگزاری نخواهد بود.</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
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
