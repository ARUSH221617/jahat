"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  parseJalaliDateTime,
  toJalaliDateInput,
  toTimeInput,
} from "@/lib/jalali-date";
import {
  AlertTriangle,
  Archive,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  CircleDashed,
  Clock3,
  Edit3,
  FileText,
  Loader2,
  RefreshCw,
  Rocket,
  Sparkles,
  Square,
  Tag,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  batchDeleteScheduledPostsAction,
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
      router.refresh();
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
    operation: () => Promise<{ success: boolean; message: string }>
  ) => {
    setLoadingAction(action);
    try {
      const result = await operation();
      toast({
        title: result.success ? "عملیات موفق" : "عملیات ناموفق",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      router.refresh();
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
            <Button
              variant="outline"
              className="h-11 gap-2 bg-background/70 px-4 backdrop-blur-sm"
              onClick={() => runTopAction("research", researchWeeklyPlanAction)}
              disabled={isTopActionRunning}
            >
              {loadingAction === "research" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-violet-500" />
              )}
              {loadingAction === "research"
                ? "در حال تحقیق و برنامه‌ریزی..."
                : "تحقیق و تولید برنامه هفتگی"}
            </Button>
            <Button
              className="h-11 gap-2 px-4 shadow-sm shadow-primary/20"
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-4 py-2.5">
            <div className="flex items-center gap-3">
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
              <div className="flex items-center gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-8 gap-1.5 text-xs shadow-sm"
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
