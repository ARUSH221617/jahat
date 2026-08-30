"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/admin/data-table";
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
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { BOSS_PRESETS } from "@/lib/constants/bosses";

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

interface SubmissionsTableProps {
  initialData: SubmissionRowItem[];
  courses: { id: string; title: string }[];
  exams: { id: string; title: string }[];
}

export function SubmissionsTable({
  initialData,
  courses,
  exams,
}: SubmissionsTableProps) {
  const [data, setData] = useState<SubmissionRowItem[]>(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");

  const filteredData = data.filter((item) => {
    const matchesSearch =
      item.userName.toLowerCase().includes(search.toLowerCase()) ||
      item.userMobile.includes(search) ||
      item.examTitle.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    const matchesExam = examFilter === "all" || item.examId === examFilter;
    return matchesSearch && matchesStatus && matchesExam;
  });

  const columns: ColumnDef<SubmissionRowItem>[] = [
    {
      accessorKey: "userName",
      header: "دانش‌آموز",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex items-center gap-2.5 py-1">
            <Avatar className="w-8 h-8 rounded-[12px] border border-border/50">
              <AvatarImage src={item.userAvatar || undefined} />
              <AvatarFallback className="rounded-[12px] text-xs font-bold bg-[#0381fe]/10 text-[#0381fe]">
                {item.userName ? item.userName.charAt(0) : "U"}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="font-bold text-xs text-foreground">{item.userName}</span>
              <span className="text-[10px] text-muted-foreground font-mono">{item.userMobile}</span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "examTitle",
      header: "آزمون و دوره",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-xs text-foreground">{item.examTitle}</span>
            <span className="text-[10px] text-muted-foreground">{item.courseTitle}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "assignedBoss",
      header: "غول مبارزه",
      cell: ({ row }) => {
        const item = row.original;
        if (!item.assignedBoss) {
          return <span className="text-[11px] text-muted-foreground">-</span>;
        }
        const boss = BOSS_PRESETS[item.assignedBoss as keyof typeof BOSS_PRESETS];
        return (
          <div className="flex items-center gap-1.5">
            <div className="p-1 rounded-[8px] bg-rose-500/10 text-rose-500">
              <Swords className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold text-foreground">
              {boss ? boss.titleEn : item.assignedBoss}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: "وضعیت تصحیح",
      cell: ({ row }) => {
        const item = row.original;
        if (item.status === "PENDING_REVIEW") {
          return (
            <Badge
              variant="outline"
              className="text-[10px] rounded-[8px] px-2 py-0.5 font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 flex items-center gap-1 w-fit"
            >
              <Clock className="w-3 h-3" />
              نیازمند تصحیح
            </Badge>
          );
        }
        if (item.status === "GRADED") {
          return (
            <Badge
              variant="outline"
              className="text-[10px] rounded-[8px] px-2 py-0.5 font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 flex items-center gap-1 w-fit"
            >
              <CheckCircle2 className="w-3 h-3" />
              تصحیح شده
            </Badge>
          );
        }
        return (
          <Badge
            variant="outline"
            className="text-[10px] rounded-[8px] px-2 py-0.5 font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 flex items-center gap-1 w-fit"
          >
            تصحیح خودکار
          </Badge>
        );
      },
    },
    {
      accessorKey: "totalScore",
      header: "نمره و نتیجه",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1 text-xs font-mono font-bold">
              <span className={item.isPassed ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}>
                {item.totalScore}
              </span>
              <span className="text-muted-foreground font-normal">/ {item.maxPossibleScore}</span>
            </div>
            <div className="flex items-center gap-1">
              {item.isPassed ? (
                <Badge variant="outline" className="text-[9px] rounded-[6px] px-1.5 py-0 bg-emerald-500/10 text-emerald-600 border-none font-bold">
                  قبول شده
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[9px] rounded-[6px] px-1.5 py-0 bg-rose-500/10 text-rose-600 border-none font-bold">
                  مردود
                </Badge>
              )}
              {item.bossDefeated && (
                <Badge variant="outline" className="text-[9px] rounded-[6px] px-1.5 py-0 bg-amber-500/10 text-amber-600 border-none font-bold">
                  Boss Defeated
                </Badge>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "کاکپیت تصحیح",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <Link href={`/admin/exams/submissions/${item.id}/grade`}>
            <Button
              size="sm"
              className="h-8 rounded-[12px] text-xs font-bold gap-1.5 bg-[#0381fe] hover:bg-[#0381fe]/90 text-white shadow-xs"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>ورود به کاکپیت تصحیح</span>
            </Button>
          </Link>
        );
      },
    },
  ];

  return (
    <div className="space-y-4 text-right">
      {/* Top Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card p-4 rounded-[22px] border border-border/60 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام دانش‌آموز، شماره موبایل یا آزمون..."
              className="pr-9 h-10 text-xs rounded-[14px]"
            />
          </div>

          <div className="w-[170px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-10 text-xs rounded-[14px]">
                <SelectValue placeholder="وضعیت بررسی" />
              </SelectTrigger>
              <SelectContent className="rounded-[16px]">
                <SelectItem value="all" className="text-xs">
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

          <div className="w-[190px]">
            <Select value={examFilter} onValueChange={setExamFilter}>
              <SelectTrigger className="h-10 text-xs rounded-[14px]">
                <SelectValue placeholder="فیلتر بر اساس آزمون" />
              </SelectTrigger>
              <SelectContent className="rounded-[16px]">
                <SelectItem value="all" className="text-xs">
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
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/exams">
            <Button variant="outline" className="h-10 rounded-[16px] text-xs font-bold gap-2 bg-card">
              <ArrowRight className="w-4 h-4" />
              بازگشت به لیست آزمون‌ها
            </Button>
          </Link>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-card rounded-[24px] border border-border/60 shadow-xs overflow-hidden">
        <DataTable columns={columns} data={filteredData} searchKey="userName" />
      </div>
    </div>
  );
}
