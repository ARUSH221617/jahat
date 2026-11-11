"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  Code2,
  Check,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Copy,
  Mail,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lessonTitle?: string;
  courseTitle?: string;
  currentPlaybackTime?: number;
  onOpenComments?: () => void;
}

/**
 * Formats seconds into MM:SS or H:MM:SS
 */
function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Parses MM:SS or H:MM:SS or S into seconds
 */
function parseTimestamp(timeStr: string): number {
  const parts = timeStr.trim().split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return 0;
}

export function ShareDialog({
  open,
  onOpenChange,
  lessonTitle = "جلسه آموزشی",
  courseTitle = "دوره آموزشی",
  currentPlaybackTime = 0,
  onOpenComments,
}: ShareDialogProps) {
  const { toast } = useToast();
  const [view, setView] = useState<"share" | "embed">("share");
  const [startAtChecked, setStartAtChecked] = useState(false);
  const [startAtSeconds, setStartAtSeconds] = useState(0);
  const [startAtTimeStr, setStartAtTimeStr] = useState("0:00");
  const [copied, setCopied] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");

  const contentRef = useRef<HTMLDivElement>(null);

  // Initialize and update base URL and playback time on open
  useEffect(() => {
    if (open) {
      setView("share");
      setCopied(false);
      setEmbedCopied(false);

      if (typeof window !== "undefined") {
        // Remove existing 't' or 'time' param from current URL for clean base
        const urlObj = new URL(window.location.href);
        urlObj.searchParams.delete("t");
        urlObj.searchParams.delete("time");
        setBaseUrl(urlObj.toString());

        // Get playback time from prop or live video element fallback
        let time = currentPlaybackTime;
        if (!time || time <= 0) {
          const videoEl = document.querySelector("video");
          if (videoEl && videoEl.currentTime > 0) {
            time = Math.floor(videoEl.currentTime);
          }
        }
        const initialSec = Math.floor(time || 0);
        setStartAtSeconds(initialSec);
        setStartAtTimeStr(formatTimestamp(initialSec));
      }

      // Reset scroll position on dialog open
      requestAnimationFrame(() => {
        if (contentRef.current) {
          contentRef.current.scrollTop = 0;
        }
      });
    }
  }, [open, currentPlaybackTime]);

  // Compute final share URL with timestamp if checked
  const currentShareUrl = useMemo(() => {
    if (!baseUrl) return "";
    try {
      const urlObj = new URL(baseUrl);
      if (startAtChecked && startAtSeconds > 0) {
        urlObj.searchParams.set("t", startAtSeconds.toString());
      } else {
        urlObj.searchParams.delete("t");
      }
      return urlObj.toString();
    } catch {
      return baseUrl;
    }
  }, [baseUrl, startAtChecked, startAtSeconds]);

  // Decoded URL for clean and readable display
  const displayUrl = useMemo(() => {
    if (!currentShareUrl) return "";
    try {
      return decodeURIComponent(currentShareUrl);
    } catch {
      return currentShareUrl;
    }
  }, [currentShareUrl]);

  // Compute embed code
  const embedCode = useMemo(() => {
    const embedUrl = displayUrl || currentShareUrl;
    return `<iframe width="560" height="315" src="${embedUrl}" title="${lessonTitle} - ${courseTitle}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  }, [displayUrl, currentShareUrl, lessonTitle, courseTitle]);

  const handleCopy = async () => {
    const urlToCopy = displayUrl || currentShareUrl;
    if (typeof window === "undefined" || !urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      toast({
        title: "پیوند کپی شد",
        description: "لینک این جلسه با موفقیت در کلیپ‌بورد کپی شد.",
      });
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  };

  const handleCopyEmbed = async () => {
    if (typeof window === "undefined" || !embedCode) return;
    try {
      await navigator.clipboard.writeText(embedCode);
      setEmbedCopied(true);
      toast({
        title: "کد جاسازی کپی شد",
        description: "کد iframe با موفقیت در کلیپ‌بورد ذخیره شد.",
      });
      setTimeout(() => setEmbedCopied(false), 2500);
    } catch (err) {
      console.error("Failed to copy embed code:", err);
    }
  };

  const handleTimeStrChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setStartAtTimeStr(val);
    const parsed = parseTimestamp(val);
    if (parsed >= 0) {
      setStartAtSeconds(parsed);
    }
  };

  const shareText = `${lessonTitle} - ${courseTitle}`;

  // Social share platforms using real downloaded official SVG logos
  const sharePlatforms = [
    {
      id: "embed",
      name: "جاسازی",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-white text-neutral-900 flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all">
          <Code2 className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
        </div>
      ),
      action: () => setView("embed"),
    },
    {
      id: "messages",
      name: "پیام‌نگار",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-2.5">
          <img
            src="/images/social/messages.svg"
            alt="پیام‌نگار"
            className="w-full h-full object-contain"
          />
        </div>
      ),
      action: () => {
        const smsUrl = `sms:?body=${encodeURIComponent(`${shareText}\n${currentShareUrl}`)}`;
        window.open(smsUrl, "_blank");
      },
    },
    {
      id: "whatsapp",
      name: "WhatsApp",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-2.5">
          <img
            src="/images/social/whatsapp.svg"
            alt="WhatsApp"
            className="w-full h-full object-contain brightness-0 invert"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText}\n${currentShareUrl}`)}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "x",
      name: "X",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-black border border-neutral-700 text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-3">
          <img
            src="/images/social/x.svg"
            alt="X"
            className="w-full h-full object-contain brightness-0 invert"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://twitter.com/intent/tweet?url=${encodeURIComponent(currentShareUrl)}&text=${encodeURIComponent(shareText)}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "telegram",
      name: "تلگرام",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#229ED9] text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-2.5">
          <img
            src="/images/social/telegram.svg"
            alt="تلگرام"
            className="w-full h-full object-contain brightness-0 invert -translate-x-0.5"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://t.me/share/url?url=${encodeURIComponent(currentShareUrl)}&text=${encodeURIComponent(shareText)}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "bale",
      name: "بله",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#00A693] text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-2.5">
          <img
            src="/images/social/bale.svg"
            alt="بله"
            className="w-full h-full object-contain"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://ble.ir/share/url?url=${encodeURIComponent(currentShareUrl)}&text=${encodeURIComponent(shareText)}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "eitaa",
      name: "ایتا",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#EF7F1A] text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-1.5 overflow-hidden">
          <img
            src="/images/social/eitaa.svg"
            alt="ایتا"
            className="w-full h-full object-contain rounded-full"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://eitaa.com/share/url?url=${encodeURIComponent(currentShareUrl)}&text=${encodeURIComponent(shareText)}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "rubika",
      name: "روبیکا",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-2">
          <img
            src="/images/social/rubika.svg"
            alt="روبیکا"
            className="w-full h-full object-contain"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://rubika.ir/`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "soroush",
      name: "سروش",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#1976D2] text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-1.5 overflow-hidden">
          <img
            src="/images/social/soroush.svg"
            alt="سروش"
            className="w-full h-full object-contain"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://sapp.ir/`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "linkedin",
      name: "لینکدین",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#0A66C2] text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all p-2.5">
          <img
            src="/images/social/linkedin.svg"
            alt="لینکدین"
            className="w-full h-full object-contain brightness-0 invert"
          />
        </div>
      ),
      action: () => {
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentShareUrl)}`,
          "_blank",
          "noopener,noreferrer",
        );
      },
    },
    {
      id: "email",
      name: "ایمیل",
      icon: (
        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-neutral-700 text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all">
          <Mail className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
      ),
      action: () => {
        window.open(
          `mailto:?subject=${encodeURIComponent(shareText)}&body=${encodeURIComponent(`${shareText}\n\n${currentShareUrl}`)}`,
          "_blank",
        );
      },
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        ref={contentRef}
        className="flex flex-col gap-0 bg-[#1f1f23] border border-neutral-800/80 text-white rounded-2xl max-w-125 w-[94vw] max-h-[90vh] overflow-y-auto p-4 sm:p-5 shadow-2xl focus:outline-hidden scrollbar-thin [scrollbar-color:#52525b_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-neutral-700 [&::-webkit-scrollbar-thumb]:rounded-full"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>هم‌رسانی</DialogTitle>
        </DialogHeader>

        {view === "share" ? (
          <div className="space-y-3.5">
            {/* Header: "هم‌رسانی" */}
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800/70 pl-10">
              <h2 className="text-sm sm:text-base font-bold text-neutral-100 pr-0.5 tracking-tight">
                هم‌رسانی
              </h2>
            </div>

            {/* Vertical Scrollable Icons Grid */}
            <div
              className="overflow-y-auto max-h-48 sm:max-h-52 pr-1.5 pl-1 py-2 rounded-xl bg-black/25 border border-neutral-800/70 scrollbar-thin [scrollbar-color:#52525b_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-neutral-600 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-neutral-500"
            >
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-y-3.5 gap-x-2 justify-items-center">
                  {sharePlatforms.map((platform) => (
                    <button
                      key={platform.id}
                      type="button"
                      onClick={platform.action}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group/btn w-full"
                    >
                      {platform.icon}
                      <span className="text-[11px] sm:text-xs text-neutral-300 group-hover/btn:text-white transition-colors text-center font-medium max-w-16 truncate">
                        {platform.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* URL Box with Copy Button (Matching Screenshot) */}
              <div className="bg-[#0f0f12] border border-neutral-800 rounded-xl p-2 sm:p-2.5 flex items-center justify-between gap-3 mt-3">
                {/* Left side: "کپی کردن" pill button */}
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-8 sm:h-9 px-4 rounded-full border border-neutral-600/70 bg-neutral-800/90 hover:bg-neutral-700 text-white text-xs font-semibold shrink-0 cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">کپی شد</span>
                    </>
                  ) : (
                    <span>کپی کردن</span>
                  )}
                </button>

                {/* Right side: Link text */}
                <div
                  dir="ltr"
                  onClick={handleCopy}
                  title={displayUrl}
                  className="font-mono text-xs sm:text-[13px] text-neutral-300 truncate cursor-pointer hover:text-white transition-colors px-2 select-all"
                >
                  {displayUrl || "https://..."}
                </div>
              </div>

              {/* Timestamp Checkbox Row (Matching Screenshot) */}
              <div className="flex items-center justify-end gap-2.5 pt-1.5 pb-0.5">
                <label
                  htmlFor="start-at-checkbox"
                  className="text-xs sm:text-sm text-neutral-300 cursor-pointer select-none flex items-center gap-1.5"
                >
                  <span>شروع در</span>
                  <input
                    type="text"
                    value={startAtTimeStr}
                    onChange={handleTimeStrChange}
                    onClick={(e) => e.stopPropagation()}
                    disabled={!startAtChecked}
                    className="w-14 bg-transparent text-center font-mono text-xs sm:text-sm text-white border-b border-neutral-600 focus:border-white outline-hidden py-0.5 transition-colors disabled:opacity-50 disabled:border-transparent"
                    aria-label="زمان شروع ویدیو"
                  />
                </label>

                <input
                  type="checkbox"
                  id="start-at-checkbox"
                  checked={startAtChecked}
                  onChange={(e) => setStartAtChecked(e.target.checked)}
                  className="w-4 h-4 rounded-xs border-2 border-neutral-400 bg-transparent text-white accent-white focus:ring-0 focus:outline-hidden cursor-pointer"
                />
              </div>
            </div>
        ) : (
          /* Embed Sub-View (Matching YouTube Embed Flow) */
          <div className="space-y-4">
            {/* Embed Header */}
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3 pl-10">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setView("share")}
                  className="p-1.5 -mr-1 rounded-full hover:bg-neutral-800 text-neutral-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                  title="بازگشت به هم‌رسانی"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>بازگشت</span>
                </button>
                <div className="h-4 w-px bg-neutral-700" />
                <h2 className="text-sm sm:text-base font-bold text-white">جاسازی ویدیو</h2>
              </div>
            </div>

            {/* Embed Code Textarea */}
            <div className="space-y-2">
              <label className="text-xs text-neutral-400 font-medium block">
                کد HTML جهت قرار دادن در وب‌سایت:
              </label>
              <div
                dir="ltr"
                className="bg-[#0f0f12] border border-neutral-800 rounded-xl p-3 font-mono text-xs text-neutral-300 max-h-36 overflow-y-auto leading-relaxed select-all"
              >
                {embedCode}
              </div>
            </div>

            {/* Timestamp Option in Embed */}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <label
                htmlFor="embed-start-at"
                className="text-xs sm:text-sm text-neutral-300 cursor-pointer select-none flex items-center gap-1.5"
              >
                <span>شروع در</span>
                <input
                  type="text"
                  value={startAtTimeStr}
                  onChange={handleTimeStrChange}
                  onClick={(e) => e.stopPropagation()}
                  disabled={!startAtChecked}
                  className="w-14 bg-transparent text-center font-mono text-xs sm:text-sm text-white border-b border-neutral-600 focus:border-white outline-hidden py-0.5 transition-colors disabled:opacity-50 disabled:border-transparent"
                />
              </label>

              <input
                type="checkbox"
                id="embed-start-at"
                checked={startAtChecked}
                onChange={(e) => setStartAtChecked(e.target.checked)}
                className="w-4 h-4 rounded-xs border-2 border-neutral-400 bg-transparent text-white accent-white focus:ring-0 focus:outline-hidden cursor-pointer"
              />
            </div>

            {/* Copy Embed Button */}
            <div className="flex justify-start pt-2">
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="h-9 px-5 rounded-full border border-neutral-600/70 bg-neutral-800/90 hover:bg-neutral-700 text-white text-xs font-semibold cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
              >
                {embedCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">کد کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی کردن کد</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
