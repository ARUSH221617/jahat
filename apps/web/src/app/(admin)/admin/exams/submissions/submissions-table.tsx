"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Input } from "@/components/ui/admin/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/admin/avatar";
import {
  FileCheck2,
  CheckCircle2,
  Clock,
  Swords,
  Search,
  BookOpen,
  ArrowRight,
  Sparkles,
  RefreshCw,
  Award,
  ChevronLeft,
  X,
  FileQuestion,
  User,
  ExternalLink,
} from "lucide-react";
import { BOSS_PRESETS } from "@/lib/constants/bosses";
import { toast } from "sonner";

export interface SubmissionRowItem {
  id: string;
  examId: string;
  examTitle: string;
  examType: string;
  courseTitle: string;
  userId: string;
  userName: string;
  userMobile: string;
  userAvatar?: string | null;
  assignedBoss?: string | null;
  assignedDiff?: string | null;
  totalScore: number;
  maxPossibleScore: number;
  passScore: number;
  isPassed: boolean;
  bossDefeated: boolean;
  status: "PENDING_REVIEW" | "AUTO_GRADED" | "GRADED";
  submittedAt?: string | null;
  createdAt: string;
}

export interface SubmissionStats {
  totalSubmissions: number;
  pendingCount: number;
  gradedCount: number;
  passedCount: number;
  bossDefeatedCount: number;
  totalExams: number;
}

interface SubmissionsTableProps {
  initialData: SubmissionRowItem[];
  courses: { id: string; title: string }[];
  exams: { id: string; title: string }[];
  stats: SubmissionStats;
}

export function SubmissionsTable({
  initialData,
  courses,
  exams,
  stats,
}: SubmissionsTableProps) {
  const router = useRouter();
  const [data, setData] = useState<SubmissionRowItem[]>(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => {
      setIsRefreshing(false);
      toast.success("لیست پاسخنامه‌ها بروزرسانی شد");
    }, 600);
  };

  const filteredData = data.filter((item) => {
    const matchesSearch =
      item.userName.toLowerCase().includes(search.toLowerCase()) ||
      item.userMobile.includes(search) ||
      item.examTitle.toLowerCase().includes(search.toLowerCase()) ||
      item.courseTitle.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    const matchesExam = examFilter === "all" || item.examId === examFilter;
    return matchesSearch && matchesStatus && matchesExam;
  });

  const hasActiveFilters = search !== "" || statusFilter !== "all" || examFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setExamFilter("all");
  };

  const passRate =
    stats.totalSubmissions > 0
      ? Math.round((stats.passedCount / stats.totalSubmissions) * 100)
      : 0;

  return (
    <div className="space-y-8 text-right">
      {/* Samsung One UI Hero Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0381fe]/10 text-[#0381fe] text-[11px] font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Grading Cockpit • Samsung One UI</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              میز تصحیح پاسخنامه‌ها و کارنامه آزمون
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              بررسی پاسخ‌های ارسالی دانش‌آموزان، تصحیح هوشمند برگه‌های دست‌نویس با بینایی ماشین و ثبت نمرات نهایی.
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
            <Link href="/admin/exams">
              <button
                type="button"
                className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
                <span>بانک آزمون‌ها</span>
              </button>
            </Link>
            <Link href="/admin/exams/new">
              <button
                type="button"
                className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <span>ایجاد آزمون جدید</span>
              </button>
            </Link>
          </div>
        </div>

        {/* Status Telemetry Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-border/50">
          {[
            {
              label: "کل پاسخنامه‌های دریافتی",
              val: `${stats.totalSubmissions} برگه`,
              icon: FileCheck2,
              color: "text-[#0381fe]",
              sub: `از ${stats.totalExams} عنوان آزمون فعال`,
            },
            {
              label: "نیازمند بررسی و تصحیح",
              val: `${stats.pendingCount} برگه`,
              icon: Clock,
              color: "text-[#ffa100]",
              sub: stats.pendingCount > 0 ? "در انتظار بررسی توسط استاد" : "تمام برگه‌ها بررسی شده‌اند",
            },
            {
              label: "برگه‌های تصحیح‌شده",
              val: `${stats.gradedCount} برگه`,
              icon: CheckCircle2,
              color: "text-[#00c9a7]",
              sub: "ثبت کارنامه نهایی",
            },
            {
              label: "نرخ قبولی در آزمون‌ها",
              val: `${passRate}%`,
              icon: Award,
              color: "text-[#7122fa]",
              sub: `${stats.bossDefeatedCount} پیروزی بر باس‌بتل`,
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

      {/* Top Filter & Search Bar */}
      <div className="rounded-[28px] bg-card border border-border/70 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[240px] flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام دانش‌آموز، موبایل یا آزمون..."
              className="pr-10 h-11 text-xs rounded-[18px] border-border/70 bg-background/50 focus-visible:ring-2 focus-visible:ring-[#0381fe]/30"
            />
          </div>

          <div className="w-full sm:w-[180px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-11 text-xs rounded-[18px] border-border/70 bg-background/50">
                <SelectValue placeholder="وضعیت تصحیح" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px]">
                <SelectItem value="all" className="text-xs font-bold">
                  همه وضعیت‌ها
                </SelectItem>
                <SelectItem value="PENDING_REVIEW" className="text-xs">
                  نیازمند تصحیح (Pending)
                </SelectItem>
                <SelectItem value="GRADED" className="text-xs">
                  تصحیح شده (Graded)
                </SelectItem>
                <SelectItem value="AUTO_GRADED" className="text-xs">
                  تصحیح خودکار
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-[210px]">
            <Select value={examFilter} onValueChange={setExamFilter}>
              <SelectTrigger className="h-11 text-xs rounded-[18px] border-border/70 bg-background/50">
                <SelectValue placeholder="فیلتر بر اساس آزمون" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px] max-h-72">
                <SelectItem value="all" className="text-xs font-bold">
                  همه آزمون‌ها
                </SelectItem>
                {exams.map((exam) => (
                  <SelectItem key={exam.id} value={exam.id} className="text-xs">
                    {exam.title}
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

        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/40">
          <span className="text-xs text-muted-foreground font-medium">
            {filteredData.length} پاسخنامه یافت شد
          </span>
        </div>
      </div>

      {/* Submissions List Table */}
      {filteredData.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-border/80 bg-muted/20 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-[22px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center mx-auto shadow-xs">
            <FileCheck2 className="w-8 h-8" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-base font-bold text-foreground">هیچ پاسخنامه‌ای یافت نشد</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              با معیارهای فیلتر فعلی پاسخنامه‌ای ثبت نشده است.
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2.5 rounded-[20px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition"
            >
              پاکسازی فیلترها
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-[28px] bg-card border border-border/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="border-b border-border/50 bg-muted/40 text-xs font-bold text-muted-foreground">
                  <th className="p-4 pr-6">دانش‌آموز</th>
                  <th className="p-4">آزمون و دوره</th>
                  <th className="p-4">غول مبارزه (Boss)</th>
                  <th className="p-4">وضعیت تصحیح</th>
                  <th className="p-4">نمره و کارنامه</th>
                  <th className="p-4 pl-6 text-center">کاکپیت تصحیح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredData.map((item) => {
                  const boss = item.assignedBoss
                    ? BOSS_PRESETS[item.assignedBoss as keyof typeof BOSS_PRESETS]
                    : null;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-muted/20 transition-colors group"
                    >
                      {/* Student Info */}
                      <td className="p-4 pr-6">
                        <div className="flex items-center gap-3">
                          <Avatar className="w-10 h-10 rounded-[16px] border border-border/50 shrink-0">
                            <AvatarImage src={item.userAvatar || undefined} />
                            <AvatarFallback className="rounded-[16px] text-xs font-bold bg-[#0381fe]/10 text-[#0381fe]">
                              {item.userName ? item.userName.charAt(0) : "U"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-xs sm:text-sm text-foreground">
                              {item.userName}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {item.userMobile || "بدون شماره"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Exam & Course */}
                      <td className="p-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-bold text-xs text-foreground">
                            {item.examTitle}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {item.courseTitle}
                          </span>
                        </div>
                      </td>

                      {/* Boss Battle */}
                      <td className="p-4">
                        {item.assignedBoss ? (
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-[10px] bg-rose-500/10 text-rose-500">
                              <Swords className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-bold text-foreground">
                              {boss ? boss.titleEn : item.assignedBoss}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">-</span>
                        )}
                      </td>

                      {/* Grading Status */}
                      <td className="p-4">
                        {item.status === "PENDING_REVIEW" ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] rounded-[10px] px-2.5 py-1 font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 inline-flex items-center gap-1.5"
                          >
                            <Clock className="w-3 h-3" />
                            <span>نیازمند تصحیح</span>
                          </Badge>
                        ) : item.status === "GRADED" ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] rounded-[10px] px-2.5 py-1 font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>تصحیح شده</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[10px] rounded-[10px] px-2.5 py-1 font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 inline-flex items-center gap-1.5"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>تصحیح خودکار</span>
                          </Badge>
                        )}
                      </td>

                      {/* Score & Result */}
                      <td className="p-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1 text-xs font-mono font-bold">
                            <span
                              className={
                                item.isPassed
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-foreground"
                              }
                            >
                              {item.totalScore}
                            </span>
                            <span className="text-muted-foreground font-normal">
                              / {item.maxPossibleScore}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {item.isPassed ? (
                              <span className="text-[9px] rounded-[6px] px-1.5 py-0.5 bg-emerald-500/10 text-emerald-600 font-bold">
                                قبول شده
                              </span>
                            ) : (
                              <span className="text-[9px] rounded-[6px] px-1.5 py-0.5 bg-rose-500/10 text-rose-600 font-bold">
                                مردود
                              </span>
                            )}
                            {item.bossDefeated && (
                              <span className="text-[9px] rounded-[6px] px-1.5 py-0.5 bg-amber-500/10 text-amber-600 font-bold">
                                Boss Defeated
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Cockpit Action */}
                      <td className="p-4 pl-6 text-center">
                        <Link href={`/admin/exams/submissions/${item.id}/grade`}>
                          <button
                            type="button"
                            className="px-4 py-2 rounded-[18px] text-xs font-bold gap-1.5 bg-[#0381fe] hover:bg-[#006bd1] text-white shadow-xs transition inline-flex items-center"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>ورود به کاکپیت تصحیح</span>
                          </button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
