"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/admin/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Input } from "@/components/ui/admin/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/admin/alert-dialog";
import {
  MoreHorizontal,
  Edit,
  Trash2,
  FileCheck2,
  Swords,
  Plus,
  Clock,
  HelpCircle,
  Search,
  BookOpen,
  Sparkles,
  RefreshCw,
  LayoutGrid,
  List as ListIcon,
  Award,
  ChevronLeft,
  X,
  GraduationCap,
  Zap,
  Target,
  FileQuestion,
  ArrowUpRight,
} from "lucide-react";
import { BOSS_PRESETS, EXAM_TYPES, EXAM_DIFFICULTIES } from "@/lib/constants/bosses";
import { toast } from "sonner";

export interface ExamRowItem {
  id: string;
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string | null;
  title: string;
  description?: string | null;
  type: string;
  difficulty: string;
  isRandomDiff: boolean;
  bossType?: string | null;
  isRandomBoss: boolean;
  durationMin: number;
  passScore: number;
  xpReward: number;
  questionsCount: number;
  submissionsCount: number;
  createdAt: string;
}

export interface ExamStats {
  totalExams: number;
  bossBattlesCount: number;
  totalQuestions: number;
  totalSubmissions: number;
  pendingSubmissions: number;
  activeCoursesCount: number;
  totalCourses: number;
}

interface ExamsTableProps {
  initialData: ExamRowItem[];
  courses: { id: string; title: string }[];
  stats: ExamStats;
}

export function ExamsTable({ initialData, courses, stats }: ExamsTableProps) {
  const router = useRouter();
  const [data, setData] = useState<ExamRowItem[]>(initialData);
  const [search, setSearch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [examToDelete, setExamToDelete] = useState<ExamRowItem | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => {
      setIsRefreshing(false);
      toast.success("اطلاعات آزمون‌ها بروزرسانی شد");
    }, 600);
  };

  const handleDelete = async () => {
    if (!examToDelete) return;

    try {
      const res = await fetch(`/api/admin/exams/${examToDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("خطا در حذف آزمون");
      }
      setData((prev) => prev.filter((item) => item.id !== examToDelete.id));
      toast.success("آزمون با موفقیت حذف شد");
      setExamToDelete(null);
    } catch (err: any) {
      toast.error(err.message || "خطا در برقراری ارتباط با سرور");
    }
  };

  const filteredData = data.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.courseTitle.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    const matchesCourse = selectedCourse === "all" || item.courseId === selectedCourse;
    const matchesType = selectedType === "all" || item.type === selectedType;
    return matchesSearch && matchesCourse && matchesType;
  });

  const hasActiveFilters = search !== "" || selectedCourse !== "all" || selectedType !== "all";

  const clearFilters = () => {
    setSearch("");
    setSelectedCourse("all");
    setSelectedType("all");
  };

  return (
    <div className="space-y-8 text-right">
      {/* Samsung One UI Style Hero Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0381fe]/10 text-[#0381fe] text-[11px] font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Galaxy AI Experience • Samsung One UI</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              مدیریت آزمون‌ها و باس‌بتل‌های آموزشی
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              بانک آزمون‌های دوره‌ها، کوییزهای چندگزینه‌ای، نبرد باس‌بتل گیمیفیکیشن و میز تصحیح هوشمند برگه‌های دست‌نویس.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-3 rounded-[20px] bg-card hover:bg-muted text-muted-foreground transition border border-border/80 shadow-xs"
              title="بروزرسانی داده‌ها"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
            <Link href="/admin/exams/submissions">
              <button
                type="button"
                className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <FileCheck2 className="w-4 h-4 text-[#0381fe]" />
                <span>میز تصحیح و کارنامه‌ها</span>
                {stats.pendingSubmissions > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ffa100]/15 text-[#ffa100] text-[10px] font-extrabold">
                    {stats.pendingSubmissions}
                  </span>
                )}
              </button>
            </Link>
            <Link href="/admin/exams/new">
              <button
                type="button"
                className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>ایجاد آزمون جدید</span>
              </button>
            </Link>
          </div>
        </div>

        {/* Samsung Curved Status / Telemetry Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-border/50">
          {[
            {
              label: "کل آزمون‌های فعال",
              val: `${stats.totalExams} آزمون`,
              icon: GraduationCap,
              color: "text-[#0381fe]",
              sub: `${stats.bossBattlesCount} باس‌بتل گیمیفیکیشن`,
            },
            {
              label: "بانک سوالات طراحی‌شده",
              val: `${stats.totalQuestions} سوال`,
              icon: HelpCircle,
              color: "text-[#7122fa]",
              sub: "تستی، تشریحی و دست‌نویس",
            },
            {
              label: "پاسخنامه‌ها و کارنامه",
              val: `${stats.totalSubmissions} برگه`,
              icon: Award,
              color: "text-[#00c9a7]",
              sub: `${stats.pendingSubmissions} در انتظار تصحیح`,
            },
            {
              label: "دوره‌های تحت پوشش",
              val: `${stats.activeCoursesCount} دوره`,
              icon: BookOpen,
              color: "text-[#ff647c]",
              sub: `از مجموع ${stats.totalCourses} دوره آموزشی`,
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={i}
                className="p-4 rounded-[22px] bg-background border border-border/50 space-y-1 shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${item.color}`} />
                  <span className="text-[11px] text-muted-foreground font-medium">{item.label}</span>
                </div>
                <div className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                  {item.val}
                </div>
                <span className="text-[10px] text-muted-foreground block truncate">{item.sub}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Filter & Toolbar in One UI Style */}
      <div className="rounded-[28px] bg-card border border-border/70 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[240px] flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در عنوان آزمون، دوره یا راهنما..."
              className="pr-10 h-11 text-xs rounded-[18px] border-border/70 bg-background/50 focus-visible:ring-2 focus-visible:ring-[#0381fe]/30"
            />
          </div>

          <div className="w-full sm:w-[200px]">
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger className="h-11 text-xs rounded-[18px] border-border/70 bg-background/50">
                <SelectValue placeholder="فیلتر بر اساس دوره" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px] max-h-72">
                <SelectItem value="all" className="text-xs font-bold">
                  همه دوره‌های آموزشی
                </SelectItem>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id} className="text-xs">
                    {course.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-[170px]">
            <Select value={selectedType} onValueChange={setSelectedType}>
              <SelectTrigger className="h-11 text-xs rounded-[18px] border-border/70 bg-background/50">
                <SelectValue placeholder="نوع آزمون" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px]">
                <SelectItem value="all" className="text-xs font-bold">
                  همه انواع آزمون
                </SelectItem>
                {EXAM_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value} className="text-xs">
                    {t.label.split(" (")[0]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-3.5 py-2.5 rounded-[18px] bg-muted/60 hover:bg-muted text-muted-foreground text-xs font-medium transition flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>پاکسازی فیلترها</span>
            </button>
          )}
        </div>

        {/* View Mode Toggle & Counter */}
        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/40">
          <span className="text-xs text-muted-foreground font-medium">
            {filteredData.length} آزمون یافت شد
          </span>

          <div className="flex items-center p-1 rounded-[18px] bg-muted/60 border border-border/50">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-2 rounded-[14px] transition ${
                viewMode === "table"
                  ? "bg-card text-[#0381fe] shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="نمای جدولی"
            >
              <ListIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded-[14px] transition ${
                viewMode === "grid"
                  ? "bg-card text-[#0381fe] shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="نمای کارتی One UI"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content Area: Table View or Grid Cards View */}
      {filteredData.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-border/80 bg-muted/20 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-[22px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center mx-auto shadow-xs">
            <FileQuestion className="w-8 h-8" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-base font-bold text-foreground">هیچ آزمونی یافت نشد</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              با معیارهای فیلتر فعلی آزمونی وجود ندارد یا هنوز آزمونی ایجاد نشده است.
            </p>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2.5 rounded-[20px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition"
            >
              پاکسازی فیلترها
            </button>
          ) : (
            <Link href="/admin/exams/new">
              <button
                type="button"
                className="px-6 py-2.5 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>ایجاد اولین آزمون</span>
              </button>
            </Link>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* Grid Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredData.map((item) => {
            const examType = EXAM_TYPES.find((t) => t.value === item.type);
            const diff = EXAM_DIFFICULTIES.find((d) => d.value === item.difficulty);
            const boss = item.bossType
              ? BOSS_PRESETS[item.bossType as keyof typeof BOSS_PRESETS]
              : null;

            return (
              <div
                key={item.id}
                className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#0381fe]/60 transition duration-200 flex flex-col justify-between space-y-5 group"
              >
                <div className="space-y-4">
                  {/* Top Bar inside Card */}
                  <div className="flex items-center justify-between">
                    <div className="p-3 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe] shadow-xs">
                      {item.type === "BOSS_BATTLE" || item.bossType ? (
                        <Swords className="w-5 h-5 text-rose-500" />
                      ) : (
                        <GraduationCap className="w-5 h-5" />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full border border-border/60 ${
                          examType?.color || "bg-muted text-muted-foreground"
                        }`}
                      >
                        {examType?.label.split(" (")[0] || item.type}
                      </span>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="p-1.5 rounded-[12px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-[20px] text-right p-1.5">
                          <DropdownMenuItem asChild className="text-xs rounded-[12px] cursor-pointer">
                            <Link href={`/admin/exams/${item.id}/edit`} className="flex items-center gap-2">
                              <Edit className="w-3.5 h-3.5 text-muted-foreground" />
                              ویرایش آزمون
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild className="text-xs rounded-[12px] cursor-pointer">
                            <Link href={`/admin/exams/submissions?examId=${item.id}`} className="flex items-center gap-2">
                              <FileCheck2 className="w-3.5 h-3.5 text-muted-foreground" />
                              مشاهده پاسخنامه‌ها
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setExamToDelete(item)}
                            className="text-xs rounded-[12px] text-[#ff647c] focus:text-[#ff647c] focus:bg-[#ff647c]/10 cursor-pointer flex items-center gap-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            حذف آزمون
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Title and Course */}
                  <div className="space-y-1.5">
                    <Link
                      href={`/admin/exams/${item.id}/edit`}
                      className="text-base font-bold text-foreground group-hover:text-[#0381fe] transition block line-clamp-1"
                    >
                      {item.title}
                    </Link>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <BookOpen className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0" />
                      <span className="truncate">{item.courseTitle}</span>
                    </div>
                    {item.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed pt-1">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Boss or Difficulty Banner */}
                  {(item.bossType || item.isRandomBoss) && (
                    <div className="p-3 rounded-[18px] bg-rose-500/5 border border-rose-500/20 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-[12px] bg-rose-500/10 text-rose-500">
                          <Swords className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-foreground">
                          {item.isRandomBoss ? "غول مبارزه: تصادفی (Random)" : boss?.titleEn || item.bossType}
                        </span>
                      </div>
                      {boss && (
                        <span className="font-mono text-[11px] font-bold text-rose-500">
                          {boss.defaultHp} HP
                        </span>
                      )}
                    </div>
                  )}

                  {/* Metrics Pills */}
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="p-2.5 rounded-[16px] bg-muted/40 border border-border/40 text-center space-y-0.5">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground text-[10px]">
                        <Clock className="w-3 h-3" />
                        <span>مدت</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-foreground">
                        {item.durationMin} د
                      </div>
                    </div>

                    <div className="p-2.5 rounded-[16px] bg-muted/40 border border-border/40 text-center space-y-0.5">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground text-[10px]">
                        <HelpCircle className="w-3 h-3 text-[#0381fe]" />
                        <span>سوالات</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-foreground">
                        {item.questionsCount}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-[16px] bg-muted/40 border border-border/40 text-center space-y-0.5">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground text-[10px]">
                        <Zap className="w-3 h-3 text-[#ffa100]" />
                        <span>پاداش XP</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-foreground">
                        {item.xpReward}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-4 border-t border-border/40 flex items-center justify-between gap-2">
                  <Link
                    href={`/admin/exams/submissions?examId=${item.id}`}
                    className="flex-1"
                  >
                    <button
                      type="button"
                      className="w-full py-2.5 px-3 rounded-[18px] bg-muted/50 hover:bg-muted text-foreground text-xs font-bold border border-border/60 transition flex items-center justify-center gap-1.5"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-[#0381fe]" />
                      <span>{item.submissionsCount} پاسخنامه</span>
                    </button>
                  </Link>

                  <Link href={`/admin/exams/${item.id}/edit`}>
                    <button
                      type="button"
                      className="p-2.5 rounded-[18px] bg-[#0381fe]/10 hover:bg-[#0381fe] text-[#0381fe] hover:text-white transition"
                      title="ویرایش آزمون"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-[28px] bg-card border border-border/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="border-b border-border/50 bg-muted/40 text-xs font-bold text-muted-foreground">
                  <th className="p-4 pr-6">عنوان آزمون و دوره آموزشی</th>
                  <th className="p-4">نوع آزمون</th>
                  <th className="p-4">باس‌بتل (Boss)</th>
                  <th className="p-4">دشواری</th>
                  <th className="p-4">زمان و سوالات</th>
                  <th className="p-4 text-center">پاسخنامه‌ها</th>
                  <th className="p-4 pl-6 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredData.map((item) => {
                  const examType = EXAM_TYPES.find((t) => t.value === item.type);
                  const diff = EXAM_DIFFICULTIES.find((d) => d.value === item.difficulty);
                  const boss = item.bossType
                    ? BOSS_PRESETS[item.bossType as keyof typeof BOSS_PRESETS]
                    : null;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-muted/20 transition-colors group"
                    >
                      {/* Title & Course */}
                      <td className="p-4 pr-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-[16px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center shrink-0 shadow-xs">
                            {item.type === "BOSS_BATTLE" || item.bossType ? (
                              <Swords className="w-5 h-5 text-rose-500" />
                            ) : (
                              <GraduationCap className="w-5 h-5" />
                            )}
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <Link
                              href={`/admin/exams/${item.id}/edit`}
                              className="font-bold text-xs sm:text-sm text-foreground hover:text-[#0381fe] transition block truncate"
                            >
                              {item.title}
                            </Link>
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <BookOpen className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                              <span className="truncate">{item.courseTitle}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Exam Type */}
                      <td className="p-4">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border border-border/50 inline-block ${
                            examType?.color || "bg-muted text-muted-foreground"
                          }`}
                        >
                          {examType?.label.split(" (")[0] || item.type}
                        </span>
                      </td>

                      {/* Boss Battle */}
                      <td className="p-4">
                        {item.isRandomBoss ? (
                          <Badge
                            variant="secondary"
                            className="text-[10px] rounded-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
                          >
                            تصادفی (Random)
                          </Badge>
                        ) : item.bossType ? (
                          <div className="flex items-center gap-2">
                            <div className="p-1 rounded-[10px] bg-rose-500/10 text-rose-500">
                              <Swords className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-xs font-bold text-foreground">
                                {boss ? boss.titleEn : item.bossType}
                              </span>
                              {boss && (
                                <span className="text-[10px] font-mono text-muted-foreground">
                                  {boss.defaultHp} HP
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">-</span>
                        )}
                      </td>

                      {/* Difficulty */}
                      <td className="p-4">
                        {item.isRandomDiff ? (
                          <Badge
                            variant="secondary"
                            className="text-[10px] rounded-[10px] bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20"
                          >
                            پویا (Adaptive)
                          </Badge>
                        ) : (
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full border border-border/50 inline-block ${
                              diff?.color || "bg-muted text-muted-foreground"
                            }`}
                          >
                            {diff?.label.split(" (")[0] || item.difficulty}
                          </span>
                        )}
                      </td>

                      {/* Duration & Questions */}
                      <td className="p-4">
                        <div className="flex flex-col gap-1 text-xs font-mono">
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{item.durationMin} دقیقه</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-foreground font-bold">
                            <HelpCircle className="w-3.5 h-3.5 text-[#0381fe]" />
                            <span>{item.questionsCount} سوال</span>
                          </div>
                        </div>
                      </td>

                      {/* Submissions */}
                      <td className="p-4 text-center">
                        <Link href={`/admin/exams/submissions?examId=${item.id}`}>
                          <button
                            type="button"
                            className="px-3 py-1.5 rounded-[16px] text-xs font-bold border border-border/70 hover:border-[#0381fe] hover:text-[#0381fe] bg-muted/40 transition inline-flex items-center gap-1.5"
                          >
                            <FileCheck2 className="w-3.5 h-3.5 text-[#0381fe]" />
                            <span>{item.submissionsCount} برگه</span>
                          </button>
                        </Link>
                      </td>

                      {/* Actions */}
                      <td className="p-4 pl-6 text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="p-2 rounded-[14px] text-muted-foreground hover:text-foreground hover:bg-muted transition"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-[20px] text-right p-1.5">
                            <DropdownMenuItem asChild className="text-xs rounded-[12px] cursor-pointer">
                              <Link href={`/admin/exams/${item.id}/edit`} className="flex items-center gap-2">
                                <Edit className="w-3.5 h-3.5 text-muted-foreground" />
                                ویرایش آزمون
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="text-xs rounded-[12px] cursor-pointer">
                              <Link href={`/admin/exams/submissions?examId=${item.id}`} className="flex items-center gap-2">
                                <FileCheck2 className="w-3.5 h-3.5 text-muted-foreground" />
                                مشاهده پاسخنامه‌ها
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setExamToDelete(item)}
                              className="text-xs rounded-[12px] text-[#ff647c] focus:text-[#ff647c] focus:bg-[#ff647c]/10 cursor-pointer flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف آزمون
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Samsung One UI Style Delete Confirmation Modal */}
      <AlertDialog
        open={!!examToDelete}
        onOpenChange={(open) => !open && setExamToDelete(null)}
      >
        <AlertDialogContent dir="rtl" className="text-right rounded-[28px] border-border/80">
          <AlertDialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-[18px] bg-[#ff647c]/10 text-[#ff647c]">
              <Trash2 className="h-6 w-6" />
            </div>
            <AlertDialogTitle className="text-base sm:text-lg font-bold">
              حذف آزمون «{examToDelete?.title}»
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              آیا از حذف این آزمون اطمینان دارید؟ با حذف آزمون، تمام سوالات، پاسخنامه‌ها و نتایج ثبت‌شده دانش‌آموزان برای همیشه پاک خواهد شد.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <AlertDialogAction
              onClick={handleDelete}
              className="rounded-[20px] bg-[#ff647c] hover:bg-[#e0536a] text-white text-xs font-bold"
            >
              بله، حذف آزمون
            </AlertDialogAction>
            <AlertDialogCancel className="rounded-[20px] text-xs font-bold">
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
