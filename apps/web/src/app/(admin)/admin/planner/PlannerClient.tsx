"use client";

import Link from "next/link";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/admin/alert-dialog";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";
import { Card, CardContent } from "@/components/ui/admin/card";
import { Checkbox } from "@/components/ui/admin/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/admin/dialog";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Textarea } from "@/components/ui/admin/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  parseJalaliDateTime,
  toJalaliDateInput,
  toTimeInput,
} from "@/lib/jalali-date";
import { Switch } from "@/components/ui/admin/switch";
import { Slider } from "@/components/ui/admin/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  batchDeleteScheduledPostsAction,
  customPlanAction,
  deleteAllPendingScheduledPostsAction,
  deleteScheduledPostAction,
  editScheduledPostAction,
  publishScheduledPostAction,
  publishTodayAction,
  rebuildScheduledPostAction,
  researchWeeklyPlanAction,
  stopAllGeneratingScheduledPostsAction,
  stopScheduledPostAction,
} from "./actions";
import {
  AlertTriangle,
  Archive,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Clock3,
  Compass,
  Edit3,
  FileText,
  Globe,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Square,
  Tag,
  Target,
  Trash2,
  Wand2,
  WandSparkles,
  X,
  Zap,
} from "lucide-react";

const WEEKDAYS = [
  { id: 6, label: "شنبه" },
  { id: 0, label: "یکشنبه" },
  { id: 1, label: "دوشنبه" },
  { id: 2, label: "سه‌شنبه" },
  { id: 3, label: "چهارشنبه" },
  { id: 4, label: "پنج‌شنبه" },
  { id: 5, label: "جمعه" },
];

export interface PlannerPost {
  id: string;
  topic: string;
  title: string;
  primaryKeyword: string;
  status: string;
  scheduledFor: string;
}

interface PlannerClientProps {
  posts: PlannerPost[];
  currentDate: string;
}

type TopAction = "research" | "publish-today" | null;
type PostAction = "edit" | "rebuild" | "publish" | "delete" | "stop" | null;

const jalaliDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const jalaliShortDateFormatter = new Intl.DateTimeFormat(
  "fa-IR-u-ca-persian",
  { timeZone: "Asia/Tehran", day: "2-digit", month: "long" }
);
const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
});

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "خطای پیش‌بینی‌نشده‌ای رخ داد.";
}

function getStatusMeta(status: string) {
  switch (status) {
    case "PUBLISHED":
      return {
        label: "منتشر شده",
        icon: CheckCircle2,
        badgeClass:
          "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        accentClass: "bg-emerald-500",
      };
    case "WAITING_APPROVAL":
    case "WAITING_REVIEW":
      return {
        label: "در انتظار بازبینی",
        icon: CheckCircle2,
        badgeClass:
          "border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-300",
        accentClass: "bg-sky-500",
      };
    case "GENERATING":
      return {
        label: "در حال تولید",
        icon: Loader2,
        badgeClass:
          "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        accentClass: "bg-amber-500",
      };
    case "FAILED":
      return {
        label: "نیازمند بررسی",
        icon: AlertTriangle,
        badgeClass: "border-destructive/20 bg-destructive/10 text-destructive",
        accentClass: "bg-destructive",
      };
    default:
      return {
        label: "در صف انتشار",
        icon: CircleDashed,
        badgeClass: "border-primary/20 bg-primary/10 text-primary",
        accentClass: "bg-primary",
      };
  }
}

function StatusBadge({ status }: { status: string }) {
  const meta = getStatusMeta(status);
  const Icon = meta.icon;

  return (
    <Badge
      variant="outline"
      className={`h-7 gap-1.5 rounded-full px-2.5 font-medium ${meta.badgeClass}`}
    >
      <Icon
        className={`h-3.5 w-3.5 ${status === "GENERATING" ? "animate-spin" : ""}`}
      />
      {meta.label}
    </Badge>
  );
}

function PlannerPostCard({
  post,
  index,
  isSelected = false,
  onToggleSelect,
  onDeleteSuccess,
}: {
  post: PlannerPost;
  index: number;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  onDeleteSuccess?: (id: string) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [loadingAction, setLoadingAction] = useState<PostAction>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [rebuildOpen, setRebuildOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [rebuildPrompt, setRebuildPrompt] = useState("");
  const [editValues, setEditValues] = useState(() => ({
    title: post.title,
    topic: post.topic,
    primaryKeyword: post.primaryKeyword,
    scheduledDate: toJalaliDateInput(post.scheduledFor),
    scheduledTime: toTimeInput(post.scheduledFor),
  }));

  const scheduledDate = new Date(post.scheduledFor);
  const isPublished = post.status === "PUBLISHED";
  const isGenerating = post.status === "GENERATING";
  const isBusy = loadingAction !== null || isGenerating;
  const statusMeta = getStatusMeta(post.status);

  const showResult = (success: boolean, message: string) => {
    toast({
      title: success ? "عملیات موفق" : "عملیات ناموفق",
      description: message,
      variant: success ? "default" : "destructive",
    });
  };

  const handleEditOpenChange = (open: boolean) => {
    if (loadingAction === "edit") return;
    setEditOpen(open);
    if (open) {
      setEditValues({
        title: post.title,
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
        scheduledDate: toJalaliDateInput(post.scheduledFor),
        scheduledTime: toTimeInput(post.scheduledFor),
      });
    }
  };

  const handleRebuildOpenChange = (open: boolean) => {
    if (loadingAction === "rebuild") return;
    setRebuildOpen(open);
    if (open) setRebuildPrompt("");
  };

  const handleEdit = async () => {
    const scheduledFor = parseJalaliDateTime(
      editValues.scheduledDate,
      editValues.scheduledTime
    );
    if (!scheduledFor) {
      showResult(
        false,
        "تاریخ شمسی یا ساعت معتبر نیست. تاریخ را مانند ۱۴۰۵/۰۵/۲۴ وارد کنید."
      );
      return;
    }

    setLoadingAction("edit");
    try {
      const result = await editScheduledPostAction({
        id: post.id,
        title: editValues.title,
        topic: editValues.topic,
        primaryKeyword: editValues.primaryKeyword,
        scheduledFor: scheduledFor.toISOString(),
      });
      showResult(result.success, result.message);
      if (result.success) {
        setEditOpen(false);
        router.refresh();
      }
    } catch (error) {
      showResult(false, getErrorMessage(error));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRebuild = async () => {
    setLoadingAction("rebuild");
    try {
      const result = await rebuildScheduledPostAction(post.id, rebuildPrompt);
      showResult(result.success, result.message);
      if (result.success) {
        setRebuildOpen(false);
        router.refresh();
      }
    } catch (error) {
      showResult(false, getErrorMessage(error));
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePublish = async () => {
    setLoadingAction("publish");
    try {
      const result = await publishScheduledPostAction(post.id);
      showResult(result.success, result.message);
      if (result.success && result.runId) {
        router.push(`/admin/ai/runs/${result.runId}`);
      } else {
        router.refresh();
      }
    } catch (error) {
      showResult(false, getErrorMessage(error));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDelete = async () => {
    setLoadingAction("delete");
    try {
      const result = await deleteScheduledPostAction(post.id);
      showResult(result.success, result.message);
      if (result.success) {
        setDeleteOpen(false);
        onDeleteSuccess?.(post.id);
        router.refresh();
      }
    } catch (error) {
      showResult(false, getErrorMessage(error));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleStop = async () => {
    setLoadingAction("stop");
    try {
      const result = await stopScheduledPostAction(post.id);
      showResult(result.success, result.message);
      if (result.success) {
        router.refresh();
      }
    } catch (error) {
      showResult(false, getErrorMessage(error));
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <>
      <Card
        className={`group relative overflow-hidden border-border/60 bg-card/80 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-lg hover:shadow-primary/5 ${
          isSelected ? "ring-2 ring-primary/40 bg-primary/[0.02]" : ""
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-y-0 right-0 w-1 ${statusMeta.accentClass}`}
        />
        <CardContent className="p-0">
          <div className="grid gap-0 lg:grid-cols-[170px_minmax(0,1fr)_auto]">
            <div className="flex items-center gap-3 border-b border-border/50 bg-muted/25 px-4 py-4 lg:flex-col lg:items-start lg:justify-center lg:border-b-0 lg:border-l">
              <div className="flex items-center gap-2">
                {onToggleSelect && !isGenerating ? (
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => onToggleSelect(post.id)}
                    aria-label={`انتخاب پست ${post.title}`}
                    className="h-4 w-4 rounded"
                  />
                ) : null}
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-background text-sm font-black text-primary shadow-sm ring-1 ring-border/60">
                  {(index + 1).toLocaleString("fa-IR", {
                    minimumIntegerDigits: 2,
                  })}
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">
                  {jalaliShortDateFormatter.format(scheduledDate)}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" />
                  ساعت {timeFormatter.format(scheduledDate)}
                </p>
              </div>
            </div>

            <div className="min-w-0 space-y-3 px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={post.status} />
                <span className="text-xs text-muted-foreground">
                  {jalaliDateFormatter.format(scheduledDate)}
                </span>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold leading-7 text-foreground sm:text-lg">
                  {post.title}
                </h2>
                <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
                  {post.topic}
                </p>
              </div>
              <div className="flex w-fit max-w-full items-center gap-2 rounded-lg bg-primary/5 px-3 py-1.5 text-xs text-muted-foreground ring-1 ring-primary/10">
                <Tag className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="shrink-0">کلیدواژه:</span>
                <span className="truncate font-semibold text-primary">
                  {post.primaryKeyword}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-border/50 bg-muted/10 px-5 py-4 lg:w-44 lg:flex-col lg:justify-center lg:border-t-0 lg:border-r">
              {isGenerating ? (
                <>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 font-medium shadow-sm shadow-destructive/20 lg:w-full lg:flex-none"
                    onClick={handleStop}
                    disabled={loadingAction === "stop"}
                  >
                    {loadingAction === "stop" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    )}
                    {loadingAction === "stop" ? "در حال توقف..." : "توقف فرایند"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 text-muted-foreground lg:w-full lg:flex-none"
                    onClick={() => handleEditOpenChange(true)}
                    disabled={loadingAction === "stop"}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    ویرایش
                  </Button>
                </>
              ) : isPublished ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 lg:w-full lg:flex-none"
                    onClick={() => handleEditOpenChange(true)}
                    disabled={isBusy}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    ویرایش
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive lg:w-full lg:flex-none"
                    onClick={() => setDeleteOpen(true)}
                    disabled={isBusy}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف از آرشیو
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 lg:w-full lg:flex-none"
                    onClick={() => handleEditOpenChange(true)}
                    disabled={isBusy}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    ویرایش
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 lg:w-full lg:flex-none"
                    onClick={() => handleRebuildOpenChange(true)}
                    disabled={isBusy}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    بازتولید
                  </Button>
                  <Button
                    size="sm"
                    className="h-9 flex-1 gap-1.5 lg:w-full lg:flex-none"
                    onClick={handlePublish}
                    disabled={isBusy}
                  >
                    {loadingAction === "publish" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Rocket className="h-3.5 w-3.5" />
                    )}
                    {loadingAction === "publish" ? "در حال انتشار" : "انتشار فوری"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 flex-1 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive lg:w-full lg:flex-none"
                    onClick={() => setDeleteOpen(true)}
                    disabled={isBusy}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editOpen} onOpenChange={handleEditOpenChange}>
        <DialogContent dir="rtl" className="text-right sm:max-w-2xl">
          <DialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Edit3 className="h-5 w-5" />
            </div>
            <DialogTitle>ویرایش پست برنامه‌ریزی‌شده</DialogTitle>
            <DialogDescription>
              اطلاعات محتوا و زمان انتشار را ویرایش کنید. تاریخ انتشار بر اساس
              تقویم شمسی است.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 py-2">
            <div className="space-y-2">
              <Label htmlFor={`title-${post.id}`}>عنوان مقاله</Label>
              <Input
                id={`title-${post.id}`}
                value={editValues.title}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                disabled={loadingAction === "edit"}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`topic-${post.id}`}>شرح موضوع</Label>
              <Textarea
                id={`topic-${post.id}`}
                rows={4}
                value={editValues.topic}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    topic: event.target.value,
                  }))
                }
                disabled={loadingAction === "edit"}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`keyword-${post.id}`}>کلیدواژه اصلی</Label>
              <Input
                id={`keyword-${post.id}`}
                value={editValues.primaryKeyword}
                onChange={(event) =>
                  setEditValues((current) => ({
                    ...current,
                    primaryKeyword: event.target.value,
                  }))
                }
                disabled={loadingAction === "edit"}
              />
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
              <div className="space-y-2">
                <Label htmlFor={`date-${post.id}`}>تاریخ شمسی (جلالی)</Label>
                <div className="relative">
                  <CalendarDays className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id={`date-${post.id}`}
                    dir="ltr"
                    inputMode="numeric"
                    className="pr-9 text-left tabular-nums"
                    placeholder="۱۴۰۵/۰۵/۲۴"
                    value={editValues.scheduledDate}
                    onChange={(event) =>
                      setEditValues((current) => ({
                        ...current,
                        scheduledDate: event.target.value,
                      }))
                    }
                    disabled={loadingAction === "edit"}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`time-${post.id}`}>ساعت</Label>
                <Input
                  id={`time-${post.id}`}
                  type="time"
                  dir="ltr"
                  className="text-left tabular-nums"
                  value={editValues.scheduledTime}
                  onChange={(event) =>
                    setEditValues((current) => ({
                      ...current,
                      scheduledTime: event.target.value,
                    }))
                  }
                  disabled={loadingAction === "edit"}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button onClick={handleEdit} disabled={loadingAction === "edit"}>
              {loadingAction === "edit" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {loadingAction === "edit" ? "در حال ذخیره..." : "ذخیره تغییرات"}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleEditOpenChange(false)}
              disabled={loadingAction === "edit"}
            >
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rebuildOpen} onOpenChange={handleRebuildOpenChange}>
        <DialogContent dir="rtl" className="text-right sm:max-w-xl">
          <DialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
              <WandSparkles className="h-5 w-5" />
            </div>
            <DialogTitle>بازتولید برنامه این پست</DialogTitle>
            <DialogDescription>
              در صورت نیاز، راهنمای بیشتری برای مدل بنویسید. خالی گذاشتن این
              بخش باعث بازتولید خودکار بر اساس اطلاعات فعلی می‌شود.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor={`rebuild-prompt-${post.id}`}>پرامپت اختیاری</Label>
              <span className="text-xs text-muted-foreground" aria-live="polite">
                {rebuildPrompt.length.toLocaleString("fa-IR")} / ۴۰۰۰
              </span>
            </div>
            <Textarea
              id={`rebuild-prompt-${post.id}`}
              rows={6}
              maxLength={4000}
              placeholder="مثلاً: عنوان رسمی‌تر باشد و کلیدواژه روی کنکور ریاضی تمرکز کند..."
              value={rebuildPrompt}
              onChange={(event) => setRebuildPrompt(event.target.value)}
              disabled={loadingAction === "rebuild"}
              autoFocus
            />
            <p className="text-xs leading-5 text-muted-foreground">
              عنوان، موضوع و کلیدواژه فعلی به‌صورت خودکار همراه این پرامپت برای
              مدل ارسال می‌شوند.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button onClick={handleRebuild} disabled={loadingAction === "rebuild"}>
              {loadingAction === "rebuild" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {loadingAction === "rebuild" ? "در حال بازتولید..." : "شروع بازتولید"}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleRebuildOpenChange(false)}
              disabled={loadingAction === "rebuild"}
            >
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent dir="rtl" className="text-right sm:max-w-md">
          <AlertDialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <Trash2 className="h-5 w-5" />
            </div>
            <AlertDialogTitle>
              {isPublished ? "حذف پست از آرشیو" : "حذف پست برنامه‌ریزی‌شده"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isPublished
                ? `آیا از حذف پست «${post.title}» از آرشیو اطمینان دارید؟ این عملیات رکورد تقویم را پاکسازی می‌کند.`
                : `آیا از حذف پست «${post.title}» از تقویم محتوایی اطمینان دارید؟ این عملیات غیرقابل بازگشت است.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={loadingAction === "delete"}
            >
              {loadingAction === "delete" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {loadingAction === "delete"
                ? "در حال حذف..."
                : isPublished
                ? "حذف از آرشیو"
                : "حذف پست"}
            </Button>
            <AlertDialogCancel disabled={loadingAction === "delete"}>
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function PlannerClient({ posts, currentDate }: PlannerClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [postsList, setPostsList] = useState<PlannerPost[]>(posts);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"active" | "archive">("active");
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [loadingAction, setLoadingAction] = useState<TopAction>(null);

  // Custom Plan Dialog State
  const [customPlanOpen, setCustomPlanOpen] = useState(false);
  const [customPlanTab, setCustomPlanTab] = useState<"schedule" | "strategy" | "agent">("schedule");
  const [isSubmittingCustomPlan, setIsSubmittingCustomPlan] = useState(false);
  const [customCount, setCustomCount] = useState<number>(7);
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return toJalaliDateInput(tomorrow);
  });
  const [customScheduleTime, setCustomScheduleTime] = useState<string>("09:00");
  const [frequencyMode, setFrequencyMode] = useState<"daily" | "interval" | "weekdays" | "quotas">("daily");
  const [intervalDays, setIntervalDays] = useState<number>(2);
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([6, 0, 1, 2, 3, 4, 5]);
  const [dayQuotas, setDayQuotas] = useState<Record<number, number>>({
    6: 0, // شنبه
    0: 20, // یکشنبه
    1: 1, // دوشنبه
    2: 0, // سه‌شنبه
    3: 0, // چهارشنبه
    4: 0, // پنج‌شنبه
    5: 40, // جمعه
  });
  const [weeksCount, setWeeksCount] = useState<number>(1);
  const [timeSpreadMinutes, setTimeSpreadMinutes] = useState<number>(30);
  const [topicFocus, setTopicFocus] = useState<string>("");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [enableSearch, setEnableSearch] = useState<boolean>(true);
  const [targetAudience, setTargetAudience] = useState<string>("");
  const [tone, setTone] = useState<string>("");
  const [seedKeywords, setSeedKeywords] = useState<string>("");

  const totalQuotasPerWeek = Object.values(dayQuotas).reduce((sum, count) => sum + Number(count || 0), 0);
  const totalPlannedPosts = frequencyMode === "quotas" ? totalQuotasPerWeek * weeksCount : customCount;

  const handleCustomPlanSubmit = async () => {
    setIsSubmittingCustomPlan(true);
    try {
      let isoStartDate: string | undefined = undefined;
      if (customStartDate) {
        const parsed = parseJalaliDateTime(customStartDate, customScheduleTime || "09:00");
        if (parsed) {
          isoStartDate = parsed.toISOString();
        }
      }

      const isQuotasMode = frequencyMode === "quotas" && totalQuotasPerWeek > 0;

      const payload = {
        count: isQuotasMode ? totalPlannedPosts : customCount,
        startDate: isoStartDate,
        scheduleTime: customScheduleTime,
        scheduleDays: frequencyMode === "weekdays" ? selectedWeekdays : undefined,
        intervalDays: frequencyMode === "interval" ? intervalDays : 1,
        dayQuotas: isQuotasMode
          ? Object.fromEntries(Object.entries(dayQuotas).map(([k, v]) => [k, Number(v) || 0]))
          : undefined,
        weeksCount: isQuotasMode ? weeksCount : 1,
        timeSpreadMinutes: isQuotasMode ? timeSpreadMinutes : 30,
        topicFocus: topicFocus.trim() || undefined,
        customPrompt: customPrompt.trim() || undefined,
        enableSearch,
        targetAudience: targetAudience.trim() || undefined,
        tone: tone.trim() || undefined,
        seedKeywords: seedKeywords
          ? seedKeywords.split(/[,،]+/).map((s) => s.trim()).filter(Boolean)
          : undefined,
      };

      const result = await customPlanAction(payload);
      toast({
        title: result.success ? "برنامه‌ریزی موفق" : "خطا در برنامه‌ریزی",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });

      if (result.success) {
        setCustomPlanOpen(false);
        router.refresh();
      }
    } catch (error) {
      toast({
        title: "خطا در ثبت برنامه",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsSubmittingCustomPlan(false);
    }
  };

  useEffect(() => {
    setPostsList(posts);
    setSelectedIds((prev) =>
      prev.filter((id) =>
        posts.some(
          (p) => p.id === id && p.status !== "GENERATING"
        )
      )
    );
  }, [posts]);

  const stats = postsList.reduce(
    (result, post) => {
      result.total += 1;
      if (post.status === "PUBLISHED") result.published += 1;
      else if (post.status === "GENERATING") result.generating += 1;
      else if (post.status === "FAILED") result.failed += 1;
      else if (post.status === "WAITING_APPROVAL" || post.status === "WAITING_REVIEW") result.pending += 1;
      else result.pending += 1;
      return result;
    },
    { total: 0, pending: 0, published: 0, generating: 0, failed: 0 }
  );

  const activePosts = postsList.filter((p) => p.status !== "PUBLISHED");
  const archivedPosts = postsList.filter((p) => p.status === "PUBLISHED");
  const currentDisplayPosts = activeTab === "active" ? activePosts : archivedPosts;

  const selectablePosts = currentDisplayPosts.filter(
    (p) => p.status !== "GENERATING"
  );
  const isAllSelected =
    selectablePosts.length > 0 &&
    selectablePosts.every((p) => selectedIds.includes(p.id));
  const hasPendingTasks = activePosts.some(
    (p) =>
      p.status === "PENDING" ||
      p.status === "FAILED" ||
      p.status === "WAITING_APPROVAL"
  );

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectablePosts.map((p) => p.id));
    }
  };

  const handleDeleteSuccess = (deletedId: string) => {
    setPostsList((prev) => prev.filter((p) => p.id !== deletedId));
    setSelectedIds((prev) => prev.filter((id) => id !== deletedId));
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    setIsBatchDeleting(true);
    try {
      const result = await batchDeleteScheduledPostsAction(selectedIds);
      toast({
        title: result.success ? "عملیات موفق" : "عملیات ناموفق",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      if (result.success) {
        const removed = new Set(selectedIds);
        setPostsList((prev) => prev.filter((p) => !removed.has(p.id)));
        setSelectedIds([]);
        setBatchDeleteOpen(false);
        router.refresh();
      }
    } catch (error) {
      toast({
        title: "عملیات ناموفق",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const handleClearAllPending = async () => {
    setIsBatchDeleting(true);
    try {
      const result = await deleteAllPendingScheduledPostsAction();
      toast({
        title: result.success ? "عملیات موفق" : "عملیات ناموفق",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      if (result.success) {
        setPostsList((prev) =>
          prev.filter((p) => p.status === "GENERATING" || p.status === "PUBLISHED")
        );
        setSelectedIds([]);
        setClearAllOpen(false);
        router.refresh();
      }
    } catch (error) {
      toast({
        title: "عملیات ناموفق",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const [isStoppingAll, setIsStoppingAll] = useState(false);

  const handleStopAllGenerating = async () => {
    setIsStoppingAll(true);
    try {
      const result = await stopAllGeneratingScheduledPostsAction();
      toast({
        title: result.success ? "عملیات موفق" : "عملیات ناموفق",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      if (result.success) {
        setPostsList((prev) =>
          prev.map((p) => (p.status === "GENERATING" ? { ...p, status: "PENDING" } : p))
        );
        router.refresh();
      }
    } catch (error) {
      toast({
        title: "عملیات ناموفق",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsStoppingAll(false);
    }
  };

  const runTopAction = async (
    action: Exclude<TopAction, null>,
    operation: () => Promise<{ success: boolean; message: string; runId?: string }>
  ) => {
    setLoadingAction(action);
    try {
      const result = await operation();
      toast({
        title: result.success ? "عملیات موفق" : "عملیات ناموفق",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      if (result.success && result.runId) {
        router.push(`/admin/ai/runs/${result.runId}`);
      } else {
        router.refresh();
      }
    } catch (error) {
      toast({
        title: "عملیات ناموفق",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const isTopActionRunning = loadingAction !== null;

  return (
    <main
      className="mx-auto max-w-7xl space-y-6 p-4 text-right font-sans sm:p-6 lg:p-8"
      dir="rtl"
    >
      <section className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-bl from-primary/10 via-card to-card p-5 shadow-sm sm:p-7">
        <div
          aria-hidden="true"
          className="absolute -left-16 -top-20 h-52 w-52 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <CalendarDays className="h-4 w-4" />
              </span>
              مرکز فرمان محتوای جهت
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                تقویم محتوایی
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                از تحقیق ترند تا انتشار، برنامه هفتگی مقالات را در یک نمای شفاف
                مدیریت کنید.
              </p>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" />
              امروز {jalaliDateFormatter.format(new Date(currentDate))}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link href="/admin/planner/new">
              <Button
                className="h-11 w-full sm:w-auto gap-2 bg-gradient-to-r from-primary via-primary/90 to-violet-600 px-5 text-white shadow-md shadow-primary/25 hover:opacity-95"
                disabled={isTopActionRunning}
              >
                <Sparkles className="h-4 w-4" />
                برنامه‌ریزی محتوا
              </Button>
            </Link>
            <Button
              variant="secondary"
              className="h-11 gap-2 px-4 border border-border/70"
              onClick={() => runTopAction("publish-today", publishTodayAction)}
              disabled={isTopActionRunning}
            >
              {loadingAction === "publish-today" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Rocket className="h-4 w-4" />
              )}
              {loadingAction === "publish-today"
                ? "در حال انتشار پست امروز..."
                : "انتشار پست امروز"}
            </Button>
          </div>
        </div>
      </section>

      <section
        aria-label="خلاصه وضعیت برنامه"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <SummaryCard
          label="کل برنامه"
          value={stats.total}
          icon={FileText}
          onClick={() => {
            setActiveTab("active");
            setSelectedIds([]);
          }}
          active={activeTab === "active"}
        />
        <SummaryCard
          label="در صف انتشار"
          value={stats.pending}
          icon={CircleDashed}
          iconClass="text-blue-500"
          onClick={() => {
            setActiveTab("active");
            setSelectedIds([]);
          }}
          active={activeTab === "active"}
        />
        <SummaryCard
          label="در حال پردازش"
          value={stats.generating}
          icon={Loader2}
          iconClass={
            stats.generating
              ? "animate-spin text-amber-500"
              : "text-amber-500"
          }
          onClick={() => {
            setActiveTab("active");
            setSelectedIds([]);
          }}
          active={activeTab === "active"}
        />
        <SummaryCard
          label="آرشیو / تکمیل‌شده‌ها"
          value={stats.published}
          icon={Archive}
          iconClass="text-emerald-500"
          note={
            stats.published > 0
              ? `${stats.published.toLocaleString("fa-IR")} پست در آرشیو`
              : undefined
          }
          onClick={() => {
            setActiveTab("archive");
            setSelectedIds([]);
          }}
          active={activeTab === "archive"}
        />
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={activeTab}
            onValueChange={(val) => {
              setActiveTab(val as "active" | "archive");
              setSelectedIds([]);
            }}
          >
            <TabsList className="h-10 bg-muted/60 p-1">
              <TabsTrigger value="active" className="gap-2 px-3 text-xs sm:text-sm">
                <CalendarDays className="h-4 w-4" />
                برنامه جاری و پیش‌رو
                <Badge variant="secondary" className="h-5 px-1.5 text-[11px] font-mono">
                  {activePosts.length.toLocaleString("fa-IR")}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="archive" className="gap-2 px-3 text-xs sm:text-sm">
                <Archive className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                آرشیو و تکمیل‌شده‌ها
                <Badge
                  variant={activeTab === "archive" ? "default" : "secondary"}
                  className="h-5 px-1.5 text-[11px] font-mono"
                >
                  {archivedPosts.length.toLocaleString("fa-IR")}
                </Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            {stats.generating > 0 && (
              <Button
                variant="destructive"
                size="sm"
                className="h-8 gap-1.5 text-xs font-medium shadow-sm shadow-destructive/20"
                onClick={handleStopAllGenerating}
                disabled={isStoppingAll}
              >
                {isStoppingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Square className="h-3.5 w-3.5 fill-current" />
                )}
                توقف تمام پردازش‌ها ({stats.generating.toLocaleString("fa-IR")})
              </Button>
            )}
            {activeTab === "active" && hasPendingTasks && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
                onClick={() => setClearAllOpen(true)}
                disabled={isBatchDeleting}
              >
                <Trash2 className="h-3.5 w-3.5" />
                لغو کل وظایف در صف
              </Button>
            )}
            <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs">
              {currentDisplayPosts.length.toLocaleString("fa-IR")} مورد در {activeTab === "active" ? "برنامه جاری" : "آرشیو"}
            </Badge>
          </div>
        </div>

        {/* Selection & Batch Action Toolbar */}
        {selectablePosts.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 sm:px-4 sm:py-2.5">
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSelectAll}
                className="h-8 gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {isAllSelected ? (
                  <CheckSquare className="h-4 w-4 text-primary" />
                ) : (
                  <Square className="h-4 w-4" />
                )}
                {isAllSelected ? "لغو انتخاب همه" : "انتخاب همه"}
              </Button>
              {selectedIds.length > 0 && (
                <span className="text-xs font-semibold text-primary">
                  {selectedIds.length.toLocaleString("fa-IR")} مورد انتخاب شده
                </span>
              )}
            </div>

            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-8 gap-1.5 text-xs shadow-sm flex-1 sm:flex-initial"
                  onClick={() => setBatchDeleteOpen(true)}
                  disabled={isBatchDeleting}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف انتخاب‌شده‌ها ({selectedIds.length.toLocaleString("fa-IR")})
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1 text-xs text-muted-foreground"
                  onClick={() => setSelectedIds([])}
                  disabled={isBatchDeleting}
                >
                  <X className="h-3.5 w-3.5" />
                  انصراف
                </Button>
              </div>
            )}
          </div>
        )}

        {currentDisplayPosts.length === 0 ? (
          <Card className="border-2 border-dashed border-border/70 bg-card/50">
            <CardContent className="flex flex-col items-center px-6 py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                {activeTab === "active" ? (
                  <CalendarDays className="h-8 w-8" />
                ) : (
                  <Archive className="h-8 w-8" />
                )}
              </div>
              <h3 className="mt-5 text-lg font-bold">
                {activeTab === "active"
                  ? "هیچ پست فعالی در صف انتشار وجود ندارد"
                  : "آرشیو خالی است"}
              </h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                {activeTab === "active"
                  ? "تمامی پست‌ها منتشر شده‌اند یا هنوز برنامه‌ای تولید نشده است. می‌توانید یک برنامه هفتگی جدید بسازید."
                  : "پست‌ها پس از انتشار خودکار یا دستی به بخش آرشیو منتقل می‌شوند."}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {activeTab === "active" ? (
                  <>
                    <Button
                      className="gap-2"
                      onClick={() =>
                        runTopAction("research", researchWeeklyPlanAction)
                      }
                      disabled={isTopActionRunning}
                    >
                      {loadingAction === "research" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      ساخت برنامه هفتگی
                    </Button>
                    {archivedPosts.length > 0 && (
                      <Button
                        variant="outline"
                        className="gap-2"
                        onClick={() => setActiveTab("archive")}
                      >
                        <Archive className="h-4 w-4" />
                        مشاهده آرشیو ({archivedPosts.length.toLocaleString("fa-IR")} پست تکمیل‌شده)
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => setActiveTab("active")}
                  >
                    <CalendarDays className="h-4 w-4" />
                    مشاهده برنامه جاری
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {currentDisplayPosts.map((post, index) => (
              <PlannerPostCard
                key={post.id}
                post={post}
                index={index}
                isSelected={selectedIds.includes(post.id)}
                onToggleSelect={handleToggleSelect}
                onDeleteSuccess={handleDeleteSuccess}
              />
            ))}
          </div>
        )}
      </section>

      {/* Batch Delete Confirmation Dialog */}
      <AlertDialog open={batchDeleteOpen} onOpenChange={setBatchDeleteOpen}>
        <AlertDialogContent dir="rtl" className="text-right sm:max-w-md">
          <AlertDialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <Trash2 className="h-5 w-5" />
            </div>
            <AlertDialogTitle>حذف گروهی پست‌ها</AlertDialogTitle>
            <AlertDialogDescription>
              آیا از حذف {selectedIds.length.toLocaleString("fa-IR")} پست
              انتخاب‌شده از تقویم محتوایی اطمینان دارید؟ این عملیات غیرقابل بازگشت
              است.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <Button
              variant="destructive"
              onClick={handleBatchDelete}
              disabled={isBatchDeleting}
            >
              {isBatchDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {isBatchDeleting ? "در حال حذف..." : "حذف پست‌های انتخاب‌شده"}
            </Button>
            <AlertDialogCancel disabled={isBatchDeleting}>
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clear All Pending Confirmation Dialog */}
      <AlertDialog open={clearAllOpen} onOpenChange={setClearAllOpen}>
        <AlertDialogContent dir="rtl" className="text-right sm:max-w-md">
          <AlertDialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <Trash2 className="h-5 w-5" />
            </div>
            <AlertDialogTitle>لغو و پاکسازی کل وظایف در صف</AlertDialogTitle>
            <AlertDialogDescription>
              آیا مطمئن هستید که می‌خواهید تمامی پست‌های برنامه‌ریزی‌شده در صف را
              حذف کنید؟ پست‌های منتشرشده یا در حال تولید حذف نخواهند شد.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <Button
              variant="destructive"
              onClick={handleClearAllPending}
              disabled={isBatchDeleting}
            >
              {isBatchDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {isBatchDeleting ? "در حال حذف..." : "تأیید و پاکسازی تقویم"}
            </Button>
            <AlertDialogCancel disabled={isBatchDeleting}>
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Customizable Plan Modal */}
      <Dialog open={customPlanOpen} onOpenChange={setCustomPlanOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto p-0 gap-0 border-border/80 shadow-2xl rounded-[32px]" dir="rtl">
          {/* Header Banner */}
          <div className="p-6 sm:p-7 border-b border-border/40 bg-gradient-to-b from-card to-muted/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-[20px] bg-[#0381fe]/10 text-[#0381fe] shadow-xs shrink-0">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div>
                  <DialogTitle className="text-lg sm:text-xl font-black text-foreground">
                    طراحی و برنامه‌ریزی هوشمند سفارشی محتوا
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    شخصی‌سازی ظرفیت روزانه، پرامپت اختصاصی ایجنت تحقیق و قابلیت‌های جستجوی زنده وب
                  </DialogDescription>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center shrink-0">
                <span className="font-mono text-xs font-bold px-3 py-1 bg-[#0381fe] text-white rounded-full shadow-xs">
                  {totalPlannedPosts.toLocaleString("fa-IR")} مقاله انتخابی
                </span>
                <span className="text-[11px] text-muted-foreground mt-1 font-mono">
                  شروع از: {customStartDate || "فردا"}
                </span>
              </div>
            </div>

            {/* 3-Step / 3-Tab Navigator */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[22px] bg-muted/40 border border-border/50">
              <button
                type="button"
                onClick={() => setCustomPlanTab("schedule")}
                className={`flex items-center justify-center gap-2 py-2.5 px-2 rounded-[18px] text-xs font-bold transition-all ${
                  customPlanTab === "schedule"
                    ? "bg-card text-[#0381fe] shadow-xs ring-1 ring-border/70"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/40"
                }`}
              >
                <CalendarDays className="h-4 w-4" />
                <span className="truncate">۱. زمان‌بندی و سهمیه</span>
                <span className="hidden md:inline-flex font-mono text-[10px] px-2 py-0.5 rounded-full bg-muted text-foreground">
                  {totalPlannedPosts} پست
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCustomPlanTab("strategy")}
                className={`flex items-center justify-center gap-2 py-2.5 px-2 rounded-[18px] text-xs font-bold transition-all ${
                  customPlanTab === "strategy"
                    ? "bg-card text-[#7122fa] shadow-xs ring-1 ring-border/70"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/40"
                }`}
              >
                <Compass className="h-4 w-4" />
                <span className="truncate">۲. استراتژی و پرامپت</span>
                {topicFocus && <span className="h-2 w-2 rounded-full bg-[#00c9a7] ring-2 ring-[#00c9a7]/20" />}
              </button>

              <button
                type="button"
                onClick={() => setCustomPlanTab("agent")}
                className={`flex items-center justify-center gap-2 py-2.5 px-2 rounded-[18px] text-xs font-bold transition-all ${
                  customPlanTab === "agent"
                    ? "bg-card text-[#00c9a7] shadow-xs ring-1 ring-border/70"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/40"
                }`}
              >
                <Globe className="h-4 w-4" />
                <span className="truncate">۳. ابزارها و سئو</span>
                {enableSearch && (
                  <span className="hidden md:inline-flex text-[10px] px-2 py-0.5 rounded-full text-[#00c9a7] border border-[#00c9a7]/30 bg-[#00c9a7]/10 font-bold">
                    وب زنده
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Tab Content Body */}
          <div className="p-6 sm:p-8 space-y-6">
            {/* TAB 1: SCHEDULING & DAY QUOTAS */}
            {customPlanTab === "schedule" && (
              <div className="space-y-6 animate-in fade-in-50 duration-200">
                {/* Mode Selector Cards */}
                <div className="space-y-2.5">
                  <Label className="text-xs font-bold text-foreground">
                    انتخاب الگوی انتشار و سهمیه‌بندی:
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { id: "daily", label: "روزانه متوالی", desc: "تعداد ثابت در روزهای متوالی", icon: CalendarDays },
                      { id: "interval", label: "فاصله‌دار", desc: "یک روز در میان یا هر X روز", icon: Clock3 },
                      { id: "weekdays", label: "روزهای انتخابی", desc: "توزیع مساوی در روزهای هفته", icon: SlidersHorizontal },
                      { id: "quotas", label: "سهمیه اختصاصی هر روز", desc: "تعداد مستقل برای هر روز", icon: Layers, highlight: true },
                    ].map((mode) => {
                      const Icon = mode.icon;
                      const isSelected = frequencyMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setFrequencyMode(mode.id as any)}
                          className={`flex flex-col items-start p-4 rounded-[22px] border text-right transition-all ${
                            isSelected
                              ? "border-[#0381fe] bg-[#0381fe]/10 ring-1 ring-[#0381fe]/30 shadow-xs"
                              : "border-border/70 bg-card hover:bg-muted/40 hover:border-border"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <div className={`p-2 rounded-[12px] ${isSelected ? "bg-[#0381fe]/20 text-[#0381fe]" : "bg-muted text-muted-foreground"}`}>
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="text-xs font-bold text-foreground">{mode.label}</span>
                          </div>
                          <span className="text-[11px] text-muted-foreground leading-relaxed">{mode.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Standard Slider (when not in quotas mode) */}
                {frequencyMode !== "quotas" && (
                  <div className="rounded-[24px] border border-border/70 bg-card p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-bold text-foreground">تعداد کل مقالات:</Label>
                      <span className="font-mono text-sm font-bold px-3 py-1 bg-[#0381fe]/10 text-[#0381fe] border border-[#0381fe]/20 rounded-full">
                        {customCount.toLocaleString("fa-IR")} پست
                      </span>
                    </div>

                    <div className="pt-2 px-1">
                      <Slider
                        value={[customCount]}
                        min={1}
                        max={50}
                        step={1}
                        onValueChange={(vals) => setCustomCount(vals[0])}
                      />
                    </div>

                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      <span className="text-xs text-muted-foreground ml-1">پیش‌فرض‌ها:</span>
                      {[
                        { count: 3, label: "۳ روز" },
                        { count: 7, label: "۷ روز (۱ هفته)" },
                        { count: 14, label: "۱۴ روز (۲ هفته)" },
                        { count: 21, label: "۲۱ روز (۳ هفته)" },
                        { count: 30, label: "۳۰ روز (۱ ماه)" },
                      ].map((item) => (
                        <button
                          key={item.count}
                          type="button"
                          className={`px-3 py-1.5 rounded-[16px] text-xs font-bold transition border ${
                            customCount === item.count
                              ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                              : "bg-muted/30 hover:bg-muted text-muted-foreground border-border/60"
                          }`}
                          onClick={() => setCustomCount(item.count)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Custom Weekday Quotas Matrix */}
                {frequencyMode === "quotas" && (
                  <div className="rounded-[28px] border border-border/70 bg-card p-6 space-y-5 shadow-xs">
                    {/* Quick Strategy Presets */}
                    <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-border/40">
                      <span className="text-xs font-bold flex items-center gap-2 text-foreground">
                        <Layers className="h-4 w-4 text-[#0381fe]" />
                        سهمیه‌بندی اختصاصی روزهای هفته:
                      </span>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-muted-foreground">سناریوهای آماده:</span>
                        <button
                          type="button"
                          className="px-3 py-1 rounded-[14px] border border-[#0381fe]/30 bg-[#0381fe]/5 text-[#0381fe] hover:bg-[#0381fe]/10 text-[11px] font-bold transition"
                          onClick={() =>
                            setDayQuotas({ 6: 0, 0: 20, 1: 1, 2: 0, 3: 0, 4: 0, 5: 40 })
                          }
                        >
                          ۲۰ یکشنبه، ۱ دوشنبه، ۴۰ جمعه
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1 rounded-[14px] border border-border/70 bg-card hover:bg-muted text-foreground text-[11px] font-bold transition"
                          onClick={() =>
                            setDayQuotas({ 6: 1, 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 })
                          }
                        >
                          متوازن (۱ در هر روز)
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1 rounded-[14px] border border-border/70 bg-card hover:bg-muted text-foreground text-[11px] font-bold transition"
                          onClick={() =>
                            setDayQuotas({ 6: 0, 0: 5, 1: 0, 2: 0, 3: 0, 4: 10, 5: 30 })
                          }
                        >
                          آخر هفته پرمحتوا
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1 rounded-[14px] text-muted-foreground hover:text-[#ff647c] hover:bg-[#ff647c]/10 text-[11px] font-bold transition flex items-center gap-1"
                          onClick={() =>
                            setDayQuotas({ 6: 0, 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })
                          }
                        >
                          <RotateCcw className="h-3 w-3" />
                          صفر کردن
                        </button>
                      </div>
                    </div>

                    {/* 7 Days Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {WEEKDAYS.map((day) => {
                        const count = dayQuotas[day.id] || 0;
                        const hasCount = count > 0;
                        return (
                          <div
                            key={day.id}
                            className={`rounded-[22px] border p-4 transition-all ${
                              hasCount
                                ? "border-[#0381fe]/50 bg-[#0381fe]/5 shadow-xs ring-1 ring-[#0381fe]/20"
                                : "border-border/60 bg-muted/20 opacity-80"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-xs font-bold text-foreground">{day.label}</span>
                              <span
                                className={`font-mono text-xs px-2.5 py-0.5 rounded-full font-bold ${
                                  hasCount ? "bg-[#0381fe] text-white" : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {count.toLocaleString("fa-IR")} پست
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                className="h-8 w-8 rounded-[12px] bg-card border border-border/70 hover:bg-muted font-bold text-sm transition flex items-center justify-center"
                                onClick={() =>
                                  setDayQuotas((prev) => ({
                                    ...prev,
                                    [day.id]: Math.max(0, (prev[day.id] || 0) - 1),
                                  }))
                                }
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={count}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                  setDayQuotas((prev) => ({ ...prev, [day.id]: val }));
                                }}
                                className="h-8 w-full text-center font-mono font-bold text-xs rounded-[14px] bg-muted/30 border border-border/70 outline-none focus:border-[#0381fe]"
                              />
                              <button
                                type="button"
                                className="h-8 w-8 rounded-[12px] bg-card border border-border/70 hover:bg-muted font-bold text-sm transition flex items-center justify-center"
                                onClick={() =>
                                  setDayQuotas((prev) => ({
                                    ...prev,
                                    [day.id]: Math.min(100, (prev[day.id] || 0) + 1),
                                  }))
                                }
                              >
                                +
                              </button>
                            </div>

                            {/* Preset Buttons */}
                            <div className="flex items-center gap-1 mt-3">
                              {[0, 1, 5, 10, 20, 40].map((presetVal) => (
                                <button
                                  key={presetVal}
                                  type="button"
                                  onClick={() =>
                                    setDayQuotas((prev) => ({ ...prev, [day.id]: presetVal }))
                                  }
                                  className={`text-[10px] rounded-[10px] px-1.5 py-0.5 border font-mono transition-colors flex-1 ${
                                    count === presetVal
                                      ? "bg-[#0381fe] text-white border-[#0381fe] font-bold shadow-xs"
                                      : "bg-card text-muted-foreground hover:bg-muted border-border/40"
                                  }`}
                                >
                                  {presetVal}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Formula Banner */}
                    <div className="rounded-[20px] border border-[#0381fe]/30 bg-[#0381fe]/5 p-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#0381fe] shrink-0" />
                        <span>
                          <strong>فرمول محاسبه:</strong> {totalQuotasPerWeek} مقاله در هفته × {weeksCount} هفته ={" "}
                          <strong className="text-[#0381fe] font-mono text-sm">{totalPlannedPosts}</strong> مقاله کل
                        </span>
                      </div>
                    </div>

                    {/* Weeks multiplier and time spacing */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground font-bold">تکرار دوره (تعداد هفته‌ها):</Label>
                        <div className="flex items-center gap-2">
                          {[1, 2, 3, 4].map((w) => (
                            <button
                              key={w}
                              type="button"
                              className={`h-8 text-xs flex-1 rounded-[16px] border font-bold transition ${
                                weeksCount === w
                                  ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                                  : "bg-card border-border/70 hover:bg-muted text-muted-foreground"
                              }`}
                              onClick={() => setWeeksCount(w)}
                            >
                              {w.toLocaleString("fa-IR")} هفته
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground font-bold">فاصله انتشار مقالات در یک روز:</Label>
                        <div className="flex items-center gap-2">
                          {[
                            { min: 15, label: "۱۵ د" },
                            { min: 30, label: "۳۰ د" },
                            { min: 45, label: "۴۵ د" },
                            { min: 60, label: "۱ س" },
                          ].map((item) => (
                            <button
                              key={item.min}
                              type="button"
                              className={`h-8 text-xs flex-1 rounded-[16px] border font-bold transition ${
                                timeSpreadMinutes === item.min
                                  ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                                  : "bg-card border-border/70 hover:bg-muted text-muted-foreground"
                              }`}
                              onClick={() => setTimeSpreadMinutes(item.min)}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Interval / Weekdays options */}
                {frequencyMode === "interval" && (
                  <div className="rounded-[22px] border border-border/70 bg-card p-4 flex items-center gap-3 shadow-xs">
                    <span className="text-xs text-muted-foreground font-bold">انتشار هر</span>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      className="w-20 h-9 text-center font-bold font-mono rounded-[14px] bg-muted/30 border border-border/70 outline-none"
                      value={intervalDays}
                      onChange={(e) => setIntervalDays(Number(e.target.value) || 1)}
                    />
                    <span className="text-xs text-muted-foreground font-bold">روز یکبار در تقویم چیده شود.</span>
                  </div>
                )}

                {frequencyMode === "weekdays" && (
                  <div className="rounded-[24px] border border-border/70 bg-card p-4 space-y-3 shadow-xs">
                    <Label className="text-xs text-muted-foreground font-bold">انتخاب روزهای فعال هفته:</Label>
                    <div className="flex flex-wrap gap-2">
                      {WEEKDAYS.map((day) => {
                        const isSelected = selectedWeekdays.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            className={`h-8 px-4 rounded-[16px] text-xs font-bold border transition ${
                              isSelected
                                ? "bg-[#0381fe] text-white border-[#0381fe] shadow-xs"
                                : "bg-muted/30 text-muted-foreground border-border/60 hover:bg-muted"
                            }`}
                            onClick={() => {
                              if (isSelected) {
                                if (selectedWeekdays.length > 1) {
                                  setSelectedWeekdays(selectedWeekdays.filter((id) => id !== day.id));
                                }
                              } else {
                                setSelectedWeekdays([...selectedWeekdays, day.id]);
                              }
                            }}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Date & Base Time Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2">
                    <Label htmlFor="custom-start-date" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <CalendarDays className="h-4 w-4 text-[#0381fe]" />
                      تاریخ شروع انتشار (شمسی)
                    </Label>
                    <input
                      id="custom-start-date"
                      dir="ltr"
                      inputMode="numeric"
                      className="w-full p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-left tabular-nums text-xs font-mono outline-none transition"
                      placeholder="۱۴۰۵/۰۱/۰۱"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="custom-schedule-time" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <Clock3 className="h-4 w-4 text-[#0381fe]" />
                      ساعت شروع انتشار روزانه
                    </Label>
                    <input
                      id="custom-schedule-time"
                      type="time"
                      dir="ltr"
                      className="w-full p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-left tabular-nums text-xs font-mono outline-none transition"
                      value={customScheduleTime}
                      onChange={(e) => setCustomScheduleTime(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TOPIC STRATEGY & RESEARCH PROMPT */}
            {customPlanTab === "strategy" && (
              <div className="space-y-6 animate-in fade-in-50 duration-200">
                <div className="space-y-2">
                  <Label htmlFor="custom-topic-focus" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                    <Compass className="h-4 w-4 text-[#7122fa]" />
                    موضوع محوری یا حوزه تمرکز تخصصی (Topic / Niche Focus)
                  </Label>
                  <input
                    id="custom-topic-focus"
                    placeholder="مثال: توسعه وب مدرن با Next.js 15 و React 19، نکات عمیق سئو و معماری هوش مصنوعی"
                    value={topicFocus}
                    onChange={(e) => setTopicFocus(e.target.value)}
                    className="w-full p-3.5 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition"
                  />
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    پلنر هوش مصنوعی تمام مقالات را متناسب با این حوزه محوری و نیازهای سئوی آن تنظیم می‌کند.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="custom-prompt-instructions" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <Wand2 className="h-4 w-4 text-[#7122fa]" />
                      دستورات و پرامپت اختصاصی برای ایجنت تحقیق (Research Prompt Directives)
                    </Label>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {customPrompt.length.toLocaleString("fa-IR")} کاراکتر
                    </span>
                  </div>

                  <textarea
                    id="custom-prompt-instructions"
                    rows={4}
                    placeholder="دستورات ویژه مدیر برای نگارش و پژوهش: مثال: از مثال‌های کاربردی و کدهای واقعی استفاده شود، لحن صمیمی و بدون کلی‌گویی باشد..."
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    className="w-full p-3.5 rounded-[22px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition resize-none leading-relaxed"
                  />

                  {/* Quick Directive Starters */}
                  <div className="space-y-2 pt-1">
                    <span className="text-[11px] text-muted-foreground font-bold">
                      پیشنهادات سریع برای افزودن به پرامپت (کلیک برای درج):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: "🎯 ساختار گام‌به‌گام", text: "مقالات ساختار گام‌به‌گام، سرفصل‌های شفاف، پیش‌نیازها و نکات کلیدی داشته باشند." },
                        { label: "💻 کدهای واقعی و مدرن", text: "از مثال‌های کدهای واقعی و مدرن با توضیح خط‌به‌خط استفاده شود." },
                        { label: "🚀 سئوی عمیق و کلمات LSI", text: "تمرکز ویژه روی کلمات کلیدی ثانویه LSI، ساختار H2/H3 بهینه و مقدمه جذاب با نرخ کلیک بالا." },
                        { label: "🤝 لحن انگیزشی و خودمانی", text: "لحن نگارش صمیمی، روان، پرانرژی و به دور از کلی‌گویی‌های خسته‌کننده باشد." },
                        { label: "📊 جداول مقایسه‌ای و آمار", text: "در هر مقاله حداقل یک جدول مقایسه‌ای کاربردی و داده‌های تحلیلی درج شود." },
                        { label: "❓ بخش سوالات متداول (FAQ)", text: "در انتهای هر مقاله ۵ سوال متداول پرتکرار کاربران همراه با پاسخ‌های کوتاه قرار گیرد." },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => {
                            setCustomPrompt((prev) => {
                              const separator = prev.trim() ? "\n" : "";
                              return prev + separator + chip.text;
                            });
                          }}
                          className="text-[11px] font-bold rounded-[16px] px-3 py-1.5 bg-muted/30 hover:bg-[#7122fa]/10 hover:text-[#7122fa] border border-border/60 transition text-right"
                        >
                          + {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <Label htmlFor="custom-seed-keywords" className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                    <Tag className="h-4 w-4 text-[#7122fa]" />
                    کلیدواژه‌های اولیه پیشنهادی (جدا شده با ویرگول)
                  </Label>
                  <input
                    id="custom-seed-keywords"
                    placeholder="مثال: ری‌اکت ۱۹، نکست جی‌اس، ایجنت‌های هوش مصنوعی، آموزش فرانت‌اند"
                    value={seedKeywords}
                    onChange={(e) => setSeedKeywords(e.target.value)}
                    className="w-full p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] text-xs outline-none transition"
                  />
                </div>
              </div>
            )}

            {/* TAB 3: AI CAPABILITIES & SEO SETTINGS */}
            {customPlanTab === "agent" && (
              <div className="space-y-6 animate-in fade-in-50 duration-200">
                {/* Web Search Card */}
                <div
                  className={`rounded-[26px] border p-6 transition-all ${
                    enableSearch
                      ? "border-[#00c9a7]/50 bg-[#00c9a7]/5 ring-1 ring-[#00c9a7]/20 shadow-xs"
                      : "border-border/70 bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`p-3 rounded-[18px] mt-0.5 ${
                          enableSearch
                            ? "bg-[#00c9a7]/15 text-[#00c9a7]"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Globe className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-foreground">
                            قابلیت جستجوی زنده وب (Live Web Search)
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                              enableSearch ? "bg-[#00c9a7] text-white" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {enableSearch ? "فعال" : "غیرفعال"}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                          {enableSearch
                            ? "ایجنت تحقیق مقالات رتبه ۱ تا ۱۰ گوگل، ترندهای روز، منابع انگلیسی و مستندات رسمی را به صورت زنده استخراج و استناددهی می‌کند."
                            : "ایجنت بدون ارسال درخواست وب و با تمرکز بر پایگاه دانش برند و داده‌های داخلی مدل کار می‌کند (تولید سریع‌تر)."}
                        </p>
                      </div>
                    </div>

                    <Switch checked={enableSearch} onCheckedChange={setEnableSearch} />
                  </div>
                </div>

                {/* Target Audience & Tone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2.5">
                    <Label htmlFor="custom-target-audience" className="text-xs font-bold text-foreground">
                      مخاطب هدف (Target Audience)
                    </Label>
                    <input
                      id="custom-target-audience"
                      placeholder="مثال: دانشجویان، برنامه‌نویسان"
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      className="w-full p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {["دانش‌پذیران و دانشجویان", "برنامه‌نویسان و متخصصان", "مدیران کسب‌وکار", "علاقه‌مندان به AI"].map(
                        (aud) => (
                          <button
                            key={aud}
                            type="button"
                            onClick={() => setTargetAudience(aud)}
                            className="text-[11px] font-bold rounded-[14px] px-2.5 py-1 bg-muted/30 text-muted-foreground hover:text-foreground border border-border/40 transition"
                          >
                            {aud}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <Label htmlFor="custom-tone" className="text-xs font-bold text-foreground">
                      لحن نگارش (Tone of Voice)
                    </Label>
                    <input
                      id="custom-tone"
                      placeholder="مثال: آموزشی و کاربردی، صمیمی"
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#00c9a7] focus:ring-1 focus:ring-[#00c9a7] text-xs outline-none transition"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {["آموزشی و کاربردی", "عمیق و تخصصی", "انگیزشی و صمیمی", "تحلیلی و تجاری"].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTone(t)}
                          className="text-[11px] font-bold rounded-[14px] px-2.5 py-1 bg-muted/30 text-muted-foreground hover:text-foreground border border-border/40 transition"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dialog Footer */}
          <DialogFooter className="p-5 sm:px-8 bg-muted/20 border-t border-border/40 flex-row items-center justify-between sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              {customPlanTab === "strategy" && (
                <button
                  type="button"
                  className="px-4 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                  onClick={() => setCustomPlanTab("schedule")}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span>مرحله قبل</span>
                </button>
              )}
              {customPlanTab === "agent" && (
                <button
                  type="button"
                  className="px-4 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                  onClick={() => setCustomPlanTab("strategy")}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span>مرحله قبل</span>
                </button>
              )}
              {customPlanTab === "schedule" && (
                <button
                  type="button"
                  className="px-4 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                  onClick={() => setCustomPlanTab("strategy")}
                >
                  <span>مرحله بعد (استراتژی)</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              )}
              {customPlanTab === "strategy" && (
                <button
                  type="button"
                  className="px-4 py-2.5 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                  onClick={() => setCustomPlanTab("agent")}
                >
                  <span>مرحله بعد (ابزارها)</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCustomPlanOpen(false)}
                disabled={isSubmittingCustomPlan}
                className="px-4 py-2.5 rounded-[20px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition disabled:opacity-50"
              >
                انصراف
              </button>

              <button
                type="button"
                className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2 disabled:opacity-50"
                onClick={handleCustomPlanSubmit}
                disabled={isSubmittingCustomPlan}
              >
                {isSubmittingCustomPlan ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {isSubmittingCustomPlan ? "در حال تحقیق و ثبت برنامه..." : `تولید ${totalPlannedPosts} مقاله و ثبت در تقویم`}
                </span>
              </button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  iconClass = "text-primary",
  note,
  onClick,
  active = false,
}: {
  label: string;
  value: number;
  icon: typeof FileText;
  iconClass?: string;
  note?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4 shadow-sm transition-all duration-200 ${
        onClick
          ? "cursor-pointer hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          : ""
      } ${
        active
          ? "border-primary/50 bg-primary/5 ring-1 ring-primary/30"
          : "border-border/60 bg-card"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Icon className={`h-4 w-4 ${iconClass}`} />
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-2xl font-black">{value.toLocaleString("fa-IR")}</p>
        {note ? (
          <span className="text-xs text-muted-foreground truncate">{note}</span>
        ) : null}
      </div>
    </div>
  );
}
