"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/admin/button";
import { Progress } from "@/components/ui/admin/progress";
import { Badge } from "@/components/ui/admin/badge";
import { toast } from "sonner";
import {
  UploadCloud,
  Film,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Play,
  FileVideo,
  X,
  FolderOpen,
  Square,
} from "lucide-react";
import { MediaPicker } from "@/components/admin/media-picker";

export interface MediaAssetSummary {
  id: string;
  title?: string | null;
  status: "DRAFT" | "UPLOADING" | "QUEUED" | "PROCESSING" | "READY" | "FAILED";
  encodingProgress: number;
  hlsMasterUrl?: string | null;
  thumbnailUrl?: string | null;
  durationSec?: number;
  resolutions?: string[];
  errorMessage?: string | null;
}

interface VideoAssetUploaderProps {
  initialAsset?: MediaAssetSummary | null;
  initialVideoUrl?: string | null;
  lessonId?: string;
  onAssetChange: (asset: MediaAssetSummary | null, rawUrl?: string) => void;
}

const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunk for multipart

export function VideoAssetUploader({
  initialAsset,
  initialVideoUrl,
  lessonId,
  onAssetChange,
}: VideoAssetUploaderProps) {
  const [asset, setAsset] = useState<MediaAssetSummary | null>(initialAsset || null);
  const [videoUrl, setVideoUrl] = useState<string | null>(initialVideoUrl || null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadPhase, setUploadPhase] = useState<string>("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setAsset(initialAsset || null);
  }, [initialAsset]);

  useEffect(() => {
    setVideoUrl(initialVideoUrl || null);
  }, [initialVideoUrl]);

  // Polling for encoding progress when QUEUED or PROCESSING
  useEffect(() => {
    if (asset?.id && (asset.status === "QUEUED" || asset.status === "PROCESSING")) {
      pollIntervalRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/v1/media/encode?assetId=${asset.id}`);
          if (res.ok) {
            const data = await res.json();
            if (data.asset) {
              setAsset(data.asset);
              onAssetChange(data.asset, data.asset.hlsMasterUrl || videoUrl || undefined);

              if (data.asset.status === "READY") {
                toast.success("ویدیو با موفقیت پردازش و آماده پخش شد!");
                if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
              } else if (data.asset.status === "FAILED") {
                toast.error(`خطا در پردازش ویدیو: ${data.asset.errorMessage || "نامشخص"}`);
                if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
              }
            }
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 3000);
    }

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [asset?.id, asset?.status, onAssetChange, videoUrl]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
      toast.error("لطفاً یک فایل ویدیویی معتبر انتخاب کنید.");
      return;
    }

    try {
      setUploading(true);
      setUploadProgress(0);
      setUploadPhase("دریافت امضای آپلود مستقیم S3...");

      // 1. If file <= 100MB, use single PUT upload
      if (file.size <= 100 * 1024 * 1024) {
        const res = await fetch("/api/v1/media/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "single",
            filename: file.name,
            contentType: file.type || "video/mp4",
            lessonId,
            fileSize: file.size,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "خطا در دریافت لینک مستقیم آپلود");
        }
        const { uploadUrl, assetId } = await res.json();

        setUploadPhase("ارسال فایل ویدیویی به سرور ذخیره‌سازی ابری...");
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("PUT", uploadUrl);

          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable) {
              const pct = Math.round((evt.loaded / evt.total) * 100);
              setUploadProgress(pct);
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`آپلود با کد وضعیت ${xhr.status} ناموفق بود.`));
            }
          };
          xhr.onerror = () => reject(new Error("خطای شبکه در ارسال فایل به باکت."));
          xhr.send(file);
        });

        setUploadPhase("شروع پایپ‌لاین انکودینگ FFmpeg و رمزنگاری HLS...");
        await fetch("/api/v1/media/encode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetId, action: "start" }),
        });

        const newAsset: MediaAssetSummary = {
          id: assetId,
          title: file.name,
          status: "PROCESSING",
          encodingProgress: 5,
        };
        setAsset(newAsset);
        setVideoUrl(null);
        onAssetChange(newAsset);
        toast.success("ویدیو آپلود شد و پردازش آغاز گردید.");
      } else {
        // 2. Multipart Upload for large files (> 100MB)
        setUploadPhase("آغاز آپلود چندبخشی (Multipart)...");
        const initRes = await fetch("/api/v1/media/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "init-multipart",
            filename: file.name,
            contentType: file.type || "video/mp4",
            lessonId,
            fileSize: file.size,
          }),
        });

        if (!initRes.ok) throw new Error("خطا در ایجاد نشست آپلود چندبخشی");
        const { uploadId, key, assetId } = await initRes.json();

        const totalParts = Math.ceil(file.size / CHUNK_SIZE);
        const uploadedParts: Array<{ ETag: string; PartNumber: number }> = [];

        for (let i = 0; i < totalParts; i++) {
          const partNumber = i + 1;
          const start = i * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, file.size);
          const chunk = file.slice(start, end);

          setUploadPhase(`در حال ارسال بخش ${partNumber} از ${totalParts}...`);

          const partUrlRes = await fetch("/api/v1/media/upload-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "get-part-url",
              key,
              uploadId,
              partNumber,
            }),
          });

          if (!partUrlRes.ok) throw new Error(`خطا در دریافت لینک بخش ${partNumber}`);
          const { partUrl } = await partUrlRes.json();

          const etag = await new Promise<string>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("PUT", partUrl);
            xhr.onload = () => {
              const rawEtag = xhr.getResponseHeader("ETag") || `"${partNumber}"`;
              resolve(rawEtag);
            };
            xhr.onerror = () => reject(new Error(`خطای شبکه در ارسال قطعه ${partNumber}`));
            xhr.send(chunk);
          });

          uploadedParts.push({ ETag: etag, PartNumber: partNumber });
          const pct = Math.round((partNumber / totalParts) * 100);
          setUploadProgress(pct);
        }

        setUploadPhase("نهایی‌سازی فایل در باکت ابری...");
        const compRes = await fetch("/api/v1/media/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete-multipart",
            key,
            uploadId,
            parts: uploadedParts,
            assetId,
          }),
        });

        if (!compRes.ok) throw new Error("خطا در ترکیب قطعات آپلودشده");

        setUploadPhase("شروع انکودینگ هوشمند HLS...");
        await fetch("/api/v1/media/encode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetId, action: "start" }),
        });

        const newAsset: MediaAssetSummary = {
          id: assetId,
          title: file.name,
          status: "PROCESSING",
          encodingProgress: 5,
        };
        setAsset(newAsset);
        setVideoUrl(null);
        onAssetChange(newAsset);
        toast.success("ویدیو با موفقیت بارگذاری شد و در حال انکودینگ است.");
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      toast.error(err.message || "خطا در بارگذاری فایل ویدیو");
    } finally {
      setUploading(false);
      setUploadPhase("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Handle selecting an existing video from Admin Media Library
  const handleSelectFromMediaLibrary = async (selectedUrl: string) => {
    setVideoUrl(selectedUrl);

    try {
      toast.info("در حال اتصال ویدیوی انتخابی به سیستم انکودینگ...");
      const res = await fetch("/api/v1/media/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register-existing",
          url: selectedUrl,
          lessonId,
        }),
      });

      if (res.ok) {
        const { assetId, rawS3Key } = await res.json();
        await fetch("/api/v1/media/encode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetId, action: "start" }),
        });

        const newAsset: MediaAssetSummary = {
          id: assetId,
          title: rawS3Key.split("/").pop() || "ویدیوی انتخابی",
          status: "PROCESSING",
          encodingProgress: 5,
        };
        setAsset(newAsset);
        onAssetChange(newAsset, selectedUrl);
        toast.success("ویدیو انتخاب شد و انکودینگ آغاز گردید.");
      } else {
        onAssetChange(null, selectedUrl);
        toast.success("آدرس ویدیو با موفقیت انتخاب شد.");
      }
    } catch (e) {
      onAssetChange(null, selectedUrl);
      toast.success("ویدیو انتخاب شد.");
    }
  };

  const handleRetryEncoding = async () => {
    if (!asset?.id) return;
    try {
      setIsProcessingAction(true);
      const res = await fetch("/api/v1/media/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: asset.id, action: "start" }),
      });
      if (res.ok) {
        setAsset((prev) => (prev ? { ...prev, status: "PROCESSING", encodingProgress: 5 } : null));
        toast.success("انکودینگ ویدیو مجدداً آغاز شد.");
      } else {
        toast.error("خطا در ارسال مجدد به پردازش.");
      }
    } catch (e) {
      toast.error("خطا در برقراری ارتباط.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleStopEncoding = async () => {
    if (!asset?.id) return;
    try {
      setIsProcessingAction(true);
      const res = await fetch("/api/v1/media/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: asset.id, action: "stop" }),
      });
      if (res.ok) {
        setAsset((prev) => (prev ? { ...prev, status: "FAILED", encodingProgress: 0, errorMessage: "توسط کاربر متوقف شد." } : null));
        toast.info("پردازش ویدیو متوقف شد.");
      } else {
        toast.error("خطا در توقف پردازش.");
      }
    } catch (e) {
      toast.error("خطا در برقراری ارتباط.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleRemoveAsset = () => {
    setAsset(null);
    setVideoUrl(null);
    onAssetChange(null, undefined);
  };

  const hasVideo = !!asset || !!videoUrl;

  return (
    <div className="border rounded-xl p-4 bg-muted/20 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Film className="w-5 h-5 text-primary" />
          <h4 className="font-semibold text-sm">ویدیوی جلسه و استریم HLS</h4>
        </div>
        {asset ? (
          <Badge
            variant={
              asset.status === "READY"
                ? "default"
                : asset.status === "FAILED"
                ? "destructive"
                : "secondary"
            }
            className="text-xs"
          >
            {asset.status === "READY" && "آماده پخش (HLS AES-128)"}
            {asset.status === "PROCESSING" && `در حال انکودینگ ${asset.encodingProgress}%`}
            {asset.status === "QUEUED" && "در صف انکودینگ"}
            {asset.status === "UPLOADING" && "در حال آپلود"}
            {asset.status === "FAILED" && "خطا یا متوقف‌شده"}
          </Badge>
        ) : videoUrl ? (
          <Badge variant="outline" className="text-xs">
            ویدیو مستقیم
          </Badge>
        ) : null}
      </div>

      {!hasVideo && !uploading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Option 1: Direct File Upload */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-muted-foreground/30 hover:border-primary/60 rounded-xl p-5 text-center cursor-pointer transition-colors bg-background/50 hover:bg-muted/30 flex flex-col items-center justify-center gap-2"
          >
            <div className="p-2.5 bg-primary/10 rounded-full text-primary">
              <UploadCloud className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold">آپلود مستقیم ویدیو</p>
            <p className="text-[11px] text-muted-foreground">
              فایل‌های MP4, MKV, MOV سنگین با انکود هوشمند HLS
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleFileSelect}
            />
          </div>

          {/* Option 2: Select from Media Library */}
          <div
            onClick={() => setMediaPickerOpen(true)}
            className="border-2 border-dashed border-muted-foreground/30 hover:border-primary/60 rounded-xl p-5 text-center cursor-pointer transition-colors bg-background/50 hover:bg-muted/30 flex flex-col items-center justify-center gap-2"
          >
            <div className="p-2.5 bg-secondary rounded-full text-foreground">
              <FolderOpen className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold">انتخاب از کتابخانه رسانه‌ها</p>
            <p className="text-[11px] text-muted-foreground">
              انتخاب ویدیوهای قبلاً آپلودشده در سیستم رسانه ادمین
            </p>
          </div>
        </div>
      )}

      {uploading && (
        <div className="space-y-3 p-4 bg-background rounded-lg border">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium flex items-center gap-1.5 text-primary">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {uploadPhase}
            </span>
            <span className="font-bold">{uploadProgress}%</span>
          </div>
          <Progress value={uploadProgress} className="h-2" />
        </div>
      )}

      {hasVideo && !uploading && (
        <div className="p-3.5 bg-background rounded-lg border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-md bg-primary/10 text-primary shrink-0">
                <FileVideo className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate max-w-[280px]">
                  {asset?.title || videoUrl?.split("/").pop() || "فایل ویدیوی جلسه"}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                  {asset?.durationSec ? (
                    <span>{Math.floor(asset.durationSec / 60)} دقیقه و {asset.durationSec % 60} ثانیه</span>
                  ) : null}
                  {asset?.resolutions && asset.resolutions.length > 0 && (
                    <span className="flex items-center gap-1">
                      • کیفیت‌ها: {asset.resolutions.join(", ")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setMediaPickerOpen(true)}
                className="h-8 gap-1 text-xs"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                تغییر
              </Button>

              {/* Stop Button for queued or processing jobs */}
              {(asset?.status === "PROCESSING" || asset?.status === "QUEUED") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleStopEncoding}
                  disabled={isProcessingAction}
                  className="h-8 gap-1 text-xs text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                  title="توقف انکودینگ و ریست وضعیت"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  توقف
                </Button>
              )}

              {/* Retry Button */}
              {(asset?.status === "FAILED" || asset?.status === "QUEUED") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRetryEncoding}
                  disabled={isProcessingAction}
                  className="h-8 gap-1 text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isProcessingAction ? "animate-spin" : ""}`} />
                  شروع / تلاش مجدد
                </Button>
              )}

              {(asset?.status === "READY" && asset.hlsMasterUrl) || videoUrl ? (
                <a
                  href={asset?.hlsMasterUrl || videoUrl || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline px-2 py-1 rounded bg-primary/5"
                >
                  <Play className="w-3.5 h-3.5" />
                  پخش تست
                </a>
              ) : null}
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={handleRemoveAsset}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {asset && (asset.status === "PROCESSING" || asset.status === "QUEUED") && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>پیشرفت تبدیل کیفیت‌ها و رمزنگاری HLS</span>
                <span>{asset.encodingProgress}%</span>
              </div>
              <Progress value={asset.encodingProgress} className="h-1.5" />
            </div>
          )}

          {asset?.status === "FAILED" && asset.errorMessage && (
            <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 p-2 rounded">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{asset.errorMessage}</span>
            </div>
          )}
        </div>
      )}

      {/* Admin Media Picker Dialog */}
      <MediaPicker
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        mediaType="video"
        accept="video/*"
        onSelect={(url) => {
          handleSelectFromMediaLibrary(url);
        }}
      />
    </div>
  );
}
