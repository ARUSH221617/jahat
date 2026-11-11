"use client";

import React, { useState, useRef } from "react";
import {
  FileText,
  Music,
  Video,
  Globe,
  UploadCloud,
  Loader2,
  X,
  CheckCircle2,
  Link as LinkIcon,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { FlowSource, SourceType } from "./types";
import { ingestFlowSourceAction } from "./actions";

interface SourceUploaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSourceAdded: (source: FlowSource) => void;
}

export function SourceUploaderModal({
  isOpen,
  onClose,
  onSourceAdded,
}: SourceUploaderModalProps) {
  const [activeTab, setActiveTab] = useState<SourceType>("pdf");
  const [urlInput, setUrlInput] = useState("");
  const [rawTextInput, setRawTextInput] = useState("");
  const [sourceNameInput, setSourceNameInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileUpload = async (file: File) => {
    setIsProcessing(true);
    setUploadProgress("در حال بارگذاری فایل...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) {
        throw new Error("بارگذاری فایل با شکست مواجه شد.");
      }

      const fileData = await uploadRes.json();
      setUploadProgress("در حال استخراج محتوا و قطعه‌بندی برداری...");

      let type: SourceType = "pdf";
      if (file.type.startsWith("audio/")) type = "audio";
      else if (file.type.startsWith("video/")) type = "video";
      else if (file.name.endsWith(".txt") || file.name.endsWith(".md")) type = "text";

      const ingestRes = await ingestFlowSourceAction({
        sourceName: file.name,
        sourceType: type,
        url: fileData.url,
      });

      if (ingestRes.success && ingestRes.source) {
        toast.success(`منبع «${file.name}» با موفقیت به ${ingestRes.source.chunkCount} قطعه برداری تبدیل شد.`);
        onSourceAdded(ingestRes.source);
        onClose();
      } else {
        toast.error(ingestRes.message || "خطا در پردازش فایل");
      }
    } catch (err: any) {
      toast.error(err?.message || "خطایی در فرآیند آپلود منبع رخ داد.");
    } finally {
      setIsProcessing(false);
      setUploadProgress(null);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) {
      toast.error("لطفاً آدرس اینترنتی معتبر وارد کنید.");
      return;
    }

    setIsProcessing(true);
    setUploadProgress("در حال خواندن محتوا از وب و استخراج ساختار...");

    try {
      const parsedUrl = new URL(urlInput.trim());
      const name = sourceNameInput.trim() || parsedUrl.hostname + parsedUrl.pathname;

      const res = await ingestFlowSourceAction({
        sourceName: name,
        sourceType: "url",
        url: urlInput.trim(),
      });

      if (res.success && res.source) {
        toast.success(`محتوای آدرس وب استخراج و به ${res.source.chunkCount} قطعه برداری تبدیل شد.`);
        onSourceAdded(res.source);
        setUrlInput("");
        setSourceNameInput("");
        onClose();
      } else {
        toast.error(res.message || "خطا در استخراج از آدرس وب");
      }
    } catch (err: any) {
      toast.error(err?.message || "آدرس وب وارد شده نامعتبر است.");
    } finally {
      setIsProcessing(false);
      setUploadProgress(null);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawTextInput.trim()) {
      toast.error("لطفاً متن سرفصل یا توضیحات را وارد کنید.");
      return;
    }

    setIsProcessing(true);
    setUploadProgress("در حال قطعه‌بندی برداری...");

    try {
      const name = sourceNameInput.trim() || "یادداشت و سرفصل دستی";
      const res = await ingestFlowSourceAction({
        sourceName: name,
        sourceType: "text",
        rawText: rawTextInput.trim(),
      });

      if (res.success && res.source) {
        toast.success(`متن منبع با موفقیت در پایگاه برداری ثبت شد.`);
        onSourceAdded(res.source);
        setRawTextInput("");
        setSourceNameInput("");
        onClose();
      } else {
        toast.error(res.message || "خطا در ثبت متن");
      }
    } catch (err: any) {
      toast.error(err?.message || "خطا در پردازش متن");
    } finally {
      setIsProcessing(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in-50">
      <div
        className="w-full max-w-lg rounded-[28px] bg-card border border-border/80 shadow-2xl p-6 space-y-6 text-right font-sans"
        dir="rtl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-border/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[16px] bg-[#7122fa]/15 text-[#7122fa]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">افزودن منبع دانش (Agentic Source)</h3>
              <p className="text-[11px] text-muted-foreground">تبدیل اسناد، صوت، ویدیو یا وب به قطعات برداری هوشمند</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-[18px] bg-muted/40 border border-border/50 text-xs">
          {[
            { id: "pdf" as const, label: "PDF / سند", icon: FileText },
            { id: "audio" as const, label: "صوت / پادکست", icon: Music },
            { id: "video" as const, label: "ویدیو", icon: Video },
            { id: "url" as const, label: "لینک وب", icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-[14px] font-bold transition ${
                  active
                    ? "bg-card text-[#7122fa] shadow-xs ring-1 ring-border/60"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[11px]">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* File Dropzone for PDF, Audio, Video */}
        {(activeTab === "pdf" || activeTab === "audio" || activeTab === "video") && (
          <div className="space-y-4">
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept={
                activeTab === "pdf"
                  ? ".pdf,.doc,.docx,.txt,.md"
                  : activeTab === "audio"
                  ? "audio/*"
                  : "video/*"
              }
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-border/80 hover:border-[#7122fa]/60 rounded-[22px] p-8 text-center cursor-pointer transition hover:bg-[#7122fa]/5 space-y-3 group"
            >
              <div className="w-12 h-12 rounded-[18px] bg-[#7122fa]/10 text-[#7122fa] mx-auto flex items-center justify-center group-hover:scale-105 transition">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-foreground">
                  برای انتخاب فایل {activeTab === "pdf" ? "PDF یا سند" : activeTab === "audio" ? "صوتی" : "ویدیویی"} کلیک کنید
                </p>
                <p className="text-[11px] text-muted-foreground">حداکثر حجم مجاز: ۲۰ مگابایت</p>
              </div>
            </div>
          </div>
        )}

        {/* URL Input Form */}
        {activeTab === "url" && (
          <form onSubmit={handleUrlSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">آدرس صفحه اینترنتی (URL)</label>
              <div className="relative">
                <input
                  type="url"
                  dir="ltr"
                  placeholder="https://example.com/article-or-curriculum"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="w-full pl-3 pr-9 py-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs font-mono outline-none focus:border-[#7122fa]"
                />
                <Globe className="w-4 h-4 text-muted-foreground absolute right-3 top-3.5" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">عنوان یا برچسب اختیاری</label>
              <input
                placeholder="مثال: نقشه راه یادگیری فرانت‌اند یا مقاله مرجع"
                value={sourceNameInput}
                onChange={(e) => setSourceNameInput(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs outline-none focus:border-[#7122fa]"
              />
            </div>

            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-3 rounded-[18px] bg-[#7122fa] hover:bg-[#5b17cf] text-white text-xs font-bold shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>استخراج و تولید قطعات دانشی وب</span>
            </button>
          </form>
        )}

        {/* Processing Indicator */}
        {isProcessing && uploadProgress && (
          <div className="p-3.5 rounded-[18px] bg-[#7122fa]/10 border border-[#7122fa]/20 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-[#7122fa] animate-spin shrink-0" />
            <span className="text-xs font-medium text-[#7122fa]">{uploadProgress}</span>
          </div>
        )}
      </div>
    </div>
  );
}
