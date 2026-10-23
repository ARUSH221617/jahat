"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MediaPicker } from "@/components/admin/media-picker";
import { SvgViewer } from "@/components/agent/elements/svg-viewer";
import {
  Sparkles,
  Loader2,
  Image as ImageIcon,
  X,
  Code2,
  FileImage,
} from "lucide-react";
import { toast } from "sonner";
import Image from "next/image";

export interface AISvgDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (markdown: string) => void;
}

export function AISvgDialog({ open, onOpenChange, onInsert }: AISvgDialogProps) {
  const [prompt, setPrompt] = useState("");
  const [title, setTitle] = useState("");
  const [referenceImageUrl, setReferenceImageUrl] = useState("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<{
    svg: string;
    url: string;
    title: string;
  } | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("لطفاً توضیحات وکتور را وارد کنید.");
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch("/api/admin/generate-svg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          title: title.trim() || undefined,
          referenceImageUrl: referenceImageUrl.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "خطا در تولید وکتور با هوش مصنوعی");
      }

      setGeneratedResult({
        svg: data.svg,
        url: data.url,
        title: data.title || title || "وکتور هوش مصنوعی",
      });
      toast.success("وکتور گرافیکی با موفقیت تولید شد!");
    } catch (err: any) {
      console.error("AI SVG generation failed:", err);
      toast.error(err?.message || "خطا در برقراری ارتباط با سرویس هوش مصنوعی");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInsertAsBlock = () => {
    if (!generatedResult?.svg) return;
    onInsert(`\n\`\`\`svg\n${generatedResult.svg}\n\`\`\`\n`);
    onOpenChange(false);
  };

  const handleInsertAsImage = () => {
    if (!generatedResult?.url) return;
    const cleanTitle = generatedResult.title || title || "وکتور گرافیکی";
    onInsert(`\n![${cleanTitle}](${generatedResult.url})\n`);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl bg-card border-border rounded-2xl p-6 shadow-xl z-50 text-right font-sans" dir="rtl">
          <DialogHeader className="space-y-1.5 text-right">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Sparkles className="size-4" />
              </div>
              <DialogTitle className="text-lg font-bold text-foreground">
                تولید وکتور هوشمند با هوش مصنوعی (AI SVG)
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              توضیحات نماد، آیکون، نمودار یا وکتور مورد نظر خود را بنویسید. مدل هوش مصنوعی کد تمیز و استاندارد SVG تولید می‌کند.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2 text-right">
            {/* Prompt Textarea */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                توصیف وکتور گرافیکی <span className="text-destructive">*</span>
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="مثال: یک آیکون مدرن با پس‌زمینه گرادیان آبی و سفید برای سیستم یادگیری هوشمند، شامل یک مغز انتزاعی و چند گره شبکه..."
                className="w-full min-h-[90px] rounded-xl border border-input bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none leading-relaxed"
                dir="rtl"
                disabled={isGenerating}
              />
            </div>

            {/* Optional Title & Reference Image Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">عنوان یا برچسب (اختیاری)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: نماد یادگیری ماشین"
                  className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  dir="rtl"
                  disabled={isGenerating}
                />
              </div>

              {/* Reference Image Trigger */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">تصویر مرجع / الگو (اختیاری)</label>
                {referenceImageUrl ? (
                  <div className="flex items-center justify-between gap-2 h-9 px-2.5 rounded-xl border border-border bg-muted/40">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <div className="relative size-6 shrink-0 rounded overflow-hidden border border-border bg-background">
                        <Image
                          src={referenceImageUrl}
                          alt="Reference"
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                      <span className="text-[11px] truncate text-muted-foreground" dir="ltr">
                        {referenceImageUrl.split("/").pop() || "reference-image"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReferenceImageUrl("")}
                      className="size-5 rounded hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-destructive"
                      title="حذف تصویر مرجع"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMediaPickerOpen(true)}
                    disabled={isGenerating}
                    className="w-full h-9 justify-start gap-2 text-xs font-normal text-muted-foreground hover:text-foreground rounded-xl"
                  >
                    <ImageIcon className="size-3.5" />
                    <span>انتخاب تصویر از رسانه‌ها...</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Action Generate Button */}
            <div className="flex justify-end pt-1">
              <Button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className="gap-2 rounded-xl text-xs px-5 shadow-sm"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>در حال طراحی و تولید وکتور...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5" />
                    <span>{generatedResult ? "طراحی مجدد با هوش مصنوعی" : "تولید وکتور با هوش مصنوعی"}</span>
                  </>
                )}
              </Button>
            </div>

            {/* Result Preview Container */}
            {generatedResult && (
              <div className="pt-2 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-foreground">پیش‌نمایش نتیجه تولیدشده:</span>
                  <span className="text-[11px] text-muted-foreground">{generatedResult.title}</span>
                </div>
                <SvgViewer
                  svg={generatedResult.svg}
                  url={generatedResult.url}
                  title={generatedResult.title}
                  className="my-0"
                />
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border" dir="rtl">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs text-muted-foreground rounded-xl"
            >
              انصراف
            </Button>

            {generatedResult && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleInsertAsImage}
                  className="gap-1.5 text-xs rounded-xl"
                >
                  <FileImage className="size-3.5" />
                  <span>درج پیوند تصویر (Markdown)</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleInsertAsBlock}
                  className="gap-1.5 text-xs rounded-xl"
                >
                  <Code2 className="size-3.5" />
                  <span>درج کد وکتور (```svg)</span>
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MediaPicker
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        mediaType="image"
        onSelect={(url) => {
          setReferenceImageUrl(url);
          setMediaPickerOpen(false);
        }}
      />
    </>
  );
}

export default AISvgDialog;
