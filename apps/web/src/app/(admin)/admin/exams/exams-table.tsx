"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/admin/data-table";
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

interface ExamsTableProps {
  initialData: ExamRowItem[];
  courses: { id: string; title: string }[];
}

export function ExamsTable({ initialData, courses }: ExamsTableProps) {
  const router = useRouter();
  const [data, setData] = useState<ExamRowItem[]>(initialData);
  const [search, setSearch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedType, setSelectedType] = useState("all");

  const handleDelete = async (id: string) => {
    if (!confirm("آیا از حذف این آزمون و تمامی پاسخنامه‌های مرتبط با آن اطمینان دارید؟")) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/exams/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("خطا در حذف آزمون");
      }
      setData((prev) => prev.filter((item) => item.id !== id));
      toast.success("آزمون با موفقیت حذف شد");
    } catch (err: any) {
      toast.error(err.message || "خطا در برقراری ارتباط");
    }
  };

  const filteredData = data.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.courseTitle.toLowerCase().includes(search.toLowerCase());
    const matchesCourse = selectedCourse === "all" || item.courseId === selectedCourse;
    const matchesType = selectedType === "all" || item.type === selectedType;
    return matchesSearch && matchesCourse && matchesType;
  });

  const columns: ColumnDef<ExamRowItem>[] = [
    {
      accessorKey: "title",
      header: "عنوان آزمون و دوره",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col gap-1 py-1">
            <span className="font-bold text-xs text-foreground hover:text-[#0381fe] transition-colors">
              <Link href={`/admin/exams/${item.id}/edit`}>{item.title}</Link>
            </span>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <BookOpen className="w-3 h-3 text-muted-foreground/70" />
              <span>{item.courseTitle}</span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "type",
      header: "نوع آزمون",
      cell: ({ row }) => {
        const item = row.original;
        const examType = EXAM_TYPES.find((t) => t.value === item.type);
        return (
          <Badge
            variant="outline"
            className={`text-[10px] rounded-[10px] px-2 py-0.5 font-bold ${
              examType?.color || "bg-muted text-muted-foreground"
            }`}
          >
            {examType?.label.split(" (")[0] || item.type}
          </Badge>
        );
      },
    },
    {
      accessorKey: "bossType",
      header: "باس‌بتل (Boss)",
      cell: ({ row }) => {
        const item = row.original;
        if (item.isRandomBoss) {
          return (
            <Badge variant="secondary" className="text-[10px] rounded-[8px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
              تصادفی (Random)
            </Badge>
          );
        }
        if (!item.bossType) {
          return <span className="text-[11px] text-muted-foreground">-</span>;
        }
        const boss = BOSS_PRESETS[item.bossType as keyof typeof BOSS_PRESETS];
        return (
          <div className="flex items-center gap-1.5">
            <div className="p-1 rounded-[8px] bg-rose-500/10 text-rose-500">
              <Swords className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-foreground">
              {boss ? boss.titleEn : item.bossType}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "difficulty",
      header: "سطح دشواری",
      cell: ({ row }) => {
        const item = row.original;
        if (item.isRandomDiff) {
          return (
            <Badge variant="secondary" className="text-[10px] rounded-[8px] bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              پویا (Adaptive)
            </Badge>
          );
        }
        const diff = EXAM_DIFFICULTIES.find((d) => d.value === item.difficulty);
        return (
          <Badge
            variant="outline"
            className={`text-[10px] rounded-[8px] font-bold ${
              diff?.color || "bg-muted text-muted-foreground"
            }`}
          >
            {diff?.label.split(" (")[0] || item.difficulty}
          </Badge>
        );
      },
    },
    {
      accessorKey: "durationMin",
      header: "زمان و سوالات",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="flex flex-col gap-0.5 text-xs font-mono">
            <div className="flex items-center gap-1 text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{item.durationMin} دقیقه</span>
            </div>
            <div className="flex items-center gap-1 text-foreground font-bold">
              <HelpCircle className="w-3 h-3 text-[#0381fe]" />
              <span>{item.questionsCount} سوال</span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "submissionsCount",
      header: "پاسخنامه‌ها",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <Link href={`/admin/exams/submissions?examId=${item.id}`}>
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-[12px] text-xs gap-1.5 hover:border-[#0381fe] hover:text-[#0381fe] bg-card"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>{item.submissionsCount} پاسخنامه</span>
            </Button>
          </Link>
        );
      },
    },
    {
      id: "actions",
      header: "عملیات",
      cell: ({ row }) => {
        const item = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-[12px]">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-[16px] text-right">
              <DropdownMenuItem asChild className="text-xs cursor-pointer">
                <Link href={`/admin/exams/${item.id}/edit`} className="flex items-center gap-2">
                  <Edit className="w-3.5 h-3.5 text-muted-foreground" />
                  ویرایش آزمون
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="text-xs cursor-pointer">
                <Link href={`/admin/exams/submissions?examId=${item.id}`} className="flex items-center gap-2">
                  <FileCheck2 className="w-3.5 h-3.5 text-muted-foreground" />
                  مشاهده پاسخنامه‌ها
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleDelete(item.id)}
                className="text-xs text-destructive focus:text-destructive cursor-pointer flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف آزمون
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-4 text-right">
      {/* Top Filter Bar in One UI Style */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card p-4 rounded-[22px] border border-border/60 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در عنوان آزمون یا دوره..."
              className="pr-9 h-10 text-xs rounded-[14px]"
            />
          </div>

          <div className="w-[180px]">
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger className="h-10 text-xs rounded-[14px]">
                <SelectValue placeholder="فیلتر بر اساس دوره" />
              </SelectTrigger>
              <SelectContent className="rounded-[16px]">
                <SelectItem value="all" className="text-xs">
                  همه دوره‌ها
                </SelectItem>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id} className="text-xs">
                    {course.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-[160px]">
            <Select value={selectedType} onValueChange={setSelectedType}>
              <SelectTrigger className="h-10 text-xs rounded-[14px]">
                <SelectValue placeholder="نوع آزمون" />
              </SelectTrigger>
              <SelectContent className="rounded-[16px]">
                <SelectItem value="all" className="text-xs">
                  همه انواع
                </SelectItem>
                {EXAM_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value} className="text-xs">
                    {t.label.split(" (")[0]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/exams/submissions">
            <Button
              variant="outline"
              className="h-10 rounded-[16px] text-xs font-bold gap-2 bg-card hover:bg-muted"
            >
              <FileCheck2 className="w-4 h-4 text-[#0381fe]" />
              تصحیح برگه و کارنامه
            </Button>
          </Link>
          <Link href="/admin/exams/new">
            <Button className="h-10 rounded-[16px] bg-[#0381fe] hover:bg-[#0381fe]/90 text-white text-xs font-bold gap-2 px-4 shadow-xs">
              <Plus className="w-4 h-4" />
              ایجاد آزمون جدید
            </Button>
          </Link>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-card rounded-[24px] border border-border/60 shadow-xs overflow-hidden">
        <DataTable
          columns={columns}
          data={filteredData}
          searchKey="title"
        />
      </div>
    </div>
  );
}
