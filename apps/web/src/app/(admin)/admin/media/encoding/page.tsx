"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Film,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  Search,
  Filter,
  Play,
  Copy,
  Check,
  Trash2,
  HardDrive,
  Loader2,
  ExternalLink,
  Layers,
  ArrowUpDown,
  BookOpen,
  X,
  FileVideo,
  Square,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Progress } from "@/components/ui/admin/progress";
import { Input } from "@/components/ui/admin/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/admin/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/admin/table";
import { toast } from "sonner";
import { HlsVideoPlayer } from "@/components/admin/media/HlsVideoPlayer";

interface MediaAssetItem {
  id: string;
  title: string | null;
  originalFilename: string;
  rawS3Key: string | null;
  hlsMasterUrl: string | null;
  thumbnailUrl: string | null;
  durationSec: number;
  fileSize: string;
  resolutions: string[];
  status: "DRAFT" | "UPLOADING" | "QUEUED" | "PROCESSING" | "READY" | "FAILED";
  encodingProgress: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  lesson: {
    id: string;
    title: string;
    chapterTitle: string | null;
    courseId: string | null;
    courseTitle: string | null;
  } | null;
}

interface EncodingStats {
  TOTAL: number;
  READY: number;
  PROCESSING: number;
  QUEUED: number;
  FAILED: number;
  UPLOADING: number;
  DRAFT: number;
  totalDurationSec: number;
  totalFileSizeBytes: string;
}

export default function VideoEncodingTrackerPage() {
  const [assets, setAssets] = useState<MediaAssetItem[]>([]);
  const [stats, setStats] = useState<EncodingStats>({
    TOTAL: 0,
    READY: 0,
    PROCESSING: 0,
    QUEUED: 0,
    FAILED: 0,
    UPLOADING: 0,
    DRAFT: 0,
    totalDurationSec: 0,
    totalFileSizeBytes: "0",
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  // Video preview player modal
  const [previewAsset, setPreviewAsset] = useState<MediaAssetItem | null>(null);

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchAssets = useCallback(async (isPolling = false) => {
    try {
      if (!isPolling) setLoading(true);
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("limit", "15");
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());

      const res = await fetch(`/api/admin/media/encoding?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در دریافت لیست انکودینگ");
      const data = await res.json();
      setAssets(data.assets || []);
      setStats(data.stats || {});
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err) {
      console.error(err);
      if (!isPolling) toast.error("خطا در برقراری ارتباط با سرور");
    } finally {
      if (!isPolling) setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  // Live Auto-Polling whenever there are actively queued or processing jobs
  useEffect(() => {
    const hasActiveJobs =
      stats.PROCESSING > 0 ||
      stats.QUEUED > 0 ||
      assets.some((a) => a.status === "PROCESSING" || a.status === "QUEUED");

    if (hasActiveJobs) {
      pollIntervalRef.current = setInterval(() => {
        fetchAssets(true);
      }, 3000);
    }

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [stats.PROCESSING, stats.QUEUED, assets, fetchAssets]);

  const handleRetry = async (assetId: string) => {
    try {
      setRetryingId(assetId);
      const res = await fetch("/api/v1/media/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId, action: "start" }),
      });

      if (!res.ok) throw new Error("خطا در شروع مجدد انکودینگ");
      toast.success("ویدیو مجدداً در صف انکودینگ قرار گرفت.");
      fetchAssets(true);
    } catch (err: any) {
      toast.error(err.message || "خطا در تلاش مجدد");
    } finally {
      setRetryingId(null);
    }
  };

  const handleStop = async (assetId: string) => {
    try {
      setRetryingId(assetId);
      const res = await fetch("/api/v1/media/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId, action: "stop" }),
      });

      if (!res.ok) throw new Error("خطا در توقف انکودینگ");
      toast.info("پردازش ویدیو متوقف شد.");
      fetchAssets(true);
    } catch (err: any) {
      toast.error(err.message || "خطا در توقف انکودینگ");
    } finally {
      setRetryingId(null);
    }
  };

  const handleDelete = async (assetId: string) => {
    if (!confirm("آیا از حذف این رکورد انکودینگ اطمینان دارید؟")) return;
    try {
      const res = await fetch(`/api/admin/media/encoding?assetId=${assetId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("خطا در حذف ویدیو");
      toast.success("ویدیو حذف شد.");
      fetchAssets(true);
    } catch (err: any) {
      toast.error(err.message || "خطا در حذف");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("لینک پلی‌لیست مستر با موفقیت کپی شد", {
      icon: <Check className="w-4 h-4 text-emerald-500" />,
    });
  };

  const formatBytes = (bytesStr: string | number) => {
    const bytes = Number(bytesStr);
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const formatDuration = (totalSec: number) => {
    if (!totalSec) return "۰ ثانیه";
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    if (hours > 0) return `${hours} ساعت و ${minutes} دقیقه`;
    if (minutes > 0) return `${minutes} دقیقه و ${seconds} ثانیه`;
    return `${seconds} ثانیه`;
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Film className="w-7 h-7 text-primary" />
            مرکز مانیتورینگ و رهگیری انکودینگ ویدیوها
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            پایش لحظه‌ای صف انکودینگ FFmpeg، تبدیل به کیفیت‌های چندگانه و رمزنگاری HLS AES-128
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchAssets()}
            disabled={loading}
            className="gap-1.5 h-9 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            تازه‌سازی وضعیت
          </Button>
          <Link href="/admin/media/requests">
            <Button variant="outline" size="sm" className="gap-1.5 h-9 text-xs">
              درخواست‌های رسانه
            </Button>
          </Link>
          <Link href="/admin/media">
            <Button variant="secondary" size="sm" className="gap-1.5 h-9 text-xs">
              کتابخانه رسانه‌ها
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Stats Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <Card className="bg-card shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">مجموع ویدیوها</p>
              <p className="text-xl font-bold mt-0.5">{stats.TOTAL || 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600">
              <Loader2 className={`w-5 h-5 ${stats.PROCESSING > 0 ? "animate-spin" : ""}`} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">در حال انکودینگ</p>
              <p className="text-xl font-bold mt-0.5 text-amber-600">
                {(stats.PROCESSING || 0) + (stats.QUEUED || 0)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">آماده پخش HLS</p>
              <p className="text-xl font-bold mt-0.5 text-emerald-600">{stats.READY || 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-destructive/10 text-destructive">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">خطا در پردازش</p>
              <p className="text-xl font-bold mt-0.5 text-destructive">{stats.FAILED || 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card shadow-xs col-span-2 sm:col-span-1">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">مجموع زمان و حجم</p>
              <p className="text-xs font-bold mt-0.5 truncate max-w-[140px]">
                {formatDuration(stats.totalDurationSec)} • {formatBytes(stats.totalFileSizeBytes)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Controls */}
      <Card className="p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="جستجو بر اساس نام ویدیو، فایل یا عنوان دوره..."
              className="pr-9 h-9 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute left-3 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: "ALL", label: "همه" },
              { id: "PROCESSING", label: "در حال پردازش" },
              { id: "QUEUED", label: "در صف" },
              { id: "READY", label: "آماده پخش" },
              { id: "FAILED", label: "خطا" },
            ].map((tab) => (
              <Button
                key={tab.id}
                variant={statusFilter === tab.id ? "default" : "outline"}
                size="sm"
                className="h-8 text-xs font-medium shrink-0"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Main Table */}
      {loading ? (
        <div className="flex flex-col h-64 w-full items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">در حال بارگذاری لیست ویدیوهای انکودشده...</p>
        </div>
      ) : assets.length === 0 ? (
        <Card className="p-12 text-center flex flex-col items-center justify-center gap-3 border-dashed">
          <div className="p-4 rounded-full bg-muted text-muted-foreground">
            <Film className="w-10 h-10" />
          </div>
          <h3 className="text-base font-bold">هیچ ویدیویی یافت نشد</h3>
          <p className="text-xs text-muted-foreground max-w-sm">
            ویدیویی با فیلتر انتخابی موجود نیست. می‌توانید از استودیوی سرفصل‌های دوره ویدیوی جدیدی آپلود کنید.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden border shadow-xs">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-16">پیش‌نمایش</TableHead>
                <TableHead>عنوان و فایل ویدیو</TableHead>
                <TableHead className="hidden md:table-cell">دوره و جلسه مرتبط</TableHead>
                <TableHead className="w-32">کیفیت‌ها</TableHead>
                <TableHead className="w-40">وضعیت و پیشرفت</TableHead>
                <TableHead className="w-36 text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assets.map((asset) => {
                return (
                  <TableRow key={asset.id} className="hover:bg-muted/30 transition-colors">
                    {/* Thumbnail */}
                    <TableCell>
                      <div
                        className="relative w-12 h-12 rounded-lg overflow-hidden bg-muted flex items-center justify-center border cursor-pointer group"
                        onClick={() => asset.status === "READY" && setPreviewAsset(asset)}
                      >
                        {asset.thumbnailUrl ? (
                          <img
                            src={asset.thumbnailUrl}
                            alt={asset.title || "thumbnail"}
                            className="object-cover w-full h-full"
                          />
                        ) : (
                          <FileVideo className="w-6 h-6 text-primary" />
                        )}
                        {asset.status === "READY" && (
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Play className="w-4 h-4 text-white" />
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Title & File Info */}
                    <TableCell>
                      <div className="font-semibold text-xs leading-snug">
                        {asset.title || asset.originalFilename}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono mt-0.5">
                        <span>{formatBytes(asset.fileSize)}</span>
                        {asset.durationSec > 0 && <span>• {formatDuration(asset.durationSec)}</span>}
                      </div>
                    </TableCell>

                    {/* Course & Lesson context */}
                    <TableCell className="hidden md:table-cell">
                      {asset.lesson ? (
                        <div className="space-y-0.5 text-xs">
                          <Link
                            href={`/admin/courses/${asset.lesson.courseId}/curriculum`}
                            className="font-medium text-primary hover:underline flex items-center gap-1"
                          >
                            <BookOpen className="w-3 h-3" />
                            {asset.lesson.courseTitle || "دوره"}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {asset.lesson.chapterTitle} &gt; {asset.lesson.title}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">مستقل / بدون انتصاب</span>
                      )}
                    </TableCell>

                    {/* Resolutions */}
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {asset.resolutions && asset.resolutions.length > 0 ? (
                          asset.resolutions.map((res) => (
                            <Badge key={res} variant="outline" className="text-[10px] px-1.5 py-0">
                              {res}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-[11px] text-muted-foreground">-</span>
                        )}
                      </div>
                    </TableCell>

                    {/* Status & Progress */}
                    <TableCell>
                      <div className="space-y-1.5">
                        <Badge
                          variant={
                            asset.status === "READY"
                              ? "default"
                              : asset.status === "FAILED"
                              ? "destructive"
                              : "secondary"
                          }
                          className="text-[10px]"
                        >
                          {asset.status === "READY" && "آماده پخش (HLS)"}
                          {asset.status === "PROCESSING" && `در حال انکودینگ ${asset.encodingProgress}%`}
                          {asset.status === "QUEUED" && "در صف انکودینگ"}
                          {asset.status === "UPLOADING" && "در حال آپلود"}
                          {asset.status === "FAILED" && "خطا یا متوقف‌شده"}
                        </Badge>

                        {(asset.status === "PROCESSING" || asset.status === "QUEUED") && (
                          <Progress value={asset.encodingProgress} className="h-1.5 w-28" />
                        )}

                        {asset.status === "FAILED" && asset.errorMessage && (
                          <p className="text-[10px] text-destructive truncate max-w-[180px]" title={asset.errorMessage}>
                            {asset.errorMessage}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-center">
                      <div className="flex items-center justify-end gap-1">
                        {/* Stop Button for queued or processing jobs */}
                        {(asset.status === "PROCESSING" || asset.status === "QUEUED") && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1 text-amber-600 hover:text-amber-700"
                            onClick={() => handleStop(asset.id)}
                            disabled={retryingId === asset.id}
                            title="توقف انکودینگ"
                          >
                            <Square className="w-3 h-3 fill-current" />
                            توقف
                          </Button>
                        )}

                        {/* Retry / Start Button */}
                        {(asset.status === "FAILED" || asset.status === "QUEUED") && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => handleRetry(asset.id)}
                            disabled={retryingId === asset.id}
                            title="شروع یا تلاش مجدد"
                          >
                            <RefreshCw className={`w-3 h-3 ${retryingId === asset.id ? "animate-spin" : ""}`} />
                            شروع
                          </Button>
                        )}

                        {asset.status === "READY" && asset.hlsMasterUrl && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-primary hover:bg-primary/10"
                              onClick={() => setPreviewAsset(asset)}
                              title="پیش‌نمایش استریم و پلیر"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              onClick={() => copyToClipboard(asset.hlsMasterUrl!)}
                              title="کپی لینک master.m3u8"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}

                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(asset.id)}
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Stream Preview Modal */}
      <Dialog
        open={!!previewAsset}
        onOpenChange={(open) => !open && setPreviewAsset(null)}
      >
        <DialogContent
          className="w-[95vw] sm:max-w-3xl md:max-w-4xl p-0 overflow-hidden border-border/80 shadow-2xl bg-card flex flex-col gap-0"
          dir="rtl"
        >
          {previewAsset && (
            <div className="flex flex-col">
              {/* Header */}
              <div className="p-4 px-6 border-b bg-muted/20 flex items-center justify-between gap-3 shrink-0 ps-6 pe-14">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                    <Film className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <DialogTitle className="text-sm md:text-base font-bold truncate text-foreground">
                      {previewAsset.title || previewAsset.originalFilename}
                    </DialogTitle>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                      <span>
                        {previewAsset.lesson?.courseTitle || "ویدیو دوره"}
                      </span>
                      {previewAsset.durationSec > 0 && (
                        <>
                          <span>•</span>
                          <span>
                            {Math.floor(previewAsset.durationSec / 60)} دقیقه و{" "}
                            {previewAsset.durationSec % 60} ثانیه
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {previewAsset.hlsMasterUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5 shrink-0"
                    onClick={() => copyToClipboard(previewAsset.hlsMasterUrl!)}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">کپی لینک master.m3u8</span>
                  </Button>
                )}
              </div>

              {/* Player Container */}
              <div className="p-4 md:p-6 bg-muted/10">
                {previewAsset.hlsMasterUrl ? (
                  <HlsVideoPlayer
                    src={previewAsset.hlsMasterUrl}
                    poster={previewAsset.thumbnailUrl || undefined}
                    resolutions={previewAsset.resolutions}
                    durationSec={previewAsset.durationSec}
                    title={
                      previewAsset.title || previewAsset.originalFilename
                    }
                  />
                ) : (
                  <div className="aspect-video w-full rounded-xl bg-muted/30 border flex flex-col items-center justify-center text-muted-foreground text-xs gap-2">
                    <FileVideo className="w-8 h-8 opacity-40" />
                    <span>آدرس استریم موجود نیست</span>
                  </div>
                )}
              </div>

              {/* Footer Specs & Actions */}
              <div className="p-3 px-6 border-t bg-muted/15 flex items-center justify-between text-xs text-muted-foreground flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">کیفیت‌های تولیدشده:</span>
                  {previewAsset.resolutions.length > 0 ? (
                    previewAsset.resolutions.map((res) => (
                      <Badge
                        key={res}
                        variant="secondary"
                        className="text-[10px] font-mono py-0.5 px-2 bg-primary/10 text-primary border-primary/20"
                      >
                        {res}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="outline" className="text-[10px]">
                      کیفیت استاندارد
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {previewAsset.hlsMasterUrl && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10"
                      asChild
                    >
                      <a
                        href={previewAsset.hlsMasterUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        مشاهده فایل مانیفست
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
