"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  FileText,
  Trash2,
  Edit,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  ShieldCheck,
  Search,
  Filter,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  ImageIcon,
  Film,
  Music,
  Plus,
  Send,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Badge } from "@/components/ui/admin/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/admin/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/admin/dialog";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/admin/select";
import { Label } from "@/components/ui/admin/label";

interface MediaRequestItem {
  id: string;
  mediaUrl: string;
  mediaKey: string | null;
  action: "DELETE" | "EDIT" | "RENAME";
  data: any;
  reason: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  userId: string;
  user: {
    id: string;
    name: string | null;
    mobile: string;
    avatar: string | null;
    role: string;
  };
  reviewerId: string | null;
  reviewer: {
    id: string;
    name: string | null;
    mobile: string;
  } | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export function MediaRequestsClient({
  currentUserId,
  currentUserRole,
  canApprove,
}: {
  currentUserId: string;
  currentUserRole: string;
  canApprove: boolean;
}) {
  const [requests, setRequests] = useState<MediaRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [myOnly, setMyOnly] = useState<boolean>(!canApprove);
  const [searchQuery, setSearchQuery] = useState("");
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 });

  // Modals state
  const [approveTarget, setApproveTarget] = useState<MediaRequestItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<MediaRequestItem | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Create Request Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createMediaUrl, setCreateMediaUrl] = useState("");
  const [createAction, setCreateAction] = useState<"DELETE" | "EDIT" | "RENAME">("DELETE");
  const [createReason, setCreateReason] = useState("");
  const [createNewFilename, setCreateNewFilename] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("status", statusFilter);
      if (actionFilter !== "ALL") params.append("action", actionFilter);
      if (myOnly) params.append("myOnly", "true");

      const res = await fetch(`/api/admin/media/requests?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در دریافت درخواست‌های رسانه");

      const data = await res.json();
      setRequests(data.requests || []);
      if (data.counts) setCounts(data.counts);
    } catch (error: any) {
      console.error(error);
      toast.error("خطا در بارگذاری لیست درخواست‌های رسانه");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, actionFilter, myOnly]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleApprove = async () => {
    if (!approveTarget) return;
    setProcessingId(approveTarget.id);
    try {
      const res = await fetch(`/api/admin/media/requests/${approveTarget.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تایید درخواست");

      toast.success(data.message || "درخواست با موفقیت تایید و اجرا شد");
      setApproveTarget(null);
      fetchRequests();
    } catch (error: any) {
      toast.error(error.message || "خطا در تایید درخواست");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      const res = await fetch(`/api/admin/media/requests/${rejectTarget.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: rejectNote }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در رد درخواست");

      toast.success(data.message || "درخواست با موفقیت رد شد");
      setRejectTarget(null);
      setRejectNote("");
      fetchRequests();
    } catch (error: any) {
      toast.error(error.message || "خطا در رد درخواست");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCancelRequest = async (id: string) => {
    if (!confirm("آیا از حذف/لغو این درخواست اطمینان دارید؟")) return;
    setProcessingId(id);
    try {
      const res = await fetch(`/api/admin/media/requests/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در لغو درخواست");

      toast.success("درخواست با موفقیت لغو شد");
      fetchRequests();
    } catch (error: any) {
      toast.error(error.message || "خطا در لغو درخواست");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createMediaUrl) {
      toast.error("لطفاً آدرس رسانه را وارد کنید");
      return;
    }
    setSubmitting(true);
    try {
      const payload: any = {
        mediaUrl: createMediaUrl,
        action: createAction,
        reason: createReason,
      };
      if (createAction === "RENAME" && createNewFilename) {
        payload.data = { newFilename: createNewFilename };
      }

      const res = await fetch("/api/admin/media/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ثبت درخواست");

      toast.success(data.message || "درخواست شما با موفقیت ثبت شد");
      setIsCreateOpen(false);
      setCreateMediaUrl("");
      setCreateReason("");
      setCreateNewFilename("");
      fetchRequests();
    } catch (error: any) {
      toast.error(error.message || "خطا در ثبت درخواست");
    } finally {
      setSubmitting(false);
    }
  };

  // Filter requests by search query
  const filteredRequests = requests.filter((req) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      req.mediaUrl.toLowerCase().includes(q) ||
      (req.reason && req.reason.toLowerCase().includes(q)) ||
      (req.user.name && req.user.name.toLowerCase().includes(q)) ||
      req.user.mobile.includes(q)
    );
  });

  const getMediaIcon = (url: string) => {
    const lower = url.toLowerCase();
    if (lower.match(/\.(jpg|jpeg|png|webp|gif|svg|avif)$/) || lower.includes("image")) {
      return <ImageIcon className="h-5 w-5 text-blue-500" />;
    }
    if (lower.match(/\.(mp4|webm|mov|mkv)$/) || lower.includes("video")) {
      return <Film className="h-5 w-5 text-purple-500" />;
    }
    if (lower.match(/\.(mp3|wav|ogg|m4a)$/) || lower.includes("audio")) {
      return <Music className="h-5 w-5 text-amber-500" />;
    }
    return <FileText className="h-5 w-5 text-emerald-500" />;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-4 font-sans text-right sm:p-6 lg:p-8" dir="rtl">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-bl from-primary/10 via-card to-card p-6 shadow-sm sm:p-8">
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Link
                href="/admin/media"
                className="flex items-center gap-1 hover:underline text-muted-foreground hover:text-primary transition-colors"
              >
                کتابخانه رسانه‌ها
                <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              </Link>
              <span>/</span>
              <span className="flex h-7 items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-primary">
                <ShieldCheck className="h-4 w-4" />
                صف بازبینی و تایید رسانه‌ها
              </span>
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                درخواست‌های تایید و تغییر رسانه
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                مدیریت و گردش کار بازبینی درخواست‌های حذف، تغییر نام و ویرایش فایل‌های رسانه‌ای نویسندگان و سوپر نویسندگان سامانه.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/admin/media/encoding">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-xs h-10"
              >
                <Film className="h-4 w-4" />
                انکودینگ ویدیو
              </Button>
            </Link>

            <Button
              variant="outline"
              size="sm"
              className="gap-2 text-xs h-10"
              onClick={fetchRequests}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              تازه‌سازی
            </Button>
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="gap-2 text-xs font-semibold h-10 shadow-md shadow-primary/20"
            >
              <Plus className="h-4 w-4" />
              ثبت درخواست جدید
            </Button>
          </div>
        </div>
      </section>

      {/* KPI Status Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusFilter}
          onValueChange={(val) => setStatusFilter(val)}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid grid-cols-4 w-full sm:w-auto h-10">
            <TabsTrigger value="PENDING" className="gap-2 text-xs">
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              در انتظار ({counts.pending.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="APPROVED" className="gap-2 text-xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              تایید شده ({counts.approved.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="REJECTED" className="gap-2 text-xs">
              <XCircle className="h-3.5 w-3.5 text-destructive" />
              رد شده ({counts.rejected.toLocaleString("fa-IR")})
            </TabsTrigger>
            <TabsTrigger value="ALL" className="gap-2 text-xs">
              همه ({counts.total.toLocaleString("fa-IR")})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {canApprove && (
          <div className="flex items-center gap-2">
            <Button
              variant={myOnly ? "default" : "outline"}
              size="sm"
              className="h-9 text-xs gap-1.5"
              onClick={() => setMyOnly(!myOnly)}
            >
              <User className="h-3.5 w-3.5" />
              {myOnly ? "نمایش همه درخواست‌ها" : "فقط درخواست‌های من"}
            </Button>
          </div>
        )}
      </div>

      {/* Search & Action Filter Bar */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در آدرس، نام درخواست‌دهنده، علت و..."
            className="pr-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-40 text-xs h-9">
              <SelectValue placeholder="نوع عملیات" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              <SelectItem value="ALL">همه عملیات‌ها</SelectItem>
              <SelectItem value="DELETE">حذف رسانه</SelectItem>
              <SelectItem value="RENAME">تغییر نام</SelectItem>
              <SelectItem value="EDIT">ویرایش</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* Request List Items */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">در حال بارگذاری درخواست‌های رسانه...</p>
        </div>
      ) : filteredRequests.length === 0 ? (
        <Card className="border-dashed p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <CheckCircle2 className="h-7 w-7 text-emerald-500" />
          </div>
          <h3 className="mt-4 text-base font-bold">هیچ درخواستی در این بخش وجود ندارد</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            تمامی درخواست‌های رسانه‌ای در این وضعیت بررسی شده‌اند یا هنوز درخواستی ثبت نشده است.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredRequests.map((req) => {
            const isImage = req.mediaUrl.match(/\.(jpg|jpeg|png|webp|gif|avif)$/i);
            const isOwner = req.userId === currentUserId;

            return (
              <Card
                key={req.id}
                className="overflow-hidden border-border/70 shadow-sm transition-all hover:border-primary/30"
              >
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  {/* Media Thumbnail & Details */}
                  <div className="flex items-start gap-4">
                    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/50">
                      {isImage ? (
                        <Image
                          src={req.mediaUrl}
                          alt="Media Preview"
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        getMediaIcon(req.mediaUrl)
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {req.action === "DELETE" && (
                          <Badge variant="destructive" className="gap-1 text-[11px] px-2 py-0.5">
                            <Trash2 className="h-3 w-3" />
                            درخواست حذف
                          </Badge>
                        )}
                        {req.action === "RENAME" && (
                          <Badge variant="secondary" className="gap-1 text-[11px] px-2 py-0.5 bg-blue-500/10 text-blue-600 border-blue-200">
                            <Edit className="h-3 w-3" />
                            تغییر نام
                          </Badge>
                        )}
                        {req.action === "EDIT" && (
                          <Badge variant="secondary" className="gap-1 text-[11px] px-2 py-0.5 bg-amber-500/10 text-amber-600 border-amber-200">
                            <Edit className="h-3 w-3" />
                            ویرایش محتوا
                          </Badge>
                        )}

                        {req.status === "PENDING" && (
                          <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-200">
                            در انتظار بررسی
                          </Badge>
                        )}
                        {req.status === "APPROVED" && (
                          <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-200">
                            تایید و اجرا شده
                          </Badge>
                        )}
                        {req.status === "REJECTED" && (
                          <Badge variant="destructive" className="text-[10px]">
                            رد شده
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={req.mediaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-mono text-primary hover:underline line-clamp-1 max-w-md flex items-center gap-1"
                        >
                          {req.mediaUrl}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>

                      {req.reason && (
                        <p className="text-xs text-foreground/90 bg-muted/30 p-2 rounded-lg border border-border/40">
                          <span className="font-semibold text-muted-foreground ml-1">توضیح/علت:</span>
                          {req.reason}
                        </p>
                      )}

                      {req.action === "RENAME" && req.data?.newFilename && (
                        <p className="text-xs text-blue-600 dark:text-blue-400 font-mono">
                          نام جدید درخواستی: {req.data.newFilename}
                        </p>
                      )}

                      {/* Requester & Reviewer metadata */}
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground pt-1">
                        <span>
                          درخواست‌دهنده: <strong className="text-foreground">{req.user.name || req.user.mobile}</strong> ({req.user.role})
                        </span>
                        <span>•</span>
                        <span>
                          تاریخ ثبت: {new Date(req.createdAt).toLocaleDateString("fa-IR")}
                        </span>
                        {req.reviewer && (
                          <>
                            <span>•</span>
                            <span>
                              بررسی‌کننده: <strong className="text-foreground">{req.reviewer.name || req.reviewer.mobile}</strong>
                            </span>
                          </>
                        )}
                        {req.reviewNote && (
                          <span className="text-destructive font-medium">
                            (علت رد: {req.reviewNote})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions Column */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {req.status === "PENDING" && canApprove && (
                      <>
                        <Button
                          size="sm"
                          className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                          onClick={() => setApproveTarget(req)}
                          disabled={processingId === req.id}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          تایید و اعمال
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setRejectTarget(req)}
                          disabled={processingId === req.id}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          رد درخواست
                        </Button>
                      </>
                    )}

                    {req.status === "PENDING" && isOwner && !canApprove && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-muted-foreground hover:text-destructive"
                        onClick={() => handleCancelRequest(req.id)}
                        disabled={processingId === req.id}
                      >
                        لغو درخواست
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Confirmation Dialog for Approval */}
      <AlertDialog open={!!approveTarget} onOpenChange={(open) => !open && setApproveTarget(null)}>
        <AlertDialogContent dir="rtl" className="text-right sm:max-w-md">
          <AlertDialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <AlertDialogTitle>تایید و اجرای عملیات رسانه</AlertDialogTitle>
            <AlertDialogDescription>
              {approveTarget?.action === "DELETE" &&
                "با تایید این درخواست، فایل رسانه به صورت قطعی از فضای ذخیره‌سازی سرور حذف خواهد شد. آیا مطمئن هستید؟"}
              {approveTarget?.action === "RENAME" &&
                "با تایید این درخواست، نام فایل رسانه در سرور به نام جدید تغییر خواهد یافت. آیا مطمئن هستید؟"}
              {approveTarget?.action === "EDIT" &&
                "با تایید این درخواست، تغییرات ویرایشی مورد نظر روی رسانه اعمال خواهد شد."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <AlertDialogAction
              onClick={handleApprove}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              بله، تایید و اعمال شود
            </AlertDialogAction>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rejection Dialog with Note */}
      <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent dir="rtl" className="text-right sm:max-w-md">
          <DialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <XCircle className="h-5 w-5" />
            </div>
            <DialogTitle>رد درخواست رسانه</DialogTitle>
            <DialogDescription>
              علت رد درخواست را جهت اطلاع نویسنده ثبت نمایید (اختیاری).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label className="text-xs">علت یا توضیحات رد درخواست</Label>
            <Textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="مثلاً: این تصویر در مقاله دیگری استفاده شده است..."
              rows={3}
              className="text-xs"
            />
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={processingId === rejectTarget?.id}
            >
              رد درخواست
            </Button>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create New Request Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent dir="rtl" className="text-right sm:max-w-md">
          <form onSubmit={handleCreateRequest}>
            <DialogHeader className="text-right sm:text-right">
              <DialogTitle>ثبت درخواست جدید رسانه</DialogTitle>
              <DialogDescription>
                درخواست حذف یا تغییر نام رسانه جهت تایید توسط مدیران سامانه ارسال می‌گردد.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label className="text-xs">نوع عملیات درخواستی</Label>
                <Select
                  value={createAction}
                  onValueChange={(val: any) => setCreateAction(val)}
                >
                  <SelectTrigger className="text-xs h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir="rtl">
                    <SelectItem value="DELETE">درخواست حذف رسانه</SelectItem>
                    <SelectItem value="RENAME">درخواست تغییر نام رسانه</SelectItem>
                    <SelectItem value="EDIT">درخواست ویرایش اطلاعات رسانه</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">آدرس رسانه (Media URL)</Label>
                <Input
                  value={createMediaUrl}
                  onChange={(e) => setCreateMediaUrl(e.target.value)}
                  placeholder="/api/media/..."
                  className="font-mono text-xs"
                  required
                />
              </div>

              {createAction === "RENAME" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">نام جدید فایل</Label>
                  <Input
                    value={createNewFilename}
                    onChange={(e) => setCreateNewFilename(e.target.value)}
                    placeholder="new-image-name.jpg"
                    className="font-mono text-xs"
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs">علت درخواست (اختیاری)</Label>
                <Textarea
                  value={createReason}
                  onChange={(e) => setCreateReason(e.target.value)}
                  placeholder="علت حذف یا ویرایش این رسانه را بنویسید..."
                  rows={3}
                  className="text-xs"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" disabled={submitting} className="gap-1.5">
                <Send className="h-4 w-4" />
                {submitting ? "در حال ثبت..." : "ارسال درخواست"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
              >
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
