"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ArrowUp,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CornerDownLeft,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  Link2,
  Loader2,
  Minimize2,
  Music,
  Paperclip,
  Plus,
  Rocket,
  RotateCcw,
  Sparkles,
  StopCircle,
  Video,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { FlowMode, FlowPostNode, FlowSource } from "./types";
import { Response } from "@/components/agent/elements/response";
import { sanitizeText } from "@/lib/utils";

export interface FlowAgentMessageItem {
  id: string;
  text: string;
  mode: FlowMode;
  timestamp: number;
}

interface FlowFloatingInputProps {
  mode: FlowMode;
  onModeChange: (mode: FlowMode) => void;
  sources: FlowSource[];
  onRemoveSource: (id: string) => void;
  onOpenSourceUploader: () => void;
  onSendMessage: (message: string) => void;
  isGenerating: boolean;
  selectedNode?: FlowPostNode | null;
  selectedNodes?: FlowPostNode[];
  onClearSelectedNode?: () => void;
  onRemoveSingleSelectedNode?: (id: string) => void;
  onDirectTrigger: (action: "generate_from_sources" | "link_site_content" | "seo_analysis") => void;
  agentMessage?: FlowAgentMessageItem | null;
  onClearAgentMessage?: () => void;
}

export function FlowFloatingInput({
  mode,
  onModeChange,
  sources,
  onRemoveSource,
  onOpenSourceUploader,
  onSendMessage,
  isGenerating,
  selectedNode,
  selectedNodes = [],
  onClearSelectedNode,
  onRemoveSingleSelectedNode,
  onDirectTrigger,
  agentMessage,
  onClearAgentMessage,
}: FlowFloatingInputProps) {
  const [input, setInput] = useState("");
  const [isFullMode, setIsFullMode] = useState(false);
  const [isAgentMessageExpanded, setIsAgentMessageExpanded] = useState(true);
  const [hasCopied, setHasCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto expand agent message box when a new message arrives
  useEffect(() => {
    if (agentMessage?.id) {
      setIsAgentMessageExpanded(true);
    }
  }, [agentMessage?.id]);

  const handleCopyAgentMessage = () => {
    if (!agentMessage?.text) return;
    navigator.clipboard.writeText(agentMessage.text);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  // Normalize selected nodes list - strictly filter out any null/undefined/stale items and remove duplicates
  const activeSelectedNodes: FlowPostNode[] = (selectedNodes || [])
    .concat(selectedNode ? [selectedNode] : [])
    .filter((n, idx, arr): n is FlowPostNode => Boolean(n && n.id && typeof n.title === "string") && arr.findIndex((x) => x?.id === n?.id) === idx);

  // Auto resize textarea when in full mode
  const adjustHeight = () => {
    if (textareaRef.current) {
      if (!isFullMode) {
        textareaRef.current.style.height = "36px";
      } else {
        textareaRef.current.style.height = "42px";
        const scrollHeight = textareaRef.current.scrollHeight;
        textareaRef.current.style.height = `${Math.min(180, Math.max(42, scrollHeight))}px`;
      }
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [input, isFullMode]);

  // Click outside to collapse back to mini mode if empty and not generating
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node) &&
        !input.trim() &&
        !isGenerating
      ) {
        setIsFullMode(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullMode && !input.trim()) {
        setIsFullMode(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullMode, input, isGenerating]);

  // Expand and focus
  const handleExpandToFull = () => {
    if (!isFullMode) {
      setIsFullMode(true);
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 50);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || isGenerating) return;
    onSendMessage(input.trim());
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = isFullMode ? "42px" : "36px";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      ref={containerRef}
      onWheel={(e) => {
        e.stopPropagation();
      }}
      className={`absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 font-sans transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isFullMode
          ? "w-[94%] max-w-3xl"
          : "w-[92%] sm:w-auto min-w-[320px] sm:min-w-[460px] max-w-lg"
      }`}
      dir="rtl"
    >
      {/* Mini Collapsible Agent Message Box at top of input area */}
      {agentMessage && (
        <div
          onWheel={(e) => {
            e.stopPropagation();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          className="mb-2.5 p-2.5 sm:px-3.5 rounded-[20px] bg-background/95 border border-border/90 shadow-2xl backdrop-blur-2xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in-50 slide-in-from-bottom-2 select-text"
        >
          {/* Header Bar */}
          <div
            onClick={() => setIsAgentMessageExpanded(!isAgentMessageExpanded)}
            className="flex items-center justify-between gap-2 cursor-pointer select-none"
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {/* Mode indicator badge */}
              <span
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black font-mono text-white shrink-0 shadow-2xs ${
                  agentMessage.mode === "ASK"
                    ? "bg-[#0381fe]"
                    : agentMessage.mode === "MINIMAL"
                    ? "bg-[#00c9a7]"
                    : "bg-[#7122fa]"
                }`}
              >
                <Bot className="w-2.5 h-2.5" />
                <span>{agentMessage.mode}</span>
              </span>

              <span className="text-[11px] font-bold text-foreground shrink-0">
                پیام عامل هوشمند:
              </span>

              {!isAgentMessageExpanded && (
                <span className="text-[10px] text-muted-foreground truncate flex-1 leading-normal">
                  {agentMessage.text}
                </span>
              )}
            </div>

            {/* Action Buttons: Copy, Expand/Collapse, Dismiss */}
            <div
              className="flex items-center gap-1 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={handleCopyAgentMessage}
                title={hasCopied ? "کپی شد" : "کپی متن پاسخ"}
                className="p-1 rounded-[7px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
              >
                {hasCopied ? (
                  <Check className="w-3 h-3 text-[#00c9a7]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsAgentMessageExpanded(!isAgentMessageExpanded)}
                title={isAgentMessageExpanded ? "کوچک‌کردن پیام" : "باز کردن پیام کامل"}
                className="p-1 rounded-[7px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
              >
                {isAgentMessageExpanded ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>

              {onClearAgentMessage && (
                <button
                  type="button"
                  onClick={onClearAgentMessage}
                  title="بستن کادر پیام"
                  className="p-1 rounded-[7px] hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Expanded Message Content - uses exact /chat agent UI Markdown rendering */}
          {isAgentMessageExpanded && (
            <div
              onWheel={(e) => {
                e.stopPropagation();
              }}
              className="mt-2.5 pt-2.5 border-t border-border/50 text-xs font-normal leading-relaxed text-foreground max-h-56 overflow-y-auto font-sans scrollbar-thin animate-in fade-in-50 overscroll-contain"
              style={{ overscrollBehavior: "contain" }}
              dir="rtl"
            >
              <Response className="text-xs leading-relaxed [&_p]:my-1.5 [&_ul]:my-1.5 [&_ol]:my-1.5 [&_li]:my-0.5 [&_h1]:text-sm [&_h2]:text-xs [&_h3]:text-xs [&_pre]:my-2 [&_pre]:p-2.5 [&_pre]:rounded-xl [&_pre]:bg-muted/80 [&_code]:text-[11px]">
                {sanitizeText(agentMessage.text)}
              </Response>
            </div>
          )}
        </div>
      )}

      {/* Quick Direct Trigger Action Pills (Smoothly collapsible) */}
      <div
        className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${
          isFullMode
            ? "max-h-16 opacity-100 pb-2 mb-0.5"
            : "max-h-0 opacity-0 pb-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
            {/* Generate from Sources trigger */}
            <button
              type="button"
              onClick={() => onDirectTrigger("generate_from_sources")}
              disabled={isGenerating}
              className="shrink-0 text-[11px] font-bold px-3.5 py-1.5 rounded-full bg-card/90 hover:bg-[#7122fa]/10 border border-border/80 hover:border-[#7122fa] text-foreground hover:text-[#7122fa] transition shadow-2xs flex items-center gap-1.5 backdrop-blur-md disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#7122fa]" />
              <span>تولید زنجیره از منابع</span>
            </button>

            {/* Link Site Content trigger */}
            <button
              type="button"
              onClick={() => onDirectTrigger("link_site_content")}
              disabled={isGenerating}
              className="shrink-0 text-[11px] font-bold px-3.5 py-1.5 rounded-full bg-card/90 hover:bg-[#00c9a7]/10 border border-border/80 hover:border-[#00c9a7] text-foreground hover:text-[#00c9a7] transition shadow-2xs flex items-center gap-1.5 backdrop-blur-md disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5 text-[#00c9a7]" />
              <span>اتصال هوشمند به سایت</span>
            </button>

            {/* SEO Analysis trigger */}
            <button
              type="button"
              onClick={() => onDirectTrigger("seo_analysis")}
              disabled={isGenerating}
              className="shrink-0 text-[11px] font-bold px-3.5 py-1.5 rounded-full bg-card/90 hover:bg-[#0381fe]/10 border border-border/80 hover:border-[#0381fe] text-foreground hover:text-[#0381fe] transition shadow-2xs flex items-center gap-1.5 backdrop-blur-md disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#0381fe]" />
              <span>تحلیل سئو و پوشش موضوعی</span>
            </button>
          </div>

          {/* Minimize Button */}
          <button
            type="button"
            onClick={() => setIsFullMode(false)}
            title="کوچک‌کردن ورودی (Minimize)"
            className="shrink-0 p-1.5 rounded-full bg-card/90 hover:bg-muted border border-border/80 text-muted-foreground hover:text-foreground transition shadow-2xs backdrop-blur-md"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div
        onClick={handleExpandToFull}
        className={`rounded-[24px] bg-background/95 border border-border/90 shadow-2xl backdrop-blur-2xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-text ${
          isFullMode
            ? "p-3 sm:p-3.5 focus-within:border-[#7122fa]/70 focus-within:ring-2 focus-within:ring-[#7122fa]/10"
            : "p-2 sm:px-3.5 py-2 hover:border-[#7122fa]/60 hover:shadow-xl"
        }`}
      >
        {/* Attached Selected Node(s) Banner in Full Mode */}
        {isFullMode && activeSelectedNodes.length > 0 && activeSelectedNodes[0] && (
          <div className="p-2 px-3 rounded-[16px] bg-[#7122fa]/10 border border-[#7122fa]/25 text-[11px] mb-2 space-y-1.5 animate-in fade-in-50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex items-center justify-center px-1.5 h-5 rounded-[8px] bg-[#7122fa] text-white font-mono text-[10px] font-black shrink-0 shadow-2xs">
                  {activeSelectedNodes.length === 1
                    ? `#${activeSelectedNodes[0].order || 1}`
                    : `${activeSelectedNodes.length} مورد`}
                </span>
                <span className="font-bold text-foreground truncate">
                  {activeSelectedNodes.length === 1
                    ? activeSelectedNodes[0].title || ""
                    : `${activeSelectedNodes.length} مقاله به عنوان زمینه پرامپت انتخاب شده‌اند`}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] text-[#7122fa] font-bold hidden sm:inline">
                  زمینه متصل پرامپت
                </span>
                <button
                  type="button"
                  onClick={onClearSelectedNode}
                  title="جدا کردن تمام مقالات از زمینه پرامپت"
                  className="p-1 rounded-[6px] hover:bg-[#7122fa]/20 text-muted-foreground hover:text-foreground transition flex items-center gap-1 text-[10px]"
                >
                  <X className="w-3 h-3" />
                  <span className="hidden sm:inline">پاک‌سازی</span>
                </button>
              </div>
            </div>

            {/* Individual chips if multiple nodes selected */}
            {activeSelectedNodes.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[#7122fa]/15 scrollbar-none">
                {activeSelectedNodes.map((n) => (
                  <span
                    key={n.id}
                    className="inline-flex items-center gap-1 py-0.5 px-2 rounded-full bg-card/80 border border-[#7122fa]/20 text-[10px] shrink-0"
                  >
                    <span className="font-mono text-[#7122fa] font-bold">#{n.order || 1}</span>
                    <span className="truncate max-w-[120px]">{n.title || ""}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveSingleSelectedNode?.(n.id)}
                      className="hover:text-destructive transition ml-0.5"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Ingested Sources Preview Chips (Collapsible in Full Mode) */}
        {sources.length > 0 && (
          <div
            className={`transition-all duration-300 overflow-hidden ${
              isFullMode
                ? "max-h-24 opacity-100 pb-2 mb-2 border-b border-border/50"
                : "max-h-0 opacity-0 pb-0 mb-0 border-none"
            }`}
          >
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              <span className="text-[10px] font-bold text-muted-foreground shrink-0">منابع:</span>
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="flex items-center gap-1.5 text-[11px] font-medium py-1 px-2.5 rounded-[12px] bg-muted/60 text-foreground border border-border/60 shrink-0"
                >
                  {src.type === "pdf" && <FileText className="w-3 h-3 text-[#7122fa]" />}
                  {src.type === "audio" && <Music className="w-3 h-3 text-[#ff8c00]" />}
                  {src.type === "video" && <Video className="w-3 h-3 text-[#0381fe]" />}
                  {src.type === "url" && <Globe className="w-3 h-3 text-[#00c9a7]" />}
                  <span className="truncate max-w-[130px]">{src.name}</span>
                  <span className="text-[9px] font-mono text-muted-foreground">({src.chunkCount})</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSource(src.id);
                    }}
                    className="hover:text-destructive transition ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Input Text Area Row */}
        <div className="flex items-center gap-2">
          {/* In Mini Mode: Small active mode badge & attached node on right side */}
          {!isFullMode && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-black shadow-2xs transition ${
                  mode === "ASK"
                    ? "bg-[#0381fe] text-white"
                    : mode === "MINIMAL"
                    ? "bg-[#00c9a7] text-white"
                    : "bg-[#7122fa] text-white"
                }`}
              >
                {mode}
              </span>

              {/* Attached Selected Node(s) chip in Mini Mode */}
              {activeSelectedNodes.length === 1 && activeSelectedNodes[0] && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7122fa]/15 text-[#7122fa] text-[10px] font-bold border border-[#7122fa]/30 max-w-[130px] sm:max-w-[180px] truncate animate-in fade-in-50">
                  <span className="font-mono text-[9px]">#{activeSelectedNodes[0].order || 1}</span>
                  <span className="truncate">{activeSelectedNodes[0].title || ""}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearSelectedNode?.();
                    }}
                    className="hover:text-destructive transition ml-0.5 p-0.5 rounded"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              )}

              {activeSelectedNodes.length > 1 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7122fa]/15 text-[#7122fa] text-[10px] font-bold border border-[#7122fa]/30 animate-in fade-in-50">
                  <span>{activeSelectedNodes.length} مقاله انتخاب‌شده</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearSelectedNode?.();
                    }}
                    className="hover:text-destructive transition ml-0.5 p-0.5 rounded"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              )}

              {sources.length > 0 && activeSelectedNodes.length === 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-mono">
                  <Paperclip className="w-3 h-3 text-[#7122fa]" />
                  <span>{sources.length}</span>
                </span>
              )}
            </div>
          )}

          {/* Text Area */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={handleExpandToFull}
            onKeyDown={handleKeyDown}
            disabled={isGenerating}
            placeholder={
              !isFullMode
                ? activeSelectedNodes.length === 1 && activeSelectedNodes[0]
                  ? `دستور درباره مقاله #${activeSelectedNodes[0].order || 1} «${(activeSelectedNodes[0].title || "").slice(0, 18)}»...`
                  : activeSelectedNodes.length > 1
                  ? `دستور برای ${activeSelectedNodes.length} مقاله انتخاب‌شده...`
                  : "پیام به ایجنت محتوا... (کلیک برای حالت کامل)"
                : activeSelectedNodes.length === 1 && activeSelectedNodes[0]
                ? `دستور اختصاصی برای مقاله #${activeSelectedNodes[0].order || 1} (مثال: سرفصل‌ها را اصلاح کن یا کلمات LSI اضافه کن)...`
                : activeSelectedNodes.length > 1
                ? `دستور دسته‌جمعی برای ${activeSelectedNodes.length} مقاله انتخاب‌شده (مثال: کلمات کلیدی سئو را ارتقا بده)...`
                : mode === "ASK"
                ? "حالت ASK (فقط خواندنی): سوالی درباره چیدمان مقالات، منابع یا پوشش سئو بپرسید..."
                : mode === "MINIMAL"
                ? "حالت MINIMAL (عملیاتی سریع): دستور ساخت، تغییر یا حذف مقاله را بنویسید..."
                : "حالت AGENT (مدیریت کامل): با من مشورت کنید یا بخواهید زنجیره مقالات را طراحی کنم..."
            }
            className={`flex-1 py-1.5 px-2 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none resize-none leading-relaxed transition-all ${
              isFullMode ? "max-h-[180px] min-h-[42px]" : "h-[36px] overflow-hidden"
            }`}
          />

          {/* In Mini Mode: Quick icons on left side */}
          {!isFullMode && (
            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={onOpenSourceUploader}
                title="بارگذاری منبع"
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition"
              >
                <Paperclip className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleExpandToFull}
                title="باز کردن حالت کامل"
                className="p-1.5 rounded-full bg-[#7122fa]/10 hover:bg-[#7122fa] text-[#7122fa] hover:text-white transition"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Full Mode Toolbar (Mode Switcher, Paperclip, Send) */}
        <div
          className={`transition-all duration-300 overflow-hidden ${
            isFullMode
              ? "max-h-16 opacity-100 pt-2 mt-1 border-t border-border/40"
              : "max-h-0 opacity-0 pt-0 border-none pointer-events-none"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            {/* Mode Switcher Pill */}
            <div className="flex items-center gap-1 p-0.5 rounded-[16px] bg-muted/50 border border-border/60 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onModeChange("ASK")}
                className={`px-3 py-1 rounded-[12px] transition ${
                  mode === "ASK"
                    ? "bg-[#0381fe] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="حالت پرس‌وجو و تحلیل (فقط خواندنی بدون ویرایش بوم)"
              >
                ASK
              </button>

              <button
                type="button"
                onClick={() => onModeChange("MINIMAL")}
                className={`px-3 py-1 rounded-[12px] transition ${
                  mode === "MINIMAL"
                    ? "bg-[#00c9a7] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="حالت سریع (اجرای مستقیم فرامین با حداقل خروجی متنی)"
              >
                MINIMAL
              </button>

              <button
                type="button"
                onClick={() => onModeChange("AGENT")}
                className={`px-3 py-1 rounded-[12px] transition ${
                  mode === "AGENT"
                    ? "bg-[#7122fa] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="عامل کامل (دسترسی کامل ساختاری به همراه استدلال و تحلیل سئو)"
              >
                AGENT
              </button>
            </div>

            {/* Right/Left Toolbar Actions */}
            <div className="flex items-center gap-2">
              {/* Attachment icon button */}
              <button
                type="button"
                onClick={onOpenSourceUploader}
                className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
                title="بارگذاری سند PDF، فایل صوتی، ویدیو یا آدرس وب"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              {/* Submit button */}
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={!input.trim() || isGenerating}
                className={`w-9 h-9 rounded-[14px] flex items-center justify-center transition shadow-xs text-white disabled:opacity-40 ${
                  mode === "ASK"
                    ? "bg-[#0381fe] hover:bg-[#026cd5]"
                    : mode === "MINIMAL"
                    ? "bg-[#00c9a7] hover:bg-[#00b093]"
                    : "bg-[#7122fa] hover:bg-[#5b17cf]"
                }`}
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowUp className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
