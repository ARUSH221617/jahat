"use client";

import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Trash2,
  RefreshCw,
  Zap,
  Loader2,
  Image as ImageIcon,
  FileText,
  AlertCircle,
  Download,
  Pencil,
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
  Upload,
  Copy,
  Check,
  ExternalLink,
  LayoutGrid,
  List as ListIcon,
  HardDrive,
  Sparkles,
  Info,
  CheckSquare,
  Square,
  Layers,
  Film,
  Music,
  FileCode,
  Eye,
  X,
  Maximize2,
  ArrowUpDown,
  ShieldCheck,
  User,
  Send,
  Code,
  Link2,
  BookOpen,
  GraduationCap,
  PlayCircle,
  Video,
  Globe,
  Settings,
  Bell,
  MessageSquare,
  Layers3,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { uploadFile } from "@/lib/upload-client";
import { VideoPlayer } from "@/components/ui/video-player";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/admin/card";
import { Button } from "@/components/ui/admin/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/admin/tooltip";
import { Badge } from "@/components/ui/admin/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/admin/alert-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/admin/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";

export interface MediaRelation {
  entityType:
  | "post"
  | "post_action"
  | "course"
  | "lesson"
  | "product"
  | "book"
  | "podcast"
  | "testimonial"
  | "user"
  | "category"
  | "grade"
  | "bundle"
  | "notification"
  | "setting"
  | "comment"
  | "encoding";
  entityId: string;
  entityTitle: string;
  field: string;
  isDirectMatch?: boolean;
  adminUrl?: string;
}

export interface BlobItem {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: string;
  mediaAsset?: {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
    thumbnailUrl?: string | null;
    isProtected: boolean;
    courseId?: string | null;
    lessonId?: string | null;
    uploaderId?: string | null;
  } | null;
  usage: {
    count: number;
    locations: string[];
    relations?: MediaRelation[];
  };
  isHls?: boolean;
  hlsDetails?: {
    masterPlaylistUrl: string;
    segmentUrls: string[];
    variantUrls: string[];
    keyFileUrls: string[];
    resolutions: string[];
    totalHlsSize: number;
    segmentsCount: number;
    durationSec?: number;
    thumbnailUrl?: string;
    lessonTitle?: string;
    courseTitle?: string;
    lessonId?: string;
  };
}

interface UploadQueueItem {
  file: File;
  name: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
  url?: string;
}

export default function MediaManagerPage() {
  const [blobs, setBlobs] = useState<BlobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [usageFilter, setUsageFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("date-desc");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Selection & bulk
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Inspector & modals
  const [inspectorBlob, setInspectorBlob] = useState<BlobItem | null>(null);
  const [renamingBlob, setRenamingBlob] = useState<BlobItem | null>(null);
  const [newFilename, setNewFilename] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);

  // Multi-file drag and upload queue
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingMultiple, setIsUploadingMultiple] = useState(false);

  // Pagination cursor
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  // Permissions state
  const [permissions, setPermissions] = useState<{
    canViewAll: boolean;
    canDeleteDirect: boolean;
    canEditDirect: boolean;
    canRequestApproval: boolean;
    canApproveActions: boolean;
  }>({
    canViewAll: true,
    canDeleteDirect: true,
    canEditDirect: true,
    canRequestApproval: false,
    canApproveActions: true,
  });

  // Request workflow state
  const [requestTarget, setRequestTarget] = useState<{
    blob: BlobItem;
    action: "DELETE" | "RENAME" | "EDIT";
  } | null>(null);
  const [requestReason, setRequestReason] = useState("");
  const [requestNewFilename, setRequestNewFilename] = useState("");
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalCount: 0,
    totalSize: 0,
    hlsCount: 0,
    webpPercentage: 0,
    unusedCount: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Load permissions
  const loadPermissions = async () => {
    try {
      const res = await fetch("/api/admin/permissions");
      if (res.ok) {
        const data = await res.json();
        if (data.effectivePermissions) {
          const ep = data.effectivePermissions;
          setPermissions({
            canViewAll: ep["media.viewAll"] ?? true,
            canDeleteDirect: ep["media.deleteDirect"] ?? true,
            canEditDirect: ep["media.editDirect"] ?? true,
            canRequestApproval: ep["media.requestApproval"] ?? false,
            canApproveActions: ep["media.approveActions"] ?? true,
          });
        }
      }
    } catch (e) {
      console.error("Failed to load media permissions", e);
    }
  };

  useEffect(() => {
    loadPermissions();
  }, []);

  const loadMedia = useCallback(async (targetCursor: string | null = null) => {
    try {
      setLoading(true);
      const url = targetCursor
        ? `/api/admin/media?cursor=${encodeURIComponent(targetCursor)}&limit=60`
        : `/api/admin/media?limit=60`;
      const res = await fetch(url);
      if (!res.ok) {
        let errorMsg = "خطا در دریافت لیست فایل‌ها";
        try {
          const errData = await res.json();
          if (errData?.error) errorMsg = errData.error;
        } catch {}
        throw new Error(errorMsg);
      }
      const data = await res.json();

      const rawBlobs: BlobItem[] = data.blobs || [];
      const seen = new Set<string>();
      const uniqueBlobs = rawBlobs.filter((b) => {
        const id = b.url || b.pathname;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });

      setBlobs(uniqueBlobs);
      setHasMore(data.hasMore || false);

      if (data.stats) {
        setStats(data.stats);
      }
      if (data.permissions) {
        setPermissions(data.permissions);
      }
      if (data.s3Error) {
        toast.warning("فضای ذخیره‌سازی S3 در دسترس نیست؛ اطلاعات از پایگاه داده بازیابی شد.");
      }
    } catch (error: any) {
      console.error("Failed to load media:", error);
      toast.error(error?.message || "خطا در دریافت لیست فایل‌ها");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  // Pagination handlers
  const handleNextPage = () => {
    if (!hasMore || blobs.length === 0) return;
    const lastBlob = blobs[blobs.length - 1];
    setHistory((prev) => [...prev, cursor || ""]);
    setCursor(lastBlob.url);
    loadMedia(lastBlob.url);
  };

  const handlePrevPage = () => {
    if (history.length === 0) return;
    const prevCursor = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setCursor(prevCursor || null);
    loadMedia(prevCursor || null);
  };

  // Helper type detections
  const isImage = (pathname: string) =>
    /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico|avif)$/i.test(pathname);
  const isWebP = (pathname: string) => /\.webp$/i.test(pathname);
  const isVideo = (pathname: string, blob?: BlobItem) =>
    blob?.isHls || /\.(mp4|webm|ogg|mov|mkv|m4v|m3u8|ts)$/i.test(pathname);
  const isAudio = (pathname: string) =>
    /\.(mp3|wav|ogg|aac|flac|m4a)$/i.test(pathname);
  const isPdfOrDoc = (pathname: string) =>
    /\.(pdf|doc|docx|zip|rar|txt|json|csv)$/i.test(pathname);

  const getFileExtension = (pathname: string) => {
    const ext = pathname.split(".").pop();
    return ext ? ext.toLowerCase() : "";
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 بایت";
    const k = 1024;
    const sizes = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  // Copy helper
  const copyToClipboard = (text: string, label: string = "آدرس فایل") => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} در کلیپ‌بورد کپی شد`);
  };

  // Select item helpers
  const toggleSelectOne = (url: string) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const toggleSelectAll = () => {
    if (selectedUrls.length === filteredAndSortedBlobs.length) {
      setSelectedUrls([]);
    } else {
      setSelectedUrls(filteredAndSortedBlobs.map((b) => b.url));
    }
  };

  // Single Delete
  const handleDelete = async (url: string) => {
    const blobToDelete = blobs.find((b) => b.url === url);
    if (!blobToDelete) return;

    if (!permissions.canDeleteDirect) {
      setRequestTarget({
        blob: blobToDelete,
        action: "DELETE",
      });
      setRequestReason("");
      return;
    }

    if (blobToDelete.usage.count > 0) {
      const confirmForce = confirm(
        `توجه: این فایل در ${blobToDelete.usage.count} بخش دیتابیس (مانند دوره‌ها، وبلاگ یا کاربران) استفاده شده است.\nآیا مطمئنید می‌خواهید آن را حذف کنید؟ این عمل ممکن است باعث شکستن تصاویر سایت شود.`
      );
      if (!confirmForce) return;
    }

    try {
      setProcessing(url);
      const res = await fetch("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) throw new Error("Failed to delete");

      toast.success(
        blobToDelete.isHls
          ? "پکیج ویدیوی استریم و تمام چانک‌ها با موفقیت حذف شدند"
          : "فایل با موفقیت حذف شد"
      );
      setBlobs((prev) => prev.filter((b) => b.url !== url));
      if (inspectorBlob?.url === url) setInspectorBlob(null);
    } catch (error) {
      console.error(error);
      toast.error("خطا در حذف فایل");
    } finally {
      setProcessing(null);
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedUrls.length === 0) return;

    try {
      setIsBulkDeleting(true);
      const res = await fetch("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: selectedUrls }),
      });

      if (!res.ok) throw new Error("Failed to delete bulk");

      toast.success(`${selectedUrls.length} فایل با موفقیت حذف شدند`);
      setBlobs((prev) => prev.filter((b) => !selectedUrls.includes(b.url)));
      setSelectedUrls([]);
      if (inspectorBlob && selectedUrls.includes(inspectorBlob.url)) {
        setInspectorBlob(null);
      }
    } catch (error) {
      console.error(error);
      toast.error("خطا در حذف گروهی فایل‌ها");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Optimize (Convert to WebP)
  const handleOptimize = async (url: string) => {
    try {
      setProcessing(url);
      toast.info("در حال پردازش و فشرده‌سازی تصویر به WebP...");

      const res = await fetch("/api/admin/media/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "optimize_webp", url }),
      });

      if (!res.ok) throw new Error("Optimization failed");
      const data = await res.json();

      toast.success(
        `تبدیل به WebP با موفقیت انجام شد (${data.savedPercentage}% کاهش حجم)`
      );
      loadMedia(cursor);
    } catch (error) {
      console.error(error);
      toast.error("خطا در بهینه‌سازی تصویر");
    } finally {
      setProcessing(null);
    }
  };

  // Upload multiple files
  const handleUploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const newQueueItems: UploadQueueItem[] = fileArray.map((file) => ({
      file,
      name: file.name,
      progress: 0,
      status: "pending",
    }));

    setUploadQueue((prev) => [...prev, ...newQueueItems]);
    setIsUploadingMultiple(true);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      setUploadQueue((prev) =>
        prev.map((item) =>
          item.name === file.name && item.status === "pending"
            ? { ...item, status: "uploading", progress: 20 }
            : item
        )
      );

      try {
        const uploadResult = await uploadFile(file);
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.name === file.name
              ? {
                ...item,
                status: "done",
                progress: 100,
                url: uploadResult.url,
              }
              : item
          )
        );
      } catch (err: any) {
        console.error("Failed to upload", file.name, err);
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.name === file.name
              ? {
                ...item,
                status: "error",
                error: err.message || "Upload failed",
              }
              : item
          )
        );
      }
    }

    setIsUploadingMultiple(false);
    toast.success("آپلود کلیه فایل‌ها پایان یافت");
    loadMedia(null);
    setTimeout(() => {
      setUploadQueue([]);
    }, 4000);
  };

  // Handle single file input upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleUploadFiles(e.target.files);
    }
    e.target.value = "";
  };

  // Rename single file
  const handleRenameClick = (blob: BlobItem) => {
    setRenamingBlob(blob);
    setNewFilename(blob.pathname);
  };

  // Workflow Media Request Submission
  const handleCreateMediaRequest = async () => {
    if (!requestTarget) return;

    try {
      setIsSubmittingRequest(true);
      const res = await fetch("/api/admin/media/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaUrl: requestTarget.blob.url,
          mediaPathname: requestTarget.blob.pathname,
          mediaSize: requestTarget.blob.size,
          mediaAssetId: requestTarget.blob.mediaAsset?.id,
          requestType: requestTarget.action,
          reason: requestReason,
          payload:
            requestTarget.action === "RENAME"
              ? { newFilename: requestNewFilename }
              : {},
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to submit request");
      }

      toast.success("درخواست شما با موفقیت برای مدیر ارشد ارسال شد");
      setRequestTarget(null);
      setRequestReason("");
      setRequestNewFilename("");
    } catch (e: any) {
      toast.error(e.message || "خطا در ارسال درخواست");
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleRenameSubmit = async () => {
    if (!renamingBlob || !newFilename.trim()) return;

    if (newFilename === renamingBlob.pathname) {
      setRenamingBlob(null);
      return;
    }

    if (!permissions.canEditDirect) {
      setRequestTarget({
        blob: renamingBlob,
        action: "RENAME",
      });
      setRequestNewFilename(newFilename.trim());
      setRenamingBlob(null);
      return;
    }

    try {
      setIsRenaming(true);
      setProcessing(renamingBlob.url);

      const res = await fetch("/api/admin/media/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rename",
          url: renamingBlob.url,
          newFilename: newFilename.trim(),
        }),
      });

      if (!res.ok) throw new Error("Failed to rename");

      toast.success("نام فایل با موفقیت تغییر یافت");
      setRenamingBlob(null);
      if (inspectorBlob?.url === renamingBlob.url) {
        setInspectorBlob({ ...inspectorBlob, pathname: newFilename.trim() });
      }
      loadMedia(cursor);
    } catch (error) {
      console.error(error);
      toast.error("خطا در تغییر نام فایل");
    } finally {
      setIsRenaming(false);
      setProcessing(null);
    }
  };

  // Drag & drop on window
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadFiles(e.dataTransfer.files);
    }
  };

  // Entity Icon Helper
  const renderEntityIcon = (type: string) => {
    switch (type) {
      case "post":
      case "post_action":
        return <BookOpen className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
      case "course":
      case "lesson":
        return <GraduationCap className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
      case "encoding":
        return <Film className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
      case "user":
        return <User className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
      case "notification":
        return <Bell className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
      case "setting":
        return <Settings className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
      case "comment":
        return <MessageSquare className="w-3.5 h-3.5 text-cyan-500 shrink-0" />;
      default:
        return <Globe className="w-3.5 h-3.5 text-[#0381fe] shrink-0" />;
    }
  };

  // Filter and Sort Blobs
  const filteredAndSortedBlobs = useMemo(() => {
    const seen = new Set<string>();
    return blobs
      .filter((blob) => {
        const id = blob.url || blob.pathname;
        if (id) {
          if (seen.has(id)) return false;
          seen.add(id);
        }

        // Search Filter
        const searchLower = search.toLowerCase();
        const matchesName = blob.pathname.toLowerCase().includes(searchLower);
        const matchesLesson =
          blob.hlsDetails?.lessonTitle?.toLowerCase().includes(searchLower) || false;
        const matchesRelation =
          blob.usage.relations?.some((r) =>
            r.entityTitle.toLowerCase().includes(searchLower)
          ) || false;
        const matchesSearch =
          !search || matchesName || matchesLesson || matchesRelation;

        if (!matchesSearch) return false;

        // Type Filter
        if (filterType === "hls") return blob.isHls;
        if (filterType === "image") return isImage(blob.pathname);
        if (filterType === "webp") return isWebP(blob.pathname);
        if (filterType === "non-webp")
          return isImage(blob.pathname) && !isWebP(blob.pathname);
        if (filterType === "video") return isVideo(blob.pathname, blob);
        if (filterType === "audio") return isAudio(blob.pathname);
        if (filterType === "document") return isPdfOrDoc(blob.pathname);

        // Usage Filter
        if (usageFilter === "used") return blob.usage.count > 0;
        if (usageFilter === "unused") return blob.usage.count === 0;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "date-desc")
          return (
            new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
          );
        if (sortBy === "date-asc")
          return (
            new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()
          );
        if (sortBy === "size-desc") return b.size - a.size;
        if (sortBy === "size-asc") return a.size - b.size;
        if (sortBy === "usage-desc") return b.usage.count - a.usage.count;
        return 0;
      });
  }, [blobs, search, filterType, usageFilter, sortBy]);

  return (
    <div
      className="p-4 sm:p-6 md:p-8 space-y-8 min-h-screen relative font-sans text-right max-w-7xl mx-auto"
      dir="rtl"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        type="file"
        ref={uploadInputRef}
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleUploadFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md border-4 border-dashed border-[#0381fe] flex flex-col items-center justify-center pointer-events-none p-4">
          <div className="p-8 sm:p-10 bg-card rounded-[32px] shadow-2xl border border-border/80 flex flex-col items-center gap-4 text-center max-w-md">
            <div className="p-5 rounded-[24px] bg-[#0381fe]/15 text-[#0381fe] animate-bounce shadow-xs">
              <Upload className="w-10 h-10" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-foreground">
              فایل‌ها را اینجا رها کنید
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              آپلود آنی و مستقیم فایل‌ها، ویدیوها و اسناد به مخزن رسانه سامانه
            </p>
          </div>
        </div>
      )}

      {/* Hero Banner / Main Container */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
                Media Engine
              </span>
              {!permissions.canViewAll && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#ffa100]/10 text-[#ffa100] border border-[#ffa100]/20 flex items-center gap-1">
                  <User className="w-3 h-3" />
                  رسانه‌های اختصاصی من
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
                <Layers className="w-7 h-7" />
              </div>
              کتابخانه و مخزن یکپارچه رسانه‌ها
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              {!permissions.canViewAll
                ? "مشاهده و مدیریت فایل‌های رسانه‌ای بارگذاری‌شده توسط حساب شما با امکان ارسال درخواست تغییرات و بهینه‌سازی خودکار."
                : "مرکز مدیریت جامع دارایی‌های چندرسانه‌ای، تجمیع ویدیوهای HLS، ردیابی هوشمند اتصالات دیتابیس و تبدیل WebP."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/admin/media/requests">
              <button
                type="button"
                className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#0381fe]" />
                <span>درخواست‌های رسانه</span>
              </button>
            </Link>

            <Link href="/admin/media/encoding">
              <button
                type="button"
                className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <Film className="w-4 h-4 text-[#7122fa]" />
                <span>انکودینگ ویدیو</span>
              </button>
            </Link>

            <button
              type="button"
              onClick={() => loadMedia(cursor)}
              disabled={loading}
              className="px-4 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0381fe]" : ""}`} />
              <span>تازه‌سازی</span>
            </button>

            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={isUploadingMultiple}
              className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2 disabled:opacity-50"
            >
              {isUploadingMultiple ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>بارگذاری رسانه جدید</span>
            </button>
          </div>
        </div>
      </section>

      {/* Storage & Health Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="p-3.5 rounded-[22px] bg-[#0381fe]/10 text-[#0381fe] shadow-xs">
              <HardDrive className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#0381fe]/10 text-[#0381fe] border border-[#0381fe]/20">
              کل دارایی‌ها
            </span>
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-black text-foreground font-mono">
              {stats.totalCount.toLocaleString("fa-IR")}
            </span>
            <p className="text-xs text-muted-foreground mt-1">تعداد کل فایل‌های مخزن</p>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="p-3.5 rounded-[22px] bg-[#7122fa]/10 text-[#7122fa] shadow-xs">
              <Film className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#7122fa]/10 text-[#7122fa] border border-[#7122fa]/20">
              ویدیو HLS
            </span>
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-black text-foreground font-mono">
              {stats.hlsCount.toLocaleString("fa-IR")}
            </span>
            <p className="text-xs text-muted-foreground mt-1">پکیج استریم چندکیفیتی</p>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="p-3.5 rounded-[22px] bg-[#00c9a7]/10 text-[#00c9a7] shadow-xs">
              <Zap className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20">
              بهینه‌سازی
            </span>
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-black text-foreground font-mono">
              {stats.webpPercentage.toLocaleString("fa-IR")}٪
            </span>
            <p className="text-xs text-muted-foreground mt-1">پوشش تصاویر نسل جدید WebP</p>
          </div>
        </div>

        <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="p-3.5 rounded-[22px] bg-[#ffa100]/10 text-[#ffa100] shadow-xs">
              <AlertCircle className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#ffa100]/10 text-[#ffa100] border border-[#ffa100]/20">
              بدون ارجاع
            </span>
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-black text-foreground font-mono">
              {stats.unusedCount.toLocaleString("fa-IR")}
            </span>
            <p className="text-xs text-muted-foreground mt-1">فایل‌های بلااستفاده (Orphan)</p>
          </div>
        </div>
      </section>

      {/* Upload Queue Overlay Status */}
      {uploadQueue.length > 0 && (
        <div className="rounded-[28px] bg-card border border-[#0381fe]/30 p-6 shadow-xs space-y-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-2 text-foreground">
              <div className="p-2 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe]">
                <Upload className="w-4 h-4" />
              </div>
              در حال پردازش و بارگذاری ({uploadQueue.filter((q) => q.status === "done").length} از {uploadQueue.length})
            </span>
            <span className="font-mono text-[#0381fe]">
              {Math.round(
                (uploadQueue.filter((q) => q.status === "done").length / uploadQueue.length) * 100
              )}
              %
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {uploadQueue.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between text-xs p-3 rounded-[20px] bg-muted/30 border border-border/70"
              >
                <span className="truncate max-w-[180px] font-mono text-[11px] text-foreground">
                  {item.name}
                </span>
                {item.status === "uploading" && (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0381fe]" />
                )}
                {item.status === "done" && (
                  <Check className="w-4 h-4 text-[#00c9a7]" />
                )}
                {item.status === "error" && (
                  <AlertCircle className="w-4 h-4 text-[#ff647c]" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter, Search & View Controls Bar */}
      <section className="rounded-[28px] bg-card border border-border/70 p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-0">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="جستجوی نام، مسیر فایل یا موجودیت دیتابیس..."
              className="w-full pr-10 pl-8 p-3 rounded-[20px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-xs outline-none transition"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filters & Sorters */}
          <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
            {/* Format Type Filter */}
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-11 w-full sm:w-44 text-xs rounded-[20px] bg-muted/30 border-border/70">
                <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="نوع فایل" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px]" dir="rtl">
                <SelectItem value="all">همه فرمت‌ها</SelectItem>
                <SelectItem value="hls">ویدیوهای HLS چندکیفیتی</SelectItem>
                <SelectItem value="image">تصاویر (تمام فرمت‌ها)</SelectItem>
                <SelectItem value="webp">تصاویر مدرن WebP</SelectItem>
                <SelectItem value="non-webp">تصاویر نیازمند WebP</SelectItem>
                <SelectItem value="video">تمام ویدیوها</SelectItem>
                <SelectItem value="audio">فایل‌های صوتی</SelectItem>
                <SelectItem value="document">اسناد و PDF</SelectItem>
              </SelectContent>
            </Select>

            {/* Usage Status Filter */}
            <Select value={usageFilter} onValueChange={setUsageFilter}>
              <SelectTrigger className="h-11 w-full sm:w-36 text-xs rounded-[20px] bg-muted/30 border-border/70">
                <Info className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="وضعیت ارجاع" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px]" dir="rtl">
                <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                <SelectItem value="used">فایل‌های دارای استفاده</SelectItem>
                <SelectItem value="unused">فایل‌های بلااستفاده (Orphan)</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort Order */}
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-11 w-full sm:w-36 text-xs rounded-[20px] bg-muted/30 border-border/70">
                <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="مرتب‌سازی" />
              </SelectTrigger>
              <SelectContent className="rounded-[20px]" dir="rtl">
                <SelectItem value="date-desc">جدیدترین</SelectItem>
                <SelectItem value="date-asc">قدیمی‌ترین</SelectItem>
                <SelectItem value="size-desc">بیشترین حجم</SelectItem>
                <SelectItem value="size-asc">کمترین حجم</SelectItem>
                <SelectItem value="usage-desc">بیشترین استفاده</SelectItem>
              </SelectContent>
            </Select>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-[20px] bg-muted/40 p-1 border border-border/50 shrink-0 justify-center">
              <button
                type="button"
                className={`p-2 rounded-[16px] transition ${viewMode === "grid" ? "bg-card text-[#0381fe] shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() => setViewMode("grid")}
                title="نمای شبکه‌ای (Grid)"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                className={`p-2 rounded-[16px] transition ${viewMode === "table" ? "bg-card text-[#0381fe] shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() => setViewMode("table")}
                title="نمای جدولی (Table)"
              >
                <ListIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bulk Action Bar (When Items Selected) */}
        {selectedUrls.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between p-3.5 bg-[#0381fe]/10 border border-[#0381fe]/20 rounded-[22px] gap-3 animate-in fade-in">
            <div className="flex items-center gap-3 text-xs font-bold text-[#0381fe]">
              <span className="bg-[#0381fe] text-white px-2.5 py-0.5 rounded-full">
                {selectedUrls.length.toLocaleString("fa-IR")} فایل انتخاب شده
              </span>
              <span>می‌توانید عملیات گروهی را روی موارد انتخابی اعمال کنید.</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted text-xs font-bold text-foreground transition"
                onClick={() => setSelectedUrls([])}
              >
                لغو انتخاب
              </button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-[18px] bg-[#ff647c] hover:bg-[#e0536a] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
                    disabled={isBulkDeleting}
                  >
                    {isBulkDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>حذف {selectedUrls.length.toLocaleString("fa-IR")} مورد</span>
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-[28px]" dir="rtl">
                  <AlertDialogHeader className="text-right">
                    <AlertDialogTitle className="text-base font-bold">
                      حذف گروهی {selectedUrls.length} فایل؟
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                      آیا از حذف دائمی این {selectedUrls.length} فایل رسانه‌ای اطمینان دارید؟ در صورت انتخاب پکیج HLS، تمام قطعات آن به‌طور خودکار پاک خواهند شد.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="gap-2 sm:justify-start">
                    <AlertDialogAction
                      onClick={handleBulkDelete}
                      className="rounded-[20px] bg-[#ff647c] hover:bg-[#e0536a] text-white text-xs font-bold"
                    >
                      تایید و حذف گروهی
                    </AlertDialogAction>
                    <AlertDialogCancel className="rounded-[20px] text-xs font-bold">انصراف</AlertDialogCancel>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        )}
      </section>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex flex-col h-72 w-full items-center justify-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-[#0381fe]" />
          <p className="text-xs text-muted-foreground font-bold">
            در حال بارگذاری و تجمیع فایل‌های رسانه...
          </p>
        </div>
      ) : filteredAndSortedBlobs.length === 0 ? (
        <div className="rounded-[28px] bg-card border border-dashed border-border/80 p-12 text-center flex flex-col items-center justify-center gap-3">
          <div className="p-4 rounded-[22px] bg-muted text-muted-foreground">
            <ImageIcon className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-foreground">هیچ فایلی یافت نشد</h3>
          <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
            فایلی مطابق با فیلترها و کلمه جستجوی فعلی در این صفحه موجود نیست.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilterType("all");
              setUsageFilter("all");
            }}
            className="mt-2 px-5 py-2.5 rounded-[20px] bg-muted hover:bg-muted/80 text-xs font-bold text-foreground transition"
          >
            پاک کردن فیلترها
          </button>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filteredAndSortedBlobs.map((blob, idx) => {
            const isSelected = selectedUrls.includes(blob.url);
            const isHlsVideo = blob.isHls;
            const posterUrl =
              blob.hlsDetails?.thumbnailUrl || blob.mediaAsset?.thumbnailUrl;

            return (
              <div
                key={blob.url || blob.pathname || `blob-${idx}`}
                className={`overflow-hidden flex flex-col group relative rounded-[24px] transition-all duration-200 border bg-card hover:shadow-md hover:border-[#0381fe]/60 ${isSelected
                  ? "ring-2 ring-[#0381fe] border-[#0381fe] bg-[#0381fe]/5"
                  : "border-border/70"
                  }`}
              >
                {/* Selection Checkbox (Top-Right) */}
                <div className="absolute top-2.5 right-2.5 z-20">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectOne(blob.url);
                    }}
                    className={`w-6 h-6 rounded-[10px] flex items-center justify-center cursor-pointer transition-all ${isSelected
                      ? "bg-[#0381fe] text-white shadow-xs"
                      : "bg-background/80 backdrop-blur-sm border border-border/70 text-transparent hover:text-muted-foreground group-hover:opacity-100 opacity-80"
                      }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Usage Badge (Top-Left) */}
                <div className="absolute top-2.5 left-2.5 z-20 flex flex-col gap-1 items-start">
                  {blob.usage.count > 0 ? (
                    <span className="bg-[#00c9a7] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                      {blob.usage.count.toLocaleString("fa-IR")} استفاده
                    </span>
                  ) : (
                    <span className="bg-background/80 backdrop-blur-sm text-muted-foreground text-[10px] font-bold px-2 py-0.5 rounded-full border border-dashed border-border/80">
                      بلااستفاده
                    </span>
                  )}

                  {isHlsVideo && (
                    <span className="bg-[#7122fa] text-white text-[9px] font-bold px-2 py-0.5 rounded-full font-mono shadow-xs">
                      HLS استریم
                    </span>
                  )}
                </div>

                {/* Media Preview Box */}
                <div
                  className="relative aspect-4/3 w-full overflow-hidden bg-muted/40 cursor-pointer flex items-center justify-center"
                  onClick={() => setInspectorBlob(blob)}
                >
                  {isHlsVideo ? (
                    posterUrl ? (
                      <div className="relative w-full h-full">
                        <Image
                          src={posterUrl}
                          alt={blob.pathname}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
                          className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                          <div className="p-2.5 rounded-[18px] bg-[#0381fe] text-white shadow-lg group-hover:scale-110 transition-transform">
                            <PlayCircle className="w-6 h-6" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 text-[#0381fe] p-2 text-center">
                        <div className="p-3 rounded-[20px] bg-[#0381fe]/10 text-[#0381fe]">
                          <Film className="w-6 h-6" />
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-[#0381fe]/10 text-[#0381fe] px-2 py-0.5 rounded-full">
                          {blob.hlsDetails?.resolutions.join(" • ") || "HLS Video"}
                        </span>
                      </div>
                    )
                  ) : isImage(blob.pathname) ? (
                    <Image
                      src={blob.url}
                      alt={blob.pathname}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
                      className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : isVideo(blob.pathname, blob) ? (
                    <div className="flex flex-col items-center justify-center gap-1 text-[#0381fe]">
                      <Film className="w-8 h-8 stroke-1" />
                      <span className="text-[10px] font-mono uppercase bg-[#0381fe]/10 text-[#0381fe] px-2 py-0.5 rounded-full">
                        {getFileExtension(blob.pathname)}
                      </span>
                    </div>
                  ) : isAudio(blob.pathname) ? (
                    <div className="flex flex-col items-center justify-center gap-1 text-[#ffa100]">
                      <Music className="w-8 h-8 stroke-1" />
                      <span className="text-[10px] font-mono uppercase bg-[#ffa100]/10 text-[#ffa100] px-2 py-0.5 rounded-full">
                        {getFileExtension(blob.pathname)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 text-muted-foreground">
                      <FileText className="w-8 h-8 stroke-1" />
                      <span className="text-[10px] font-mono uppercase bg-muted px-2 py-0.5 rounded-full">
                        {getFileExtension(blob.pathname)}
                      </span>
                    </div>
                  )}

                  {/* Duration overlay */}
                  {blob.hlsDetails?.durationSec ? (
                    <div className="absolute bottom-2 right-2 bg-black/75 backdrop-blur-md text-white text-[10px] px-2 py-0.5 rounded-full font-mono z-10">
                      {formatDuration(blob.hlsDetails.durationSec)}
                    </div>
                  ) : null}

                  {/* Hover Quick Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      type="button"
                      className="p-2 rounded-full bg-card/90 hover:bg-card text-foreground shadow-md transition"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectorBlob(blob);
                      }}
                      title="مشاهده جزئیات کامل"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      className="p-2 rounded-full bg-card/90 hover:bg-card text-foreground shadow-md transition"
                      onClick={(e) => {
                        e.stopPropagation();
                        copyToClipboard(blob.url);
                      }}
                      title="کپی لینک مستقیم"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Card Info */}
                <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                  <div
                    className="truncate font-bold text-xs font-mono text-foreground hover:text-[#0381fe] cursor-pointer"
                    title={blob.hlsDetails?.lessonTitle || blob.pathname}
                    onClick={() => setInspectorBlob(blob)}
                  >
                    {blob.hlsDetails?.lessonTitle
                      ? `${blob.hlsDetails.lessonTitle}`
                      : blob.pathname}
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-muted-foreground mt-auto pt-2 font-mono border-t border-border/40">
                    <span>
                      {formatSize(blob.size)}
                      {blob.hlsDetails?.segmentsCount
                        ? ` (${blob.hlsDetails.segmentsCount} قطعه)`
                        : ""}
                    </span>
                    <span>
                      {new Date(blob.uploadedAt).toLocaleDateString("fa-IR")}
                    </span>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="p-2 px-3 flex justify-between items-center gap-1 border-t border-border/40 bg-muted/20">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#0381fe] hover:bg-muted transition"
                      onClick={() => copyToClipboard(blob.url)}
                      title="کپی آدرس فایل"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <a
                      href={blob.url}
                      download
                      className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#0381fe] hover:bg-muted transition"
                      title="دانلود فایل"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>

                    {isImage(blob.pathname) && !isWebP(blob.pathname) && (
                      <button
                        type="button"
                        className="p-1.5 rounded-[12px] text-[#7122fa] hover:bg-[#7122fa]/10 transition"
                        onClick={() => handleOptimize(blob.url)}
                        disabled={processing === blob.url}
                        title="تبدیل به WebP مدرن"
                      >
                        {processing === blob.url ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Zap className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#0381fe] hover:bg-muted transition"
                      onClick={() => handleRenameClick(blob)}
                      title="تغییر نام"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#ff647c] hover:bg-[#ff647c]/10 transition"
                      onClick={() => handleDelete(blob.url)}
                      disabled={processing === blob.url}
                      title={permissions.canDeleteDirect ? "حذف فایل" : "درخواست حذف"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="rounded-[28px] bg-card border border-border/70 overflow-hidden shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border/50 bg-muted/40 text-xs text-muted-foreground">
                <TableHead className="w-12 text-center">
                  <div
                    onClick={toggleSelectAll}
                    className={`w-4 h-4 mx-auto rounded-[6px] flex items-center justify-center cursor-pointer border ${selectedUrls.length > 0 &&
                      selectedUrls.length === filteredAndSortedBlobs.length
                      ? "bg-[#0381fe] border-[#0381fe] text-white"
                      : "border-muted-foreground/40"
                      }`}
                  >
                    {selectedUrls.length === filteredAndSortedBlobs.length &&
                      filteredAndSortedBlobs.length > 0 && (
                        <Check className="w-3 h-3" />
                      )}
                  </div>
                </TableHead>
                <TableHead className="w-16">پیش‌نمایش</TableHead>
                <TableHead>نام و مسیر فایل</TableHead>
                <TableHead className="w-28">حجم کل</TableHead>
                <TableHead className="w-32">تاریخ بارگذاری</TableHead>
                <TableHead className="w-28 text-center">استفاده در دیتابیس</TableHead>
                <TableHead className="w-36 text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/30">
              {filteredAndSortedBlobs.map((blob, idx) => {
                const isSelected = selectedUrls.includes(blob.url);
                const isHlsVideo = blob.isHls;

                return (
                  <TableRow
                    key={blob.url || blob.pathname || `blob-${idx}`}
                    className={`hover:bg-muted/10 transition ${isSelected ? "bg-[#0381fe]/5" : ""}`}
                  >
                    <TableCell className="text-center">
                      <div
                        onClick={() => toggleSelectOne(blob.url)}
                        className={`w-4 h-4 mx-auto rounded-[6px] flex items-center justify-center cursor-pointer border ${isSelected
                          ? "bg-[#0381fe] border-[#0381fe] text-white"
                          : "border-muted-foreground/40"
                          }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div
                        className="w-11 h-11 rounded-[16px] overflow-hidden bg-muted/60 flex items-center justify-center cursor-pointer relative border border-border/60 shadow-xs"
                        onClick={() => setInspectorBlob(blob)}
                      >
                        {isHlsVideo ? (
                          <Film className="w-5 h-5 text-[#0381fe]" />
                        ) : isImage(blob.pathname) ? (
                          <Image
                            src={blob.url}
                            alt={blob.pathname}
                            fill
                            className="object-cover"
                            sizes="44px"
                          />
                        ) : isVideo(blob.pathname, blob) ? (
                          <Film className="w-5 h-5 text-[#0381fe]" />
                        ) : isAudio(blob.pathname) ? (
                          <Music className="w-5 h-5 text-[#ffa100]" />
                        ) : (
                          <FileText className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div
                        className="font-bold text-xs font-mono truncate max-w-xs md:max-w-md hover:text-[#0381fe] cursor-pointer"
                        onClick={() => setInspectorBlob(blob)}
                        title={blob.pathname}
                      >
                        {blob.hlsDetails?.lessonTitle
                          ? `${blob.hlsDetails.lessonTitle} (${blob.pathname})`
                          : blob.pathname}
                      </div>
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-1">
                        {isHlsVideo ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#7122fa]/10 text-[#7122fa] border border-[#7122fa]/20 font-mono">
                            HLS Stream ({blob.hlsDetails?.resolutions.join(", ")})
                          </span>
                        ) : (
                          <span className="font-mono uppercase text-[10px] px-1.5 py-0.5 rounded bg-muted">
                            {getFileExtension(blob.pathname)}
                          </span>
                        )}
                        {isWebP(blob.pathname) && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20">
                            WebP
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {formatSize(blob.size)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {new Date(blob.uploadedAt).toLocaleDateString("fa-IR")}
                    </TableCell>
                    <TableCell className="text-center">
                      {blob.usage.count > 0 ? (
                        <span
                          className="px-2.5 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20 text-xs font-bold cursor-pointer inline-block"
                          onClick={() => setInspectorBlob(blob)}
                        >
                          {blob.usage.count.toLocaleString("fa-IR")} بخش متصل
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full border border-dashed border-border/80 text-xs text-muted-foreground">
                          بلااستفاده
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 justify-center">
                        <button
                          type="button"
                          className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#0381fe] hover:bg-muted transition"
                          onClick={() => copyToClipboard(blob.url)}
                          title="کپی آدرس"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#0381fe] hover:bg-muted transition"
                          onClick={() => setInspectorBlob(blob)}
                          title="مشاهده جزئیات"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#0381fe] hover:bg-muted transition"
                          onClick={() => handleRenameClick(blob)}
                          title="تغییر نام"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className="p-1.5 rounded-[12px] text-muted-foreground hover:text-[#ff647c] hover:bg-[#ff647c]/10 transition"
                          onClick={() => handleDelete(blob.url)}
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination Controls */}
      <div className="flex items-center justify-between pt-4 border-t border-border/50">
        <div className="text-xs text-muted-foreground font-bold">
          نمایش {filteredAndSortedBlobs.length.toLocaleString("fa-IR")} فایل تجمیع‌شده در این صفحه
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevPage}
            disabled={history.length === 0 || loading}
            className="px-4 py-2 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
            <span>صفحه قبلی</span>
          </button>
          <button
            type="button"
            onClick={handleNextPage}
            disabled={!hasMore || loading}
            className="px-4 py-2 rounded-[20px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1 disabled:opacity-40"
          >
            <span>صفحه بعدی</span>
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* RENAME DIALOG */}
      <Dialog
        open={!!renamingBlob}
        onOpenChange={(open) => !open && setRenamingBlob(null)}
      >
        <DialogContent className="sm:max-w-md rounded-[28px]" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle className="text-base font-bold text-foreground">تغییر نام فایل</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              نام جدید برای فایل رسانه‌ای را وارد کنید. کلیه ارجاعات در دیتابیس خودکار به‌روزرسانی می‌شوند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="filename" className="text-xs font-bold text-foreground">نام فایل و پسوند</Label>
              <input
                id="filename"
                value={newFilename}
                onChange={(e) => setNewFilename(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-left text-xs outline-none transition"
                dir="ltr"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <button
              type="button"
              className="px-5 py-2 rounded-[18px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2 disabled:opacity-50"
              onClick={handleRenameSubmit}
              disabled={isRenaming || !newFilename.trim()}
            >
              {isRenaming && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>ذخیره نام جدید</span>
            </button>
            <button
              type="button"
              className="px-4 py-2 rounded-[18px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition"
              onClick={() => setRenamingBlob(null)}
            >
              انصراف
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PRODUCTION-READY ITEM DETAIL / INSPECTOR MODAL */}
      <Dialog
        open={!!inspectorBlob}
        onOpenChange={(open) => !open && setInspectorBlob(null)}
      >
        <DialogContent
          className="w-[95vw] sm:max-w-4xl md:max-w-5xl lg:max-w-6xl max-h-[92vh] p-0 overflow-hidden border-border/80 shadow-2xl bg-card flex flex-col gap-0 rounded-[32px]"
          dir="rtl"
        >
          {inspectorBlob && (
            <div className="flex flex-col h-full max-h-[92vh] min-h-0 overflow-hidden">
              {/* Modal Top Header */}
              <div className="p-4 px-6 border-b border-border/40 bg-muted/20 flex items-center justify-between gap-4 shrink-0 ps-6 pe-14">
                <div className="flex items-center gap-3.5 overflow-hidden min-w-0">
                  <div className="p-3 rounded-[20px] bg-[#0381fe]/10 text-[#0381fe] shrink-0 shadow-xs">
                    {inspectorBlob.isHls ? (
                      <Film className="w-5 h-5" />
                    ) : isImage(inspectorBlob.pathname) ? (
                      <ImageIcon className="w-5 h-5" />
                    ) : isAudio(inspectorBlob.pathname) ? (
                      <Music className="w-5 h-5 text-[#ffa100]" />
                    ) : (
                      <FileText className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="font-bold text-sm md:text-base font-mono truncate text-foreground leading-snug">
                      {inspectorBlob.hlsDetails?.lessonTitle || inspectorBlob.pathname}
                    </DialogTitle>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {formatSize(inspectorBlob.size)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">•</span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(inspectorBlob.uploadedAt).toLocaleDateString("fa-IR")}
                      </span>
                      {inspectorBlob.isHls && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#7122fa]/10 text-[#7122fa] border border-[#7122fa]/20 font-mono">
                          پکیج استریم HLS
                        </span>
                      )}
                      {isWebP(inspectorBlob.pathname) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20">
                          WebP مدرن
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                    onClick={() => copyToClipboard(inspectorBlob.url, "لینک فایل")}
                  >
                    <Copy className="w-3.5 h-3.5 text-[#0381fe]" />
                    <span className="hidden sm:inline">کپی لینک CDN</span>
                  </button>
                </div>
              </div>

              {/* Main Split Body: Preview Box & Details/Tabs */}
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto min-h-0 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-border/60">
                {/* Column 1: Media Preview Box (5 cols on desktop) */}
                <div className="lg:col-span-5 p-5 md:p-6 bg-muted/15 flex flex-col justify-between space-y-4">
                  <div className="w-full flex items-center justify-center">
                    {inspectorBlob.isHls || isVideo(inspectorBlob.pathname, inspectorBlob) ? (
                      <div className="w-full">
                        <VideoPlayer
                          src={inspectorBlob.url}
                          poster={
                            inspectorBlob.hlsDetails?.thumbnailUrl ||
                            inspectorBlob.mediaAsset?.thumbnailUrl ||
                            undefined
                          }
                          resolutions={inspectorBlob.hlsDetails?.resolutions}
                        />
                      </div>
                    ) : isImage(inspectorBlob.pathname) ? (
                      <div className="relative w-full aspect-square max-h-72 rounded-[24px] overflow-hidden bg-muted/40 border border-border/60 shadow-xs">
                        <Image
                          src={inspectorBlob.url}
                          alt={inspectorBlob.pathname}
                          fill
                          sizes="(max-width: 1024px) 100vw, 40vw"
                          className="object-contain"
                        />
                      </div>
                    ) : isAudio(inspectorBlob.pathname) ? (
                      <div className="w-full p-6 rounded-[24px] bg-card border border-border/80 flex flex-col items-center gap-4 text-center">
                        <div className="p-4 rounded-[20px] bg-[#ffa100]/10 text-[#ffa100]">
                          <Music className="w-10 h-10" />
                        </div>
                        <audio
                          controls
                          src={inspectorBlob.url}
                          className="w-full mt-2"
                        />
                      </div>
                    ) : (
                      <div className="w-full p-8 rounded-[24px] bg-card border border-border/80 flex flex-col items-center gap-3 text-center">
                        <FileText className="w-12 h-12 text-muted-foreground" />
                        <span className="font-mono text-xs font-bold uppercase text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                          {getFileExtension(inspectorBlob.pathname)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Preview Action Buttons */}
                  <div className="flex items-center gap-2.5 w-full pt-2">
                    <a
                      href={inspectorBlob.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 px-4 py-2.5 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#0381fe]" />
                      <span>مشاهده در تب جدید</span>
                    </a>
                    <a
                      href={inspectorBlob.url}
                      download
                      className="flex-1 px-4 py-2.5 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#00c9a7]" />
                      <span>دانلود مستقیم</span>
                    </a>
                  </div>
                </div>

                {/* Column 2: Details & Tabs (7 cols on desktop) */}
                <div className="lg:col-span-7 p-5 md:p-6 flex flex-col justify-between space-y-5 min-w-0 bg-card">
                  <Tabs defaultValue="relations" className="w-full space-y-4" dir="rtl">
                    <TabsList className="grid grid-cols-3 w-full bg-muted/40 p-1 rounded-[20px] h-auto gap-1 border border-border/50">
                      <TabsTrigger
                        value="relations"
                        className="text-xs font-bold py-2.5 px-2 gap-1.5 flex items-center justify-center truncate rounded-[16px] data-[state=active]:bg-card data-[state=active]:text-[#0381fe] data-[state=active]:shadow-xs"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          اتصالات دیتابیس ({inspectorBlob.usage.count})
                        </span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="specs"
                        className="text-xs font-bold py-2.5 px-2 gap-1.5 flex items-center justify-center truncate rounded-[16px] data-[state=active]:bg-card data-[state=active]:text-[#0381fe] data-[state=active]:shadow-xs"
                      >
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">مشخصات فنی</span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="embed"
                        className="text-xs font-bold py-2.5 px-2 gap-1.5 flex items-center justify-center truncate rounded-[16px] data-[state=active]:bg-card data-[state=active]:text-[#0381fe] data-[state=active]:shadow-xs"
                      >
                        <Code className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">کدهای جاگذاری</span>
                      </TabsTrigger>
                    </TabsList>

                    {/* TAB 1: Database Usages & Relations */}
                    <TabsContent value="relations" className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">
                          بخش‌های متصل در سامانه و وبلاگ:
                        </span>
                        <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20">
                          {inspectorBlob.usage.count} اتصال فعال
                        </span>
                      </div>

                      {inspectorBlob.usage.relations &&
                        inspectorBlob.usage.relations.length > 0 ? (
                        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                          {inspectorBlob.usage.relations.map((rel, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-[20px] bg-card border border-border/80 shadow-xs flex items-center justify-between gap-3 hover:border-[#0381fe]/40 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-2 rounded-[14px] bg-muted/60 shrink-0">
                                  {renderEntityIcon(rel.entityType)}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-bold text-foreground block truncate">
                                    {rel.entityTitle}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[#0381fe] font-bold">
                                      {rel.field}
                                    </span>
                                    {rel.isDirectMatch && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full border border-emerald-300 text-emerald-600 bg-emerald-50/50">
                                        مستقیم
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </div>

                              {rel.adminUrl && (
                                <Link
                                  href={rel.adminUrl}
                                  className="px-3 py-1.5 rounded-[14px] bg-muted hover:bg-muted/80 text-foreground text-[11px] font-bold transition flex items-center gap-1 shrink-0"
                                >
                                  <span>مدیریت</span>
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </Link>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-8 rounded-[24px] bg-muted/20 border border-dashed border-border/80 text-center space-y-2">
                          <AlertCircle className="w-6 h-6 text-[#ffa100] mx-auto" />
                          <p className="text-xs font-bold text-foreground">
                            این فایل در هیچ رکورد یا مقاله‌ای از دیتابیس استفاده نشده است.
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            می‌توانید با اطمینان آن را حذف کرده یا جهت استفاده در مقالات جدید نگه دارید.
                          </p>
                        </div>
                      )}
                    </TabsContent>

                    {/* TAB 2: Technical Specs */}
                    <TabsContent value="specs" className="space-y-3 pt-1">
                      <div className="rounded-[24px] bg-muted/20 border border-border/70 p-4 space-y-3 font-mono text-xs">
                        <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                          <span className="text-muted-foreground font-sans text-xs">
                            مسیر فایل (Pathname):
                          </span>
                          <span className="font-bold text-foreground text-left truncate max-w-xs" dir="ltr">
                            {inspectorBlob.pathname}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                          <span className="text-muted-foreground font-sans text-xs">حجم دقیق:</span>
                          <span className="font-bold text-foreground">
                            {formatSize(inspectorBlob.size)} ({inspectorBlob.size.toLocaleString("fa-IR")} بایت)
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                          <span className="text-muted-foreground font-sans text-xs">تاریخ ایجاد:</span>
                          <span className="font-bold text-foreground">
                            {new Date(inspectorBlob.uploadedAt).toLocaleString("fa-IR")}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                          <span className="text-muted-foreground font-sans text-xs">
                            نوع فایل / Mime:
                          </span>
                          <span className="font-bold text-foreground uppercase">
                            {getFileExtension(inspectorBlob.pathname)}
                          </span>
                        </div>

                        {inspectorBlob.isHls && inspectorBlob.hlsDetails && (
                          <>
                            <div className="flex justify-between items-center py-1.5 border-b border-border/40 text-[#7122fa]">
                              <span className="font-sans text-xs">کیفیت‌های HLS:</span>
                              <span className="font-bold">
                                {inspectorBlob.hlsDetails.resolutions.join(", ")}
                              </span>
                            </div>
                            <div className="flex justify-between items-center py-1.5 border-b border-border/40 text-[#7122fa]">
                              <span className="font-sans text-xs">مدت زمان استریم:</span>
                              <span className="font-bold">
                                {formatDuration(inspectorBlob.hlsDetails.durationSec)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center py-1.5 text-[#7122fa]">
                              <span className="font-sans text-xs">تعداد چانک‌های TS:</span>
                              <span className="font-bold">
                                {inspectorBlob.hlsDetails.segmentsCount} فایل
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </TabsContent>

                    {/* TAB 3: Embed Snippets */}
                    <TabsContent value="embed" className="space-y-3 pt-1">
                      <div className="space-y-2">
                        <Label className="text-xs font-bold text-foreground">
                          آدرس مستقیم CDN:
                        </Label>
                        <div className="flex items-center gap-2">
                          <input
                            readOnly
                            value={inspectorBlob.url}
                            className="w-full p-2.5 rounded-[16px] bg-muted/30 border border-border/70 font-mono text-xs text-left outline-none"
                            dir="ltr"
                          />
                          <button
                            type="button"
                            className="p-2.5 rounded-[16px] bg-card hover:bg-muted border border-border/80 text-foreground transition"
                            onClick={() => copyToClipboard(inspectorBlob.url, "آدرس CDN")}
                          >
                            <Copy className="w-4 h-4 text-[#0381fe]" />
                          </button>
                        </div>
                      </div>

                      {isImage(inspectorBlob.pathname) && (
                        <div className="space-y-2">
                          <Label className="text-xs font-bold text-foreground">
                            کد Markdown تصویر:
                          </Label>
                          <div className="flex items-center gap-2">
                            <input
                              readOnly
                              value={`![${inspectorBlob.pathname}](${inspectorBlob.url})`}
                              className="w-full p-2.5 rounded-[16px] bg-muted/30 border border-border/70 font-mono text-xs text-left outline-none"
                              dir="ltr"
                            />
                            <button
                              type="button"
                              className="p-2.5 rounded-[16px] bg-card hover:bg-muted border border-border/80 text-foreground transition"
                              onClick={() =>
                                copyToClipboard(
                                  `![${inspectorBlob.pathname}](${inspectorBlob.url})`,
                                  "کد مارک‌داون"
                                )
                              }
                            >
                              <Copy className="w-4 h-4 text-[#0381fe]" />
                            </button>
                          </div>
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>

                  {/* Modal Action Bar */}
                  <div className="pt-4 border-t border-border/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
                        onClick={() => handleRenameClick(inspectorBlob)}
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#0381fe]" />
                        <span>تغییر نام</span>
                      </button>

                      {isImage(inspectorBlob.pathname) &&
                        !isWebP(inspectorBlob.pathname) && (
                          <button
                            type="button"
                            className="px-4 py-2 rounded-[18px] bg-[#7122fa]/10 hover:bg-[#7122fa]/20 text-[#7122fa] text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
                            onClick={() => handleOptimize(inspectorBlob.url)}
                            disabled={processing === inspectorBlob.url}
                          >
                            {processing === inspectorBlob.url ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Zap className="w-3.5 h-3.5" />
                            )}
                            <span>تبدیل به WebP</span>
                          </button>
                        )}
                    </div>

                    <button
                      type="button"
                      className="px-4 py-2 rounded-[18px] bg-[#ff647c]/10 hover:bg-[#ff647c]/20 text-[#ff647c] text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
                      onClick={() => handleDelete(inspectorBlob.url)}
                      disabled={processing === inspectorBlob.url}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {permissions.canDeleteDirect ? "حذف فایل" : "درخواست حذف"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* REQUEST MODAL */}
      <Dialog
        open={!!requestTarget}
        onOpenChange={(open) => !open && setRequestTarget(null)}
      >
        <DialogContent className="sm:max-w-md rounded-[28px]" dir="rtl">
          <DialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <DialogTitle className="text-base font-bold text-foreground">
              {requestTarget?.action === "DELETE" &&
                "ارسال درخواست حذف رسانه به مدیر"}
              {requestTarget?.action === "RENAME" &&
                "ارسال درخواست تغییر نام رسانه به مدیر"}
              {requestTarget?.action === "EDIT" &&
                "ارسال درخواست ویرایش رسانه به مدیر"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              با توجه به سطح دسترسی شما، این تغییر پس از بررسی و تایید مدیر ارشد
              سامانه بر روی فایل اعمال خواهد شد.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-foreground">فایل انتخابی:</Label>
              <p className="text-xs font-mono text-muted-foreground break-all bg-muted/40 p-3 rounded-[18px] border border-border/70">
                {requestTarget?.blob.pathname}
              </p>
            </div>

            {requestTarget?.action === "RENAME" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">نام جدید درخواستی:</Label>
                <input
                  value={requestNewFilename}
                  onChange={(e) => setRequestNewFilename(e.target.value)}
                  placeholder="new-name.jpg"
                  className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs text-left outline-none"
                  dir="ltr"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">علت یا توضیحات درخواست (اختیاری):</Label>
              <textarea
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                placeholder="مثلاً: تصویر منسوخ شده است و نیاز به حذف دارد..."
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] text-xs outline-none min-h-[80px]"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <button
              type="button"
              onClick={handleCreateMediaRequest}
              disabled={isSubmittingRequest}
              className="px-5 py-2.5 rounded-[18px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmittingRequest ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>ثبت و ارسال درخواست</span>
            </button>
            <button
              type="button"
              className="px-4 py-2.5 rounded-[18px] bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition"
              onClick={() => setRequestTarget(null)}
              disabled={isSubmittingRequest}
            >
              انصراف
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
