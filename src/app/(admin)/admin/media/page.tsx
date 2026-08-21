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
import { HlsVideoPlayer } from "@/components/admin/media/HlsVideoPlayer";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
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
} from "@/components/ui/alert-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface MediaRelation {
  entityType:
    | "post"
    | "post_action"
    | "course"
    | "lesson"
    | "product"
    | "book"
    | "podcast"
    | "user"
    | "notification"
    | "testimonial"
    | "setting"
    | "comment"
    | "chat"
    | "encoding";
  entityId: string;
  entityTitle: string;
  field: string;
  adminUrl?: string;
  isDirectMatch: boolean;
}

export interface HlsAssetDetails {
  assetId: string;
  masterUrl: string;
  thumbnailUrl?: string;
  resolutions: string[];
  segmentsCount: number;
  durationSec?: number;
  status?: string;
  lessonTitle?: string;
  courseTitle?: string;
}

export interface MediaBlob {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: string;
  isHls?: boolean;
  hlsDetails?: HlsAssetDetails;
  usage: {
    count: number;
    locations: string[];
    relations?: MediaRelation[];
  };
  mediaAsset?: any;
}

export default function MediaPage() {
  const [blobs, setBlobs] = useState<MediaBlob[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [replaceTarget, setReplaceTarget] = useState<string | null>(null);

  // View mode
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Selection state
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkOptimizing, setIsBulkOptimizing] = useState(false);

  // Pagination & Search State
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [history, setHistory] = useState<string[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [filterType, setFilterType] = useState<string>("all");
  const [usageFilter, setUsageFilter] = useState<string>("all"); // all, used, unused
  const [sortBy, setSortBy] = useState<string>("date-desc"); // date-desc, date-asc, size-desc, size-asc, usage-desc

  // Rename state
  const [renamingBlob, setRenamingBlob] = useState<MediaBlob | null>(null);
  const [newFilename, setNewFilename] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  // Detail / Inspector Modal State
  const [inspectorBlob, setInspectorBlob] = useState<MediaBlob | null>(null);

  // Multi-upload state
  const [isDragging, setIsDragging] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<
    Array<{
      name: string;
      progress: number;
      status: "pending" | "uploading" | "done" | "error";
    }>
  >([]);
  const [isUploadingMultiple, setIsUploadingMultiple] = useState(false);

  // Permissions state
  const [permissions, setPermissions] = useState({
    canViewAll: true,
    canDeleteDirect: true,
    canEditDirect: true,
    canRequestApproval: true,
    canApproveActions: false,
  });

  // Request approval modal state for restricted roles
  const [requestTarget, setRequestTarget] = useState<{
    blob: MediaBlob;
    action: "DELETE" | "RENAME" | "EDIT";
  } | null>(null);
  const [requestReason, setRequestReason] = useState("");
  const [requestNewFilename, setRequestNewFilename] = useState("");
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  // Next page cursor
  const [nextPageCursor, setNextPageCursor] = useState<string | undefined>(
    undefined
  );

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCursor(undefined);
      setHistory([]);
      setSelectedUrls([]);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const loadMedia = useCallback(
    async (currentCursor?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (currentCursor) params.append("cursor", currentCursor);
        if (debouncedSearch) params.append("search", debouncedSearch);
        params.append("limit", "48");

        const res = await fetch(`/api/admin/media?${params.toString()}`);
        if (!res.ok) throw new Error("خطا در دریافت رسانه‌ها");
        const data = await res.json();
        setBlobs(data.blobs || []);
        setHasMore(data.hasMore);
        setNextPageCursor(data.nextCursor);
        if (data.permissions) {
          setPermissions(data.permissions);
        }
      } catch (error) {
        toast.error("خطا در بارگذاری لیست رسانه‌ها");
        console.error(error);
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch]
  );

  useEffect(() => {
    loadMedia(cursor);
  }, [cursor, debouncedSearch, loadMedia]);

  const handleNextPage = () => {
    if (nextPageCursor) {
      setHistory((prev) => [...prev, cursor || ""]);
      setCursor(nextPageCursor);
      setSelectedUrls([]);
    }
  };

  const handlePrevPage = () => {
    if (history.length > 0) {
      const prevCursor = history[history.length - 1];
      setHistory((prev) => prev.slice(0, -1));
      setCursor(prevCursor === "" ? undefined : prevCursor);
      setSelectedUrls([]);
    }
  };

  // Helper file checks
  const getFileExtension = (pathname: string) => {
    return pathname.split(".").pop()?.toLowerCase() || "";
  };

  const isImage = (pathname: string) => {
    const ext = getFileExtension(pathname);
    return [
      "jpg",
      "jpeg",
      "png",
      "gif",
      "webp",
      "svg",
      "bmp",
      "tiff",
      "ico",
      "avif",
    ].includes(ext);
  };

  const isVideo = (pathname: string, blob?: MediaBlob) => {
    if (blob?.isHls || pathname.endsWith(".m3u8")) return true;
    const ext = getFileExtension(pathname);
    return ["mp4", "webm", "ogg", "mov", "mkv", "m4v", "ts"].includes(ext);
  };

  const isAudio = (pathname: string) => {
    const ext = getFileExtension(pathname);
    return ["mp3", "wav", "aac", "m4a", "flac", "oga"].includes(ext);
  };

  const isDocument = (pathname: string) => {
    const ext = getFileExtension(pathname);
    return [
      "pdf",
      "doc",
      "docx",
      "xls",
      "xlsx",
      "ppt",
      "pptx",
      "txt",
      "zip",
      "rar",
    ].includes(ext);
  };

  const isWebP = (pathname: string) => pathname.toLowerCase().endsWith(".webp");

  const formatSize = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds || seconds <= 0) return null;
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) {
      const remMins = mins % 60;
      return `${hrs}:${remMins < 10 ? "0" : ""}${remMins}:${
        secs < 10 ? "0" : ""
      }${secs}`;
    }
    return `${mins < 10 ? "0" : ""}${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Copy to clipboard helper
  const copyToClipboard = (text: string, label = "آدرس فایل") => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} با موفقیت در کلیپ‌بورد کپی شد`, {
      icon: <Check className="w-4 h-4 text-emerald-500" />,
    });
  };

  // Filter and Sort Blobs
  const filteredAndSortedBlobs = useMemo(() => {
    let result = blobs.filter((blob) => {
      // Type filter
      if (filterType === "hls" && !blob.isHls && !blob.pathname.endsWith(".m3u8"))
        return false;
      if (filterType === "image" && !isImage(blob.pathname)) return false;
      if (filterType === "video" && !isVideo(blob.pathname, blob)) return false;
      if (filterType === "audio" && !isAudio(blob.pathname)) return false;
      if (filterType === "document" && !isDocument(blob.pathname)) return false;
      if (filterType === "webp" && !isWebP(blob.pathname)) return false;
      if (
        filterType === "non-webp" &&
        (!isImage(blob.pathname) || isWebP(blob.pathname))
      )
        return false;

      // Usage filter
      if (usageFilter === "used" && blob.usage.count === 0) return false;
      if (usageFilter === "unused" && blob.usage.count > 0) return false;

      return true;
    });

    // Sorting
    result.sort((a, b) => {
      if (sortBy === "date-desc") {
        return (
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
        );
      }
      if (sortBy === "date-asc") {
        return (
          new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()
        );
      }
      if (sortBy === "size-desc") {
        return b.size - a.size;
      }
      if (sortBy === "size-asc") {
        return a.size - b.size;
      }
      if (sortBy === "usage-desc") {
        return b.usage.count - a.usage.count;
      }
      return 0;
    });

    return result;
  }, [blobs, filterType, usageFilter, sortBy]);

  // Storage Stats Summary
  const stats = useMemo(() => {
    const totalCount = blobs.length;
    const totalSize = blobs.reduce((acc, b) => acc + (b.size || 0), 0);
    const unusedCount = blobs.filter((b) => b.usage.count === 0).length;
    const hlsCount = blobs.filter(
      (b) => b.isHls || b.pathname.endsWith(".m3u8")
    ).length;
    const imageCount = blobs.filter((b) => isImage(b.pathname)).length;
    const webpCount = blobs.filter((b) => isWebP(b.pathname)).length;
    const webpPercentage =
      imageCount > 0 ? Math.round((webpCount / imageCount) * 100) : 0;

    return {
      totalCount,
      totalSize,
      unusedCount,
      hlsCount,
      webpPercentage,
    };
  }, [blobs]);

  // Bulk Selection Handlers
  const toggleSelectAll = () => {
    if (selectedUrls.length === filteredAndSortedBlobs.length) {
      setSelectedUrls([]);
    } else {
      setSelectedUrls(filteredAndSortedBlobs.map((b) => b.url));
    }
  };

  const toggleSelectOne = (url: string) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  // Submit Media Request (for writers/super writers without direct edit/delete perms)
  const handleCreateMediaRequest = async () => {
    if (!requestTarget) return;
    setIsSubmittingRequest(true);
    try {
      const payload: any = {
        mediaUrl: requestTarget.blob.url,
        action: requestTarget.action,
        reason: requestReason,
      };
      if (requestTarget.action === "RENAME") {
        payload.data = { newFilename: requestNewFilename };
      }

      const res = await fetch("/api/admin/media/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ارسال درخواست");

      toast.success(
        data.message || "درخواست شما با موفقیت ثبت و به صف بررسی ارسال شد"
      );
      setRequestTarget(null);
      setRequestReason("");
      setRequestNewFilename("");
    } catch (err: any) {
      toast.error(err.message || "خطا در ثبت درخواست");
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedUrls.length === 0) return;
    if (!permissions.canDeleteDirect) {
      toast.error(
        "شما مجوز حذف مستقیم فایل‌ها را ندارید. لطفاً برای هر فایل درخواست حذف ثبت نمایید."
      );
      return;
    }
    try {
      setIsBulkDeleting(true);
      const res = await fetch("/api/admin/media/actions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: selectedUrls }),
      });

      if (!res.ok) throw new Error("خطا در حذف دسته‌ای فایل‌ها");
      toast.success(`${selectedUrls.length} فایل با موفقیت حذف شدند`);
      setSelectedUrls([]);
      loadMedia(cursor);
    } catch (err: any) {
      toast.error(err.message || "خطا در حذف گروهی");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Single Delete
  const handleDelete = async (url: string) => {
    const targetBlob = blobs.find((b) => b.url === url);
    if (!permissions.canDeleteDirect) {
      if (targetBlob) {
        setRequestTarget({ blob: targetBlob, action: "DELETE" });
      }
      return;
    }

    try {
      setProcessing(url);
      const res = await fetch("/api/admin/media/actions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) throw new Error("Failed to delete");

      toast.success("فایل با موفقیت حذف شد");
      if (inspectorBlob?.url === url) setInspectorBlob(null);
      setSelectedUrls((prev) => prev.filter((u) => u !== url));
      loadMedia(cursor);
    } catch (error) {
      toast.error("خطا در حذف فایل");
    } finally {
      setProcessing(null);
    }
  };

  // Single Optimize
  const handleOptimize = async (url: string) => {
    if (!permissions.canEditDirect) {
      toast.error("بهینه‌سازی و تبدیل فایل‌ها فقط برای مدیران ارشد مجاز است.");
      return;
    }
    try {
      setProcessing(url);
      const res = await fetch("/api/admin/media/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "optimize", url }),
      });

      if (!res.ok) throw new Error("Failed to optimize");
      toast.success("تصویر با موفقیت به WebP تبدیل و فشرده شد");
      if (inspectorBlob?.url === url) setInspectorBlob(null);
      loadMedia(cursor);
    } catch (error) {
      toast.error("خطا در بهینه‌سازی تصویر");
    } finally {
      setProcessing(null);
    }
  };

  // Upload Handlers
  const handleUploadFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;

    setIsUploadingMultiple(true);
    const newItems = Array.from(files).map((f) => ({
      name: f.name,
      progress: 10,
      status: "uploading" as const,
    }));
    setUploadQueue(newItems);

    let successCount = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        setUploadQueue((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, progress: 40 } : item
          )
        );
        await uploadFile(file);
        setUploadQueue((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, progress: 100, status: "done" } : item
          )
        );
        successCount++;
      } catch (e) {
        setUploadQueue((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: "error" } : item
          )
        );
        toast.error(`خطا در آپلود ${file.name}`);
      }
    }

    if (successCount > 0) {
      toast.success(`${successCount} فایل جدید با موفقیت بارگذاری شد`);
      loadMedia(cursor);
    }
    setIsUploadingMultiple(false);
    setTimeout(() => setUploadQueue([]), 4000);
  };

  // Replace Single File
  const triggerReplace = (url: string) => {
    if (!permissions.canEditDirect) {
      toast.error(
        "جایگزینی مستقیم فایل برای نقش شما فعال نیست. لطفاً درخواست ویرایش ثبت نمایید."
      );
      return;
    }
    setReplaceTarget(url);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTarget) return;

    try {
      setProcessing(replaceTarget);
      toast.info("در حال بارگذاری فایل جایگزین...");

      const newBlob = await uploadFile(file);
      toast.info("در حال به‌روزرسانی تمام ارجاعات در دیتابیس...");

      const res = await fetch("/api/admin/media/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "replace_confirm",
          oldUrl: replaceTarget,
          newUrl: newBlob.url,
        }),
      });

      if (!res.ok) throw new Error("Failed to update references");

      toast.success("فایل با موفقیت جایگزین شد و ارجاعات بروز شدند");
      if (inspectorBlob?.url === replaceTarget) setInspectorBlob(null);
      loadMedia(cursor);
    } catch (error) {
      console.error(error);
      toast.error("خطا در جایگزینی فایل");
    } finally {
      setProcessing(null);
      setReplaceTarget(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Rename Handlers
  const handleRenameClick = (blob: MediaBlob) => {
    setRenamingBlob(blob);
    setNewFilename(blob.pathname);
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
        return <Globe className="w-3.5 h-3.5 text-primary shrink-0" />;
    }
  };

  return (
    <div
      className="p-4 md:p-6 space-y-6 min-h-screen relative"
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
        <div className="fixed inset-0 z-50 bg-primary/20 backdrop-blur-sm border-4 border-dashed border-primary flex flex-col items-center justify-center pointer-events-none">
          <div className="p-8 bg-background/90 rounded-3xl shadow-2xl border flex flex-col items-center gap-4 text-center">
            <div className="p-4 rounded-full bg-primary/20 text-primary animate-bounce">
              <Upload className="w-12 h-12" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">
              فایل‌ها را اینجا رها کنید
            </h2>
            <p className="text-sm text-muted-foreground">
              آپلود سریع مستقیم در کتابخانه رسانه‌ها
            </p>
          </div>
        </div>
      )}

      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-3">
              <Layers className="w-8 h-8 text-primary" />
              کتابخانه رسانه‌ها و فایل‌ها
            </h1>
            {!permissions.canViewAll && (
              <Badge
                variant="secondary"
                className="text-xs gap-1 bg-amber-500/10 text-amber-600 border-amber-200"
              >
                <User className="w-3 h-3" />
                رسانه‌های اختصاصی من
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            {!permissions.canViewAll
              ? "مشاهده و مدیریت فایل‌های رسانه‌ای بارگذاری‌شده توسط حساب شما با امکان ارسال درخواست تغییرات"
              : "مرکز مدیریت یکپارچه، تجمیع ویدیوهای HLS، ردگیری دقیق اتصالات دیتابیس و بهینه‌سازی WebP"}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link href="/admin/media/requests">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-9 text-xs border-primary/30 hover:bg-primary/10"
            >
              <ShieldCheck className="w-4 h-4 text-primary" />
              درخواست‌های رسانه
            </Button>
          </Link>

          <Link href="/admin/media/encoding">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-9 text-xs border-primary/30 hover:bg-primary/10"
            >
              <Film className="w-4 h-4 text-primary" />
              انکودینگ ویدیو
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadMedia(cursor)}
            disabled={loading}
            className="gap-1.5 h-9"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            تازه‌سازی
          </Button>

          <Button
            onClick={() => uploadInputRef.current?.click()}
            disabled={isUploadingMultiple}
            className="gap-2 h-9 shadow-md shadow-primary/20"
          >
            {isUploadingMultiple ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            بارگذاری رسانه جدید
          </Button>
        </div>
      </div>

      {/* Storage & Health Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/60 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                تعداد کل فایل‌ها
              </p>
              <p className="text-xl font-bold mt-1 font-mono">
                {stats.totalCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <HardDrive className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/60 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                ویدیوهای HLS تجمیع‌شده
              </p>
              <p className="text-xl font-bold mt-1 font-mono text-purple-600 dark:text-purple-400">
                {stats.hlsCount} پکیج استریم
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <Film className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/60 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                پوشش تصاویر WebP
              </p>
              <p className="text-xl font-bold mt-1 font-mono text-emerald-600 dark:text-emerald-400">
                {stats.webpPercentage}%
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Zap className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-card/60 backdrop-blur-sm border-border/60 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                فایل‌های بلااستفاده (Orphan)
              </p>
              <p className="text-xl font-bold mt-1 font-mono text-amber-600 dark:text-amber-400">
                {stats.unusedCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Upload Queue Overlay Status */}
      {uploadQueue.length > 0 && (
        <Card className="p-4 bg-primary/5 border-primary/20 animate-in fade-in slide-in-from-top-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-primary" />
                در حال پردازش آپلود (
                {uploadQueue.filter((q) => q.status === "done").length} از{" "}
                {uploadQueue.length})
              </span>
              <span>
                {Math.round(
                  (uploadQueue.filter((q) => q.status === "done").length /
                    uploadQueue.length) *
                    100
                )}
                %
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {uploadQueue.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs p-2 rounded-lg bg-background border"
                >
                  <span className="truncate max-w-[180px] font-mono text-[11px]">
                    {item.name}
                  </span>
                  {item.status === "uploading" && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  )}
                  {item.status === "done" && (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                  {item.status === "error" && (
                    <AlertCircle className="w-3.5 h-3.5 text-destructive" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Filter, Search & View Controls Bar */}
      <Card className="p-3.5 shadow-sm border-border/70 space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="جستجوی نام، مسیر فایل، یا موجودیت دیتابیس..."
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

          {/* Filters & Sorters */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Format Type Filter */}
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-9 w-full sm:w-44 text-xs gap-1.5">
                <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="نوع فایل" />
              </SelectTrigger>
              <SelectContent>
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
              <SelectTrigger className="h-9 w-full sm:w-36 text-xs gap-1.5">
                <Info className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="وضعیت ارجاع" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                <SelectItem value="used">فایل‌های دارای استفاده</SelectItem>
                <SelectItem value="unused">فایل‌های بلااستفاده (Orphan)</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort Order */}
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-9 w-full sm:w-36 text-xs gap-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="مرتب‌سازی" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">جدیدترین</SelectItem>
                <SelectItem value="date-asc">قدیمی‌ترین</SelectItem>
                <SelectItem value="size-desc">بیشترین حجم</SelectItem>
                <SelectItem value="size-asc">کمترین حجم</SelectItem>
                <SelectItem value="usage-desc">بیشترین استفاده</SelectItem>
              </SelectContent>
            </Select>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 shrink-0">
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8"
                onClick={() => setViewMode("grid")}
                title="نمای شبکه‌ای (Grid)"
              >
                <LayoutGrid className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8"
                onClick={() => setViewMode("table")}
                title="نمای جدولی (Table)"
              >
                <ListIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Bulk Action Bar (When Items Selected) */}
        {selectedUrls.length > 0 && (
          <div className="flex items-center justify-between p-2.5 bg-primary/10 border border-primary/20 rounded-lg animate-in fade-in">
            <div className="flex items-center gap-3 text-xs font-semibold text-primary">
              <Badge
                variant="secondary"
                className="bg-primary text-primary-foreground"
              >
                {selectedUrls.length} فایل انتخاب شده
              </Badge>
              <span>می‌توانید عملیات گروهی را روی موارد انتخابی اعمال کنید.</span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setSelectedUrls([])}
              >
                لغو انتخاب
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-8 text-xs gap-1.5 shadow-sm"
                    disabled={isBulkDeleting}
                  >
                    {isBulkDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    حذف {selectedUrls.length} مورد
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      حذف گروهی {selectedUrls.length} فایل؟
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      آیا از حذف دائمی این {selectedUrls.length} فایل رسانه‌ای
                      اطمینان دارید؟ اگر پکیج HLS انتخاب شده باشد، تمام قطعات آن
                      به‌طور خودکار پاک خواهند شد.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>انصراف</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleBulkDelete}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      تایید و حذف گروهی
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        )}
      </Card>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex flex-col h-72 w-full items-center justify-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">
            در حال بارگذاری و تجمیع فایل‌های رسانه...
          </p>
        </div>
      ) : filteredAndSortedBlobs.length === 0 ? (
        <Card className="p-12 text-center flex flex-col items-center justify-center gap-3 border-dashed">
          <div className="p-4 rounded-full bg-muted text-muted-foreground">
            <ImageIcon className="w-10 h-10" />
          </div>
          <h3 className="text-lg font-bold">هیچ فایلی یافت نشد</h3>
          <p className="text-xs text-muted-foreground max-w-sm">
            فایلی مطابق با فیلترها و کلمه جستجوی فعلی در این صفحه موجود نیست.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearch("");
              setFilterType("all");
              setUsageFilter("all");
            }}
            className="mt-2"
          >
            پاک کردن فیلترها
          </Button>
        </Card>
      ) : viewMode === "grid" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filteredAndSortedBlobs.map((blob) => {
            const isSelected = selectedUrls.includes(blob.url);
            const isHlsVideo = blob.isHls;
            const posterUrl =
              blob.hlsDetails?.thumbnailUrl || blob.mediaAsset?.thumbnailUrl;

            return (
              <Card
                key={blob.url}
                className={`overflow-hidden flex flex-col group relative rounded-xl transition-all duration-200 border bg-card hover:shadow-md ${
                  isSelected
                    ? "ring-2 ring-primary border-primary bg-primary/5"
                    : "border-border/70"
                }`}
              >
                {/* Selection Checkbox (Top-Right) */}
                <div className="absolute top-2 right-2 z-20">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectOne(blob.url);
                    }}
                    className={`w-6 h-6 rounded-md flex items-center justify-center cursor-pointer transition-all ${
                      isSelected
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-background/80 backdrop-blur-sm border text-transparent hover:text-muted-foreground group-hover:opacity-100 opacity-80"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Usage Badge (Top-Left) */}
                <div className="absolute top-2 left-2 z-20 flex flex-col gap-1 items-start">
                  {blob.usage.count > 0 ? (
                    <Badge
                      variant="secondary"
                      className="bg-emerald-500/90 text-white dark:bg-emerald-600/90 backdrop-blur-sm text-[10px] px-1.5 py-0 h-5"
                    >
                      {blob.usage.count} استفاده
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="bg-background/80 backdrop-blur-sm text-muted-foreground text-[10px] px-1.5 py-0 h-5 border-dashed"
                    >
                      بلااستفاده
                    </Badge>
                  )}

                  {isHlsVideo && (
                    <Badge
                      variant="default"
                      className="bg-primary/95 text-primary-foreground text-[9px] px-1.5 py-0 h-4.5 font-mono shadow-sm"
                    >
                      HLS استریم
                    </Badge>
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
                          <div className="p-2.5 rounded-full bg-primary/90 text-white shadow-lg group-hover:scale-110 transition-transform">
                            <PlayCircle className="w-6 h-6" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 text-primary p-2 text-center">
                        <div className="p-3 rounded-full bg-primary/10 text-primary">
                          <Film className="w-7 h-7" />
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-primary/15 px-2 py-0.5 rounded-full">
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
                    <div className="flex flex-col items-center justify-center gap-1 text-primary">
                      <Film className="w-10 h-10 stroke-1" />
                      <span className="text-[10px] font-mono uppercase bg-primary/10 px-1.5 py-0.5 rounded">
                        {getFileExtension(blob.pathname)}
                      </span>
                    </div>
                  ) : isAudio(blob.pathname) ? (
                    <div className="flex flex-col items-center justify-center gap-1 text-amber-500">
                      <Music className="w-10 h-10 stroke-1" />
                      <span className="text-[10px] font-mono uppercase bg-amber-500/10 px-1.5 py-0.5 rounded">
                        {getFileExtension(blob.pathname)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 text-muted-foreground">
                      <FileText className="w-10 h-10 stroke-1" />
                      <span className="text-[10px] font-mono uppercase bg-muted px-1.5 py-0.5 rounded">
                        {getFileExtension(blob.pathname)}
                      </span>
                    </div>
                  )}

                  {/* Duration overlay if available */}
                  {blob.hlsDetails?.durationSec ? (
                    <div className="absolute bottom-1.5 right-1.5 bg-black/75 backdrop-blur-md text-white text-[10px] px-1.5 py-0.5 rounded font-mono z-10">
                      {formatDuration(blob.hlsDetails.durationSec)}
                    </div>
                  ) : null}

                  {/* Hover Quick Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <Button
                      size="icon"
                      variant="secondary"
                      className="h-8 w-8 rounded-full shadow-lg bg-background/90 hover:bg-background"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectorBlob(blob);
                      }}
                      title="مشاهده جزئیات کامل"
                    >
                      <Eye className="w-4 h-4 text-foreground" />
                    </Button>
                    <Button
                      size="icon"
                      variant="secondary"
                      className="h-8 w-8 rounded-full shadow-lg bg-background/90 hover:bg-background"
                      onClick={(e) => {
                        e.stopPropagation();
                        copyToClipboard(blob.url);
                      }}
                      title="کپی لینک مستقیم"
                    >
                      <Copy className="w-4 h-4 text-foreground" />
                    </Button>
                  </div>
                </div>

                {/* Card Info */}
                <CardContent className="p-2.5 flex-1 flex flex-col gap-1">
                  <div
                    className="truncate font-medium text-xs leading-tight font-mono text-foreground hover:text-primary cursor-pointer"
                    title={blob.hlsDetails?.lessonTitle || blob.pathname}
                    onClick={() => setInspectorBlob(blob)}
                  >
                    {blob.hlsDetails?.lessonTitle
                      ? `${blob.hlsDetails.lessonTitle}`
                      : blob.pathname}
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-muted-foreground mt-auto pt-1.5 font-mono border-t border-border/40">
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
                </CardContent>

                {/* Card Footer Actions */}
                <CardFooter className="p-1.5 px-2 flex justify-between items-center gap-1 border-t bg-muted/20">
                  <div className="flex items-center gap-0.5">
                    {/* Copy URL */}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-primary"
                            onClick={() => copyToClipboard(blob.url)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>کپی آدرس فایل</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    {/* Download */}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-primary"
                            asChild
                          >
                            <a href={blob.url} download>
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>دانلود فایل</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    {/* Optimize (WebP) */}
                    {isImage(blob.pathname) && !isWebP(blob.pathname) && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                              onClick={() => handleOptimize(blob.url)}
                              disabled={processing === blob.url}
                            >
                              {processing === blob.url ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Zap className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>تبدیل به WebP مدرن</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>

                  {/* Actions (Rename / Delete) */}
                  <div className="flex items-center gap-0.5">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-primary"
                            onClick={() => handleRenameClick(blob)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>تغییر نام</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDelete(blob.url)}
                            disabled={processing === blob.url}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          {permissions.canDeleteDirect
                            ? "حذف فایل"
                            : "درخواست حذف"}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <Card className="overflow-hidden border-border/70 shadow-sm">
          <Table dir="rtl">
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-12 text-center">
                  <div
                    onClick={toggleSelectAll}
                    className={`w-4 h-4 mx-auto rounded flex items-center justify-center cursor-pointer border ${
                      selectedUrls.length === filteredAndSortedBlobs.length &&
                      filteredAndSortedBlobs.length > 0
                        ? "bg-primary border-primary text-primary-foreground"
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
                <TableHead className="w-36 text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedBlobs.map((blob) => {
                const isSelected = selectedUrls.includes(blob.url);
                const isHlsVideo = blob.isHls;

                return (
                  <TableRow
                    key={blob.url}
                    className={`hover:bg-muted/30 transition-colors ${
                      isSelected ? "bg-primary/5" : ""
                    }`}
                  >
                    <TableCell className="text-center">
                      <div
                        onClick={() => toggleSelectOne(blob.url)}
                        className={`w-4 h-4 mx-auto rounded flex items-center justify-center cursor-pointer border ${
                          isSelected
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-muted-foreground/40"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div
                        className="w-10 h-10 rounded-lg overflow-hidden bg-muted/60 flex items-center justify-center cursor-pointer relative border"
                        onClick={() => setInspectorBlob(blob)}
                      >
                        {isHlsVideo ? (
                          <Film className="w-5 h-5 text-primary" />
                        ) : isImage(blob.pathname) ? (
                          <Image
                            src={blob.url}
                            alt={blob.pathname}
                            fill
                            className="object-cover"
                            sizes="40px"
                          />
                        ) : isVideo(blob.pathname, blob) ? (
                          <Film className="w-5 h-5 text-primary" />
                        ) : isAudio(blob.pathname) ? (
                          <Music className="w-5 h-5 text-amber-500" />
                        ) : (
                          <FileText className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div
                        className="font-medium text-xs font-mono truncate max-w-xs md:max-w-md hover:text-primary cursor-pointer"
                        onClick={() => setInspectorBlob(blob)}
                        title={blob.pathname}
                      >
                        {blob.hlsDetails?.lessonTitle
                          ? `${blob.hlsDetails.lessonTitle} (${blob.pathname})`
                          : blob.pathname}
                      </div>
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                        {isHlsVideo ? (
                          <Badge
                            variant="secondary"
                            className="text-[9px] py-0 px-1.5 bg-primary/10 text-primary border-primary/20 font-mono"
                          >
                            HLS Stream ({blob.hlsDetails?.resolutions.join(", ")})
                          </Badge>
                        ) : (
                          <span className="font-mono uppercase">
                            {getFileExtension(blob.pathname)}
                          </span>
                        )}
                        {isWebP(blob.pathname) && (
                          <Badge
                            variant="outline"
                            className="text-[9px] py-0 px-1 text-emerald-600 border-emerald-300"
                          >
                            WebP
                          </Badge>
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
                        <Badge
                          variant="secondary"
                          className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 text-xs cursor-pointer"
                          onClick={() => setInspectorBlob(blob)}
                        >
                          {blob.usage.count} بخش متصل
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-xs text-muted-foreground border-dashed"
                        >
                          بلااستفاده
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 justify-end">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          onClick={() => copyToClipboard(blob.url)}
                          title="کپی آدرس"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          onClick={() => setInspectorBlob(blob)}
                          title="مشاهده جزئیات"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          onClick={() => handleRenameClick(blob)}
                          title="تغییر نام"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(blob.url)}
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Pagination Controls */}
      <div className="flex items-center justify-between pt-2 border-t border-border/50">
        <div className="text-xs text-muted-foreground">
          نمایش {filteredAndSortedBlobs.length} فایل تجمیع‌شده در این صفحه
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrevPage}
            disabled={history.length === 0 || loading}
            className="gap-1 text-xs"
          >
            <ChevronRight className="h-4 w-4" />
            صفحه قبلی
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNextPage}
            disabled={!hasMore || loading}
            className="gap-1 text-xs"
          >
            صفحه بعدی
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* RENAME DIALOG */}
      <Dialog
        open={!!renamingBlob}
        onOpenChange={(open) => !open && setRenamingBlob(null)}
      >
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تغییر نام فایل</DialogTitle>
            <DialogDescription>
              نام جدید برای فایل رسانه‌ای را وارد کنید. کلیه ارجاعات در دیتابیس
              خودکار به‌روزرسانی می‌شوند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="filename">نام فایل و پسوند</Label>
              <Input
                id="filename"
                value={newFilename}
                onChange={(e) => setNewFilename(e.target.value)}
                className="font-mono text-left text-xs"
                dir="ltr"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setRenamingBlob(null)}>
              انصراف
            </Button>
            <Button
              onClick={handleRenameSubmit}
              disabled={isRenaming || !newFilename.trim()}
            >
              {isRenaming && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              ذخیره نام جدید
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PRODUCTION-READY ITEM DETAIL / INSPECTOR MODAL */}
      <Dialog
        open={!!inspectorBlob}
        onOpenChange={(open) => !open && setInspectorBlob(null)}
      >
        <DialogContent
          className="w-[95vw] sm:max-w-4xl md:max-w-5xl lg:max-w-6xl max-h-[92vh] p-0 overflow-hidden border-border/80 shadow-2xl bg-card flex flex-col gap-0"
          dir="rtl"
        >
          {inspectorBlob && (
            <div className="flex flex-col h-full max-h-[92vh] min-h-0 overflow-hidden">
              {/* Modal Top Header */}
              <div className="p-4 px-6 border-b bg-muted/20 flex items-center justify-between gap-4 shrink-0 ps-6 pe-14">
                <div className="flex items-center gap-3 overflow-hidden min-w-0">
                  <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                    {inspectorBlob.isHls ? (
                      <Film className="w-5 h-5" />
                    ) : isImage(inspectorBlob.pathname) ? (
                      <ImageIcon className="w-5 h-5" />
                    ) : isAudio(inspectorBlob.pathname) ? (
                      <Music className="w-5 h-5 text-amber-500" />
                    ) : (
                      <FileText className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="font-bold text-sm md:text-base font-mono truncate text-foreground leading-snug">
                      {inspectorBlob.hlsDetails?.lessonTitle ||
                        inspectorBlob.pathname}
                    </DialogTitle>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {formatSize(inspectorBlob.size)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">•</span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(inspectorBlob.uploadedAt).toLocaleDateString(
                          "fa-IR"
                        )}
                      </span>
                      {inspectorBlob.isHls && (
                        <Badge
                          variant="secondary"
                          className="text-[10px] bg-primary/15 text-primary font-mono py-0 px-1.5 h-5"
                        >
                          پکیج استریم HLS
                        </Badge>
                      )}
                      {isWebP(inspectorBlob.pathname) && (
                        <Badge
                          variant="outline"
                          className="text-[10px] text-emerald-600 border-emerald-300 py-0 px-1.5 h-5"
                        >
                          WebP مدرن
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => copyToClipboard(inspectorBlob.url, "لینک فایل")}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">کپی لینک CDN</span>
                  </Button>
                </div>
              </div>

              {/* Main Split Body: Preview Box & Details/Tabs */}
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto min-h-0 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-border/60">
                {/* Column 1: Media Preview Box (5 cols on desktop) */}
                <div className="lg:col-span-5 p-5 md:p-6 bg-muted/15 flex flex-col justify-between space-y-4">
                  <div className="w-full flex items-center justify-center">
                    {inspectorBlob.isHls || isVideo(inspectorBlob.pathname, inspectorBlob) ? (
                      <div className="w-full">
                        <HlsVideoPlayer
                          src={inspectorBlob.url}
                          poster={
                            inspectorBlob.hlsDetails?.thumbnailUrl ||
                            inspectorBlob.mediaAsset?.thumbnailUrl
                          }
                          resolutions={inspectorBlob.hlsDetails?.resolutions}
                          durationSec={inspectorBlob.hlsDetails?.durationSec}
                          title={
                            inspectorBlob.hlsDetails?.lessonTitle ||
                            inspectorBlob.pathname
                          }
                        />
                      </div>
                    ) : isImage(inspectorBlob.pathname) ? (
                      <div className="relative w-full aspect-video md:aspect-4/3 max-h-[340px] rounded-xl overflow-hidden shadow-sm border bg-background/50 flex items-center justify-center p-2">
                        <Image
                          src={inspectorBlob.url}
                          alt={inspectorBlob.pathname}
                          fill
                          className="object-contain"
                          sizes="(max-width: 1024px) 100vw, 40vw"
                        />
                      </div>
                    ) : isAudio(inspectorBlob.pathname) ? (
                      <div className="w-full p-6 rounded-xl bg-background border shadow-xs flex flex-col items-center justify-center gap-3 text-center">
                        <div className="p-3.5 rounded-full bg-amber-500/10 text-amber-500">
                          <Music className="w-10 h-10" />
                        </div>
                        <audio
                          src={inspectorBlob.url}
                          controls
                          className="w-full mt-2"
                        />
                      </div>
                    ) : (
                      <div className="w-full p-8 rounded-xl bg-background border shadow-xs flex flex-col items-center justify-center gap-3 text-center">
                        <FileText className="w-12 h-12 text-muted-foreground" />
                        <span className="font-mono text-xs font-bold uppercase text-muted-foreground bg-muted px-2 py-0.5 rounded">
                          {getFileExtension(inspectorBlob.pathname)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Preview Action Buttons */}
                  <div className="flex items-center gap-2 w-full pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5 text-xs h-9"
                      asChild
                    >
                      <a
                        href={inspectorBlob.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        مشاهده در تب جدید
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5 text-xs h-9"
                      asChild
                    >
                      <a href={inspectorBlob.url} download>
                        <Download className="w-3.5 h-3.5" />
                        دانلود مستقیم فایل
                      </a>
                    </Button>
                  </div>
                </div>

                {/* Column 2: Details & Tabs (7 cols on desktop) */}
                <div className="lg:col-span-7 p-5 md:p-6 flex flex-col justify-between space-y-5 min-w-0 bg-card">
                  <Tabs defaultValue="relations" className="w-full space-y-4" dir="rtl">
                    <TabsList className="grid grid-cols-3 w-full bg-muted/70 p-1 rounded-xl h-auto gap-1">
                      <TabsTrigger
                        value="relations"
                        className="text-xs font-medium py-2 px-2 gap-1.5 flex items-center justify-center truncate rounded-lg data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0 text-primary" />
                        <span className="truncate">
                          اتصالات دیتابیس ({inspectorBlob.usage.count})
                        </span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="specs"
                        className="text-xs font-medium py-2 px-2 gap-1.5 flex items-center justify-center truncate rounded-lg data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs"
                      >
                        <Info className="w-3.5 h-3.5 shrink-0 text-blue-500" />
                        <span className="truncate">مشخصات فنی</span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="embed"
                        className="text-xs font-medium py-2 px-2 gap-1.5 flex items-center justify-center truncate rounded-lg data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs"
                      >
                        <Code className="w-3.5 h-3.5 shrink-0 text-purple-500" />
                        <span className="truncate">کدهای جاگذاری</span>
                      </TabsTrigger>
                    </TabsList>

                    {/* TAB 1: Database Usages & Relations */}
                    <TabsContent value="relations" className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">
                          بخش‌های متصل در سامانه و وبلاگ:
                        </span>
                        <Badge
                          variant={
                            inspectorBlob.usage.count > 0 ? "secondary" : "outline"
                          }
                          className="text-xs font-mono"
                        >
                          {inspectorBlob.usage.count} اتصال فعال
                        </Badge>
                      </div>

                      {inspectorBlob.usage.relations &&
                      inspectorBlob.usage.relations.length > 0 ? (
                        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                          {inspectorBlob.usage.relations.map((rel, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-card border border-border/80 shadow-xs flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-2 rounded-lg bg-muted/60 shrink-0">
                                  {renderEntityIcon(rel.entityType)}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-bold text-foreground block truncate">
                                    {rel.entityTitle}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                                    <span className="text-primary font-medium">
                                      {rel.field}
                                    </span>
                                    {rel.isDirectMatch && (
                                      <Badge
                                        variant="outline"
                                        className="text-[9px] py-0 px-1 border-emerald-300 text-emerald-600"
                                      >
                                        مستقیم
                                      </Badge>
                                    )}
                                  </span>
                                </div>
                              </div>

                              {rel.adminUrl && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10 shrink-0"
                                  asChild
                                >
                                  <Link href={rel.adminUrl}>
                                    ویرایش
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </Link>
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : inspectorBlob.usage.locations.length > 0 ? (
                        <div className="max-h-64 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-muted/30 border text-xs">
                          {inspectorBlob.usage.locations.map((loc, i) => (
                            <div
                              key={i}
                              className="flex items-center gap-2 py-2 px-2.5 rounded-lg bg-card border text-muted-foreground"
                            >
                              <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                              <span className="truncate">{loc}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-3">
                          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <span className="font-bold text-sm block text-amber-800 dark:text-amber-300">
                              فایل بلااستفاده (Orphan)
                            </span>
                            <p className="leading-relaxed text-muted-foreground">
                              این فایل در هیچ یک از مقالات، دوره‌ها، جلسات، کاربران
                              یا تنظیمات سایت شناسایی نشد. در صورت عدم نیاز،
                              می‌توانید آن را با خیال راحت حذف نمایید.
                            </p>
                          </div>
                        </div>
                      )}
                    </TabsContent>

                    {/* TAB 2: Technical Specs */}
                    <TabsContent value="specs" className="space-y-3 pt-1">
                      <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-muted/40 border text-xs">
                        <div>
                          <span className="text-muted-foreground text-[11px] block mb-0.5">
                            حجم فایل:
                          </span>
                          <span className="font-mono font-semibold text-foreground">
                            {formatSize(inspectorBlob.size)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-[11px] block mb-0.5">
                            فرمت / نوع:
                          </span>
                          <span className="font-mono font-semibold uppercase text-foreground">
                            {inspectorBlob.isHls
                              ? "HLS Playlist (m3u8)"
                              : getFileExtension(inspectorBlob.pathname)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-[11px] block mb-0.5">
                            تاریخ بارگذاری:
                          </span>
                          <span className="font-mono text-foreground">
                            {new Date(
                              inspectorBlob.uploadedAt
                            ).toLocaleDateString("fa-IR")}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-[11px] block mb-0.5">
                            وضعیت بهینگی:
                          </span>
                          <span className="font-semibold">
                            {inspectorBlob.isHls ? (
                              <span className="text-purple-600 dark:text-purple-400">
                                استریم انکودشده ({inspectorBlob.hlsDetails?.resolutions.length || 3} کیفیت)
                              </span>
                            ) : isWebP(inspectorBlob.pathname) ? (
                              <span className="text-emerald-600 dark:text-emerald-400">WebP استاندارد</span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400">فرمت معمولی</span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* S3 Key */}
                      <div className="space-y-1">
                        <Label className="text-xs">مسیر ذخیره‌سازی ابری (S3 Key):</Label>
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={inspectorBlob.pathname}
                            readOnly
                            className="font-mono text-left text-xs bg-muted/30 h-8.5"
                            dir="ltr"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8.5 px-3 text-xs gap-1 shrink-0"
                            onClick={() => copyToClipboard(inspectorBlob.pathname, "مسیر فایل")}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            کپی
                          </Button>
                        </div>
                      </div>

                      {/* CDN Direct URL */}
                      <div className="space-y-1">
                        <Label className="text-xs">آدرس عمومی مستقیم (CDN URL):</Label>
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={inspectorBlob.url}
                            readOnly
                            className="font-mono text-left text-xs bg-muted/30 h-8.5"
                            dir="ltr"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8.5 px-3 text-xs gap-1 shrink-0"
                            onClick={() => copyToClipboard(inspectorBlob.url, "لینک CDN")}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            کپی
                          </Button>
                        </div>
                      </div>
                    </TabsContent>

                    {/* TAB 3: Embed Snippets */}
                    <TabsContent value="embed" className="space-y-3 pt-1">
                      {/* Markdown Embed */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">
                          کد مارک‌داون (Markdown):
                        </Label>
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={`![${inspectorBlob.pathname}](${inspectorBlob.url})`}
                            readOnly
                            className="font-mono text-left text-xs bg-muted/30 h-8.5"
                            dir="ltr"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8.5 px-3 text-xs gap-1 shrink-0"
                            onClick={() =>
                              copyToClipboard(
                                `![${inspectorBlob.pathname}](${inspectorBlob.url})`,
                                "کد مارک‌داون"
                              )
                            }
                          >
                            <Copy className="w-3.5 h-3.5" />
                            کپی
                          </Button>
                        </div>
                      </div>

                      {/* HTML Tag Embed */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">
                          کد HTML تگ جاگذاری:
                        </Label>
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={
                              inspectorBlob.isHls ||
                              isVideo(inspectorBlob.pathname, inspectorBlob)
                                ? `<video src="${inspectorBlob.url}" controls></video>`
                                : `<img src="${inspectorBlob.url}" alt="${inspectorBlob.pathname}" loading="lazy" />`
                            }
                            readOnly
                            className="font-mono text-left text-xs bg-muted/30 h-8.5"
                            dir="ltr"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8.5 px-3 text-xs gap-1 shrink-0"
                            onClick={() =>
                              copyToClipboard(
                                inspectorBlob.isHls ||
                                  isVideo(inspectorBlob.pathname, inspectorBlob)
                                  ? `<video src="${inspectorBlob.url}" controls></video>`
                                  : `<img src="${inspectorBlob.url}" alt="${inspectorBlob.pathname}" loading="lazy" />`,
                                "کد HTML"
                              )
                            }
                          >
                            <Copy className="w-3.5 h-3.5" />
                            کپی
                          </Button>
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>

                  {/* Operations Action Bar in Inspector Footer */}
                  <div className="pt-4 border-t border-border/60 flex flex-wrap gap-2 justify-between items-center mt-auto shrink-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs gap-1.5 h-9"
                        onClick={() => {
                          setInspectorBlob(null);
                          handleRenameClick(inspectorBlob);
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        تغییر نام
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs gap-1.5 h-9"
                        onClick={() => triggerReplace(inspectorBlob.url)}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        جایگزینی هوشمند
                      </Button>

                      {isImage(inspectorBlob.pathname) &&
                        !isWebP(inspectorBlob.pathname) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs gap-1.5 h-9 text-purple-600 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-purple-950/30"
                            onClick={() => handleOptimize(inspectorBlob.url)}
                          >
                            <Zap className="w-3.5 h-3.5" />
                            تبدیل به WebP
                          </Button>
                        )}
                    </div>

                    <Button
                      variant="destructive"
                      size="sm"
                      className="text-xs gap-1.5 h-9"
                      onClick={() => handleDelete(inspectorBlob.url)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {permissions.canDeleteDirect
                        ? "حذف کامل فایل"
                        : "ثبت درخواست حذف"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Media Action Request Dialog for Writers / Super Writers */}
      <Dialog
        open={!!requestTarget}
        onOpenChange={(open) => !open && setRequestTarget(null)}
      >
        <DialogContent dir="rtl" className="text-right sm:max-w-md">
          <DialogHeader className="text-right sm:text-right">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <DialogTitle>
              {requestTarget?.action === "DELETE" &&
                "ارسال درخواست حذف رسانه به مدیر"}
              {requestTarget?.action === "RENAME" &&
                "ارسال درخواست تغییر نام رسانه به مدیر"}
              {requestTarget?.action === "EDIT" &&
                "ارسال درخواست ویرایش رسانه به مدیر"}
            </DialogTitle>
            <DialogDescription>
              با توجه به سطح دسترسی شما، این تغییر پس از بررسی و تایید مدیر ارشد
              سامانه بر روی فایل اعمال خواهد شد.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-1">
              <Label className="text-xs">فایل انتخابی:</Label>
              <p className="text-xs font-mono text-muted-foreground break-all bg-muted/40 p-2 rounded-lg border">
                {requestTarget?.blob.pathname}
              </p>
            </div>

            {requestTarget?.action === "RENAME" && (
              <div className="space-y-1.5">
                <Label className="text-xs">نام جدید درخواستی:</Label>
                <Input
                  value={requestNewFilename}
                  onChange={(e) => setRequestNewFilename(e.target.value)}
                  placeholder="new-name.jpg"
                  className="font-mono text-xs"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs">علت یا توضیحات درخواست (اختیاری):</Label>
              <Input
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                placeholder="مثلاً: تصویر منسوخ شده است و نیاز به حذف دارد..."
                className="text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              onClick={handleCreateMediaRequest}
              disabled={isSubmittingRequest}
              className="gap-1.5"
            >
              {isSubmittingRequest ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              ثبت و ارسال درخواست
            </Button>
            <Button
              variant="outline"
              onClick={() => setRequestTarget(null)}
              disabled={isSubmittingRequest}
            >
              انصراف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
