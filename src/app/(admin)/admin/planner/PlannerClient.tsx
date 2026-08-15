"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Calendar,
  Clock,
  Edit3,
  Loader2,
  RefreshCw,
  Rocket,
  Sparkles,
  Tag,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  editScheduledPostAction,
  publishScheduledPostAction,
  publishTodayAction,
  rebuildScheduledPostAction,
  researchWeeklyPlanAction,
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
}

type TopAction = "research" | "publish-today" | null;
type PostAction = "edit" | "rebuild" | "publish" | null;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "خطای پیش‌بینی‌نشده‌ای رخ داد.";
}

function toDateTimeLocal(isoDate: string): string {
  const date = new Date(isoDate);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "PUBLISHED":
      return (
        <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20">
          منتشر شده
        </Badge>
      );
    case "GENERATING":
      return (
        <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20 animate-pulse">
          در حال تولید...
        </Badge>
      );
    case "FAILED":
      return (
        <Badge className="bg-destructive/10 text-destructive border-destructive/20">
          عملیات ناموفق
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary" className="bg-muted text-muted-foreground">
          برنامه‌ریزی شده
        </Badge>
      );
  }
}

function PlannerPostCard({ post }: { post: PlannerPost }) {
  const router = useRouter();
  const { toast } = useToast();
  const [loadingAction, setLoadingAction] = useState<PostAction>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editValues, setEditValues] = useState(() => ({
    title: post.title,
    topic: post.topic,
    primaryKeyword: post.primaryKeyword,
    scheduledFor: toDateTimeLocal(post.scheduledFor),
  }));

  const scheduledDate = new Date(post.scheduledFor);
  const formattedDate = scheduledDate.toLocaleDateString("fa-IR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const formattedTime = scheduledDate.toLocaleTimeString("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const isPublished = post.status === "PUBLISHED";
  const isGenerating = post.status === "GENERATING";
  const isBusy = loadingAction !== null || isGenerating;

  const showResult = (success: boolean, message: string) => {
    toast({
      title: success ? "عملیات موفق" : "عملیات ناموفق",
      description: message,
      variant: success ? "default" : "destructive",
    });
  };

  const handleEditOpenChange = (open: boolean) => {
    setEditOpen(open);
    if (open) {
      setEditValues({
        title: post.title,
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
        scheduledFor: toDateTimeLocal(post.scheduledFor),
      });
    }
  };

  const handleEdit = async () => {
    setLoadingAction("edit");
    try {
      const scheduledFor = new Date(editValues.scheduledFor);
      if (Number.isNaN(scheduledFor.getTime())) {
        showResult(false, "تاریخ و زمان انتخاب‌شده معتبر نیست.");
        return;
      }

      const result = await editScheduledPostAction({
        id: post.id,
        ...editValues,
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
      const result = await rebuildScheduledPostAction(post.id);
      showResult(result.success, result.message);
      if (result.success) router.refresh();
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

  return (
    <>
      <Card className="overflow-hidden border border-border/60 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="bg-muted/30 pb-4 border-b border-border/40">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" />
                <span>{formattedDate} - ساعت {formattedTime}</span>
              </div>
              <CardTitle className="text-base font-semibold text-foreground pt-1">
                موضوع: «{post.topic}»
              </CardTitle>
              <p className="text-xs text-muted-foreground">{post.title}</p>
            </div>

            <StatusBadge status={post.status} />
          </div>
        </CardHeader>

        <CardContent className="pt-4 pb-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 bg-background px-3 py-1.5 rounded-md border border-border/50 text-muted-foreground">
            <Tag className="h-3.5 w-3.5 text-primary" />
            <span className="font-medium text-foreground">کلیدواژه اصلی:</span>
            <code className="font-mono text-primary font-semibold">
              {post.primaryKeyword}
            </code>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end pt-2 md:pt-0 border-t md:border-t-0 border-border/40">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs gap-1 hover:bg-muted"
              onClick={() => handleEditOpenChange(true)}
              disabled={isBusy}
            >
              <Edit3 className="h-3.5 w-3.5" />
              ویرایش
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1 border-border/60"
              onClick={handleRebuild}
              disabled={isBusy || isPublished}
            >
              {loadingAction === "rebuild" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {loadingAction === "rebuild" ? "در حال بازتولید..." : "بازتولید"}
            </Button>

            <Button
              size="sm"
              className="h-8 text-xs gap-1 bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={handlePublish}
              disabled={isBusy || isPublished}
            >
              {loadingAction === "publish" || isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Rocket className="h-3.5 w-3.5" />
              )}
              {loadingAction === "publish" || isGenerating
                ? "در حال انتشار..."
                : "انتشار فوری"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editOpen} onOpenChange={handleEditOpenChange}>
        <DialogContent dir="rtl" className="text-right sm:max-w-xl">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle>ویرایش پست برنامه‌ریزی‌شده</DialogTitle>
            <DialogDescription>
              اطلاعات موضوع، کلیدواژه و زمان انتشار را ویرایش کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <label htmlFor={`title-${post.id}`} className="text-xs font-medium">
                عنوان
              </label>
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

            <div className="space-y-1.5">
              <label htmlFor={`topic-${post.id}`} className="text-xs font-medium">
                موضوع
              </label>
              <Textarea
                id={`topic-${post.id}`}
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`keyword-${post.id}`}
                  className="text-xs font-medium"
                >
                  کلیدواژه اصلی
                </label>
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

              <div className="space-y-1.5">
                <label htmlFor={`date-${post.id}`} className="text-xs font-medium">
                  تاریخ و زمان انتشار
                </label>
                <Input
                  id={`date-${post.id}`}
                  type="datetime-local"
                  value={editValues.scheduledFor}
                  onChange={(event) =>
                    setEditValues((current) => ({
                      ...current,
                      scheduledFor: event.target.value,
                    }))
                  }
                  disabled={loadingAction === "edit"}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button onClick={handleEdit} disabled={loadingAction === "edit"}>
              {loadingAction === "edit" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {loadingAction === "edit" ? "در حال ذخیره..." : "ذخیره تغییرات"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setEditOpen(false)}
              disabled={loadingAction === "edit"}
            >
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PlannerClient({ posts }: PlannerClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loadingAction, setLoadingAction] = useState<TopAction>(null);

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
    <div className="p-6 max-w-6xl mx-auto space-y-8 font-sans text-right" dir="rtl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card p-6 rounded-xl border border-border/60 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-primary/10 text-primary rounded-lg">
              <Calendar className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              برنامه‌ریزی و تقویم محتوایی
            </h1>
          </div>
          <p className="text-sm text-muted-foreground pr-9">
            مدیریت برنامه‌ریزی هوشمند، تحقیق ترندها و زمان‌بندی خودکار انتشار مقالات آموزشی
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-end md:self-auto">
          <Button
            variant="outline"
            className="gap-2 border-border/80 hover:bg-muted/50 text-xs"
            onClick={() => runTopAction("research", researchWeeklyPlanAction)}
            disabled={isTopActionRunning}
          >
            {loadingAction === "research" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-accent" />
            )}
            {loadingAction === "research"
              ? "در حال تحقیق و برنامه‌ریزی..."
              : "تحقیق ترندها و تولید هفتگی"}
          </Button>

          <Button
            className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium"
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
              : "انتشار خودکار پست امروز"}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {posts.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2 border-border/60 bg-card/50">
            <div className="max-w-md mx-auto space-y-4">
              <div className="p-4 bg-muted inline-block rounded-full">
                <Calendar className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold">هیچ پستی برنامه‌ریزی نشده است</h3>
              <p className="text-sm text-muted-foreground">
                برای تحلیل ترندهای آموزشی روز و ایجاد خودکار جدول محتوایی ۷ روز آینده، روی دکمه «تحقیق ترندها» کلیک کنید.
              </p>
            </div>
          </Card>
        ) : (
          posts.map((post) => <PlannerPostCard key={post.id} post={post} />)
        )}
      </div>
    </div>
  );
}
