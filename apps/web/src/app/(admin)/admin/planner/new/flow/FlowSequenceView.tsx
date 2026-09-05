"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileCode,
  GraduationCap,
  Hash,
  HelpCircle,
  Keyboard,
  Layers,
  LayoutGrid,
  Link2,
  ListOrdered,
  ListTree,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Music,
  Plus,
  Repeat,
  Rocket,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Unlink,
  Upload,
  Wand2,
  Workflow,
  X,
} from "lucide-react";
import { FlowPostNode } from "./types";

interface FlowSequenceViewProps {
  nodes: FlowPostNode[];
  selectedNodeId?: string | null;
  selectedNodeIds?: string[];
  onSelectNode: (id: string | null, isMulti?: boolean) => void;
  onSelectNodes?: (ids: string[]) => void;
  onSelectAll?: () => void;
  onDeleteSelectedNodes?: (ids: string[]) => void;
  onEditNode: (node: FlowPostNode) => void;
  onDeleteNode: (id: string) => void;
  onAddNode: () => void;
  onAddNodeAfter?: (afterNodeId: string) => void;
  onDuplicateNode?: (id: string) => void;
  onDisconnectNode?: (id: string) => void;
  onReorderNodes?: (sourceIdx: number, targetIdx: number) => void;
  onChangePrevNode?: (nodeId: string, prevId: string | null) => void;
  onChangeNextNode?: (nodeId: string, nextId: string | null) => void;
  onCloseLoop?: () => void;
  onOpenAutoBlogModal: () => void;
  onPopulateStarterTemplate?: (template: "mini_course" | "pillar_cluster" | "podcast_series") => void;
  onExportJson?: () => void;
  onExportMarkdown?: () => void;
  onImportFile?: (file: File) => void;
  viewMode: "board" | "sequence";
  onViewModeChange: (mode: "board" | "sequence") => void;
  children?: React.ReactNode;
}

export function FlowSequenceView({
  nodes,
  selectedNodeId,
  selectedNodeIds = [],
  onSelectNode,
  onSelectNodes,
  onSelectAll,
  onDeleteSelectedNodes,
  onEditNode,
  onDeleteNode,
  onAddNode,
  onAddNodeAfter,
  onDuplicateNode,
  onDisconnectNode,
  onReorderNodes,
  onChangePrevNode,
  onChangeNextNode,
  onCloseLoop,
  onOpenAutoBlogModal,
  onPopulateStarterTemplate,
  onExportJson,
  onExportMarkdown,
  onImportFile,
  viewMode,
  onViewModeChange,
  children,
}: FlowSequenceViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedOutlines, setExpandedOutlines] = useState<Record<string, boolean>>({});
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Strict Body & HTML Scroll Lock during Fullscreen Mode
  useEffect(() => {
    if (isFullscreen && typeof document !== "undefined") {
      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      const prevBodyOverscroll = document.body.style.overscrollBehavior;
      const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
      const prevBodyHeight = document.body.style.height;
      const prevHtmlHeight = document.documentElement.style.height;

      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      document.body.style.overscrollBehavior = "none";
      document.documentElement.style.overscrollBehavior = "none";
      document.body.style.height = "100vh";
      document.documentElement.style.height = "100vh";

      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overscrollBehavior = prevBodyOverscroll;
        document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
        document.body.style.height = prevBodyHeight;
        document.documentElement.style.height = prevHtmlHeight;
      };
    }
  }, [isFullscreen]);

  // Sync with native HTML5 fullscreen if engaged
  const toggleFullscreen = () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      setIsFullscreen(false);
      if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [isFullscreen]);

  // Close more menu on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    if (showMoreMenu) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showMoreMenu]);

  // Derive effective list of selected node IDs
  const effectiveSelectedIds = useMemo(() => {
    if (selectedNodeIds.length > 0) return selectedNodeIds;
    if (selectedNodeId) return [selectedNodeId];
    return [];
  }, [selectedNodeIds, selectedNodeId]);

  // Sorted list of nodes by order
  const sortedNodes = useMemo(() => {
    return [...nodes].sort((a, b) => a.order - b.order);
  }, [nodes]);

  // Filtered nodes based on search query
  const filteredNodes = useMemo(() => {
    if (!searchQuery.trim()) return sortedNodes;
    const q = searchQuery.toLowerCase().trim();
    return sortedNodes.filter((node) => {
      return (
        node.title.toLowerCase().includes(q) ||
        node.topic.toLowerCase().includes(q) ||
        node.primaryKeyword.toLowerCase().includes(q) ||
        node.secondaryKeywords?.some((k) => k.toLowerCase().includes(q)) ||
        node.outline?.toLowerCase().includes(q)
      );
    });
  }, [sortedNodes, searchQuery]);

  // Check if the content flow forms a closed loop
  const firstNode = sortedNodes[0];
  const lastNode = sortedNodes[sortedNodes.length - 1];
  const isLoopClosed = Boolean(
    sortedNodes.length > 1 &&
      lastNode &&
      firstNode &&
      lastNode.nextNodeId === firstNode.id
  );

  const toggleOutline = (id: string) => {
    setExpandedOutlines((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleSelectNode = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectNode(id, true);
  };

  const sequenceContent = (
    <div
      className={`font-sans select-none text-right transition-all duration-200 ${
        isFullscreen
          ? "fixed inset-0 z-[100000] bg-background w-screen h-screen overflow-hidden overscroll-none touch-none flex flex-col"
          : "relative rounded-[28px] border border-border/80 bg-background shadow-lg flex flex-col h-[calc(100vh-210px)] min-h-[620px] overflow-hidden"
      }`}
      dir="rtl"
    >
      {/* Minimal Top Header & Toolbar (Single row, compact, shrink-0, relative z-40 so dropdowns float above content cards) */}
      <div className="shrink-0 px-3.5 py-2.5 sm:px-4 border-b border-border/70 bg-card/60 backdrop-blur-md flex items-center justify-between gap-2.5 relative z-40">
        {/* Right side in RTL: View Switcher, Stats & Inline Search */}
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          {/* View Switcher Segmented Control */}
          <div className="flex items-center bg-muted/60 p-0.5 rounded-[14px] border border-border/70 shrink-0">
            <button
              type="button"
              onClick={() => onViewModeChange("board")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-[10px] text-xs font-bold transition ${
                viewMode === "board"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="نمایش بوم تعاملی دوبعدی"
            >
              <Workflow className="w-3.5 h-3.5 text-[#7122fa]" />
              <span className="hidden sm:inline">بوم</span>
            </button>

            <button
              type="button"
              onClick={() => onViewModeChange("sequence")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-[10px] text-xs font-bold transition ${
                viewMode === "sequence"
                  ? "bg-card text-[#7122fa] shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="نمایش ترتیبی و فهرستی"
            >
              <ListOrdered className="w-3.5 h-3.5 text-[#7122fa]" />
              <span className="hidden sm:inline">ترتیبی</span>
            </button>
          </div>

          {/* Node Count Badge */}
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border/60 shrink-0">
            {nodes.length} مقاله
          </span>

          {/* Loop Status Badge / Button */}
          {nodes.length > 1 && (
            isLoopClosed ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00c9a7]/15 text-[#00c9a7] border border-[#00c9a7]/30 flex items-center gap-1 shrink-0">
                <Repeat className="w-3 h-3" />
                <span className="hidden md:inline">چرخه پیوسته</span>
              </span>
            ) : (
              onCloseLoop && (
                <button
                  type="button"
                  onClick={onCloseLoop}
                  title="اتصال انتهای جریان به آغاز و بستن چرخه"
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>بستن چرخه</span>
                </button>
              )
            )
          )}

          {/* Compact Inline Search Filter */}
          {nodes.length > 0 && (
            <div className="relative shrink-0 w-36 sm:w-52 transition-all">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در مقالات..."
                className="w-full h-7.5 pr-8 pl-6 rounded-[12px] bg-muted/40 border border-border/80 text-[11px] text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-[#7122fa] focus:ring-1 focus:ring-[#7122fa] transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Left side in RTL: Quick Actions (Add Node, Three-Dot Menu, Auto Blog, Fullscreen) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Add Node Button */}
          <button
            type="button"
            onClick={onAddNode}
            className="h-7.5 px-2.5 sm:px-3 rounded-[12px] bg-[#7122fa] hover:bg-[#5f1cd4] text-white text-xs font-bold shadow-xs transition flex items-center gap-1 shrink-0"
            title="افزودن مقاله جدید به جریان"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">افزودن مقاله</span>
          </button>

          {/* Hidden file input for import */}
          <input
            type="file"
            ref={importFileRef}
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && onImportFile) {
                onImportFile(file);
                e.target.value = "";
              }
            }}
          />

          {/* Three-Dot Menu (Export, Import, Select All) */}
          <div className="relative z-50" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              title="سایر گزینه‌ها"
              className={`w-7.5 h-7.5 flex items-center justify-center rounded-[12px] border border-border/70 transition ${
                showMoreMenu
                  ? "bg-card text-[#7122fa] shadow-2xs"
                  : "bg-card hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {showMoreMenu && (
              <div
                className="absolute top-9 left-0 z-50 p-1.5 rounded-[18px] bg-background/95 border border-border/80 shadow-2xl backdrop-blur-xl w-56 space-y-1 animate-in fade-in-50 text-right"
                onClick={(e) => e.stopPropagation()}
              >
                {onSelectAll && nodes.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onSelectAll();
                      }}
                      className="w-full p-2.5 rounded-[12px] hover:bg-muted text-foreground text-xs font-medium text-right flex items-center justify-between gap-2 transition"
                    >
                      <span className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#7122fa]" />
                        <span>
                          {effectiveSelectedIds.length === nodes.length
                            ? "لغو انتخاب همه"
                            : "انتخاب تمام مقالات"}
                        </span>
                      </span>
                    </button>
                    <div className="h-[1px] bg-border/50 my-1" />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    importFileRef.current?.click();
                  }}
                  className="w-full p-2.5 rounded-[12px] hover:bg-muted text-foreground text-xs font-medium text-right flex items-center justify-between gap-2 transition"
                >
                  <span className="flex items-center gap-2">
                    <Upload className="w-3.5 h-3.5 text-[#00c9a7]" />
                    <span>بارگذاری پشتیبان</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">.json</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onExportJson?.();
                  }}
                  className="w-full p-2.5 rounded-[12px] hover:bg-muted text-foreground text-xs font-medium text-right flex items-center justify-between gap-2 transition"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-3.5 h-3.5 text-[#7122fa]" />
                    <span>خروجی کامل جریان</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">.json</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onExportMarkdown?.();
                  }}
                  className="w-full p-2.5 rounded-[12px] hover:bg-muted text-foreground text-xs font-medium text-right flex items-center justify-between gap-2 transition"
                >
                  <span className="flex items-center gap-2">
                    <FileCode className="w-3.5 h-3.5 text-[#0381fe]" />
                    <span>خروجی مارک‌داون</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">.md</span>
                </button>
              </div>
            )}
          </div>

          {/* Launch Auto Blog */}
          {nodes.length > 0 && (
            <button
              type="button"
              onClick={onOpenAutoBlogModal}
              title="ارسال مقالات جریان به سیستم تولید خودکار وبلاگ"
              className="h-7.5 px-2.5 rounded-[12px] bg-gradient-to-r from-[#7122fa] to-[#0381fe] text-white text-xs font-bold shadow-xs hover:opacity-95 transition flex items-center gap-1 shrink-0"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span className="hidden md:inline">تولید خودکار</span>
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "خروج از تمام‌صفحه (Esc)" : "حالت تمام‌صفحه"}
            className="w-7.5 h-7.5 flex items-center justify-center rounded-[12px] border border-border/70 hover:bg-muted text-muted-foreground hover:text-foreground transition shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Multi-Selection Sticky Bar */}
      {effectiveSelectedIds.length > 0 && (
        <div className="shrink-0 px-4 py-2.5 bg-[#7122fa]/10 border-b border-[#7122fa]/25 flex items-center justify-between gap-3 text-xs animate-in fade-in-50 relative z-30">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center px-2 h-5 rounded-[8px] bg-[#7122fa] text-white font-mono text-[10px] font-black shadow-2xs">
              {effectiveSelectedIds.length}
            </span>
            <span className="font-bold text-foreground">
              {effectiveSelectedIds.length} مقاله در جریان محتوا انتخاب شده است
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onDisconnectNode && (
              <button
                type="button"
                onClick={() => {
                  effectiveSelectedIds.forEach((id) => onDisconnectNode(id));
                }}
                className="px-3 py-1.5 rounded-[10px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold transition flex items-center gap-1"
              >
                <Unlink className="w-3 h-3 text-[#ff8c00]" />
                <span>قطع اتصالات</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onDeleteSelectedNodes) {
                  onDeleteSelectedNodes(effectiveSelectedIds);
                } else {
                  effectiveSelectedIds.forEach((id) => onDeleteNode(id));
                }
              }}
              className="px-3 py-1.5 rounded-[10px] bg-destructive/10 hover:bg-destructive/20 text-destructive text-xs font-bold transition flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>حذف انتخاب‌شده‌ها</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectNode(null)}
              className="p-1.5 rounded-[8px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
              title="لغو انتخاب"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Sequence Content Body (scrollable inside the flow area with ample bottom offset for absolute agent input) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
        {/* Empty State with 1-Click Templates */}
        {nodes.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center max-w-xl mx-auto space-y-4">
            <div className="w-16 h-16 rounded-[24px] bg-[#7122fa]/10 text-[#7122fa] flex items-center justify-center shadow-xs">
              <ListTree className="w-8 h-8 animate-pulse" />
            </div>
            <h4 className="text-base font-bold text-foreground">
              هنوز مقاله‌ای در این جریان محتوا ثبت نشده است
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              می‌توانید با استفاده از عامل هوشمند در کادر پایین مقالات خود را ایجاد کنید یا یکی از الگوهای آماده زیر را با یک کلیک فعال نمایید:
            </p>

            {/* Clickable Starter Templates */}
            {onPopulateStarterTemplate && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full pt-4">
                <button
                  type="button"
                  onClick={() => onPopulateStarterTemplate("mini_course")}
                  className="p-3.5 rounded-[18px] bg-card hover:bg-muted/60 border border-border/80 hover:border-[#7122fa] shadow-sm transition text-right space-y-1.5 group"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground group-hover:text-[#7122fa]">
                    <GraduationCap className="w-4 h-4 text-[#7122fa]" />
                    <span>مینی‌کورس ۳ قسمتی</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    زنجیره یادگیری گام‌به‌گام از مبانی تا پروژه عملی
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onPopulateStarterTemplate("pillar_cluster")}
                  className="p-3.5 rounded-[18px] bg-card hover:bg-muted/60 border border-border/80 hover:border-[#0381fe] shadow-sm transition text-right space-y-1.5 group"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground group-hover:text-[#0381fe]">
                    <TrendingUp className="w-4 h-4 text-[#0381fe]" />
                    <span>خوشه محتوای سئو</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    مقاله محوری با ۴ زیرشاخه تخصصی متصل
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onPopulateStarterTemplate("podcast_series")}
                  className="p-3.5 rounded-[18px] bg-card hover:bg-muted/60 border border-border/80 hover:border-[#00c9a7] shadow-sm transition text-right space-y-1.5 group"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground group-hover:text-[#00c9a7]">
                    <Music className="w-4 h-4 text-[#00c9a7]" />
                    <span>سلسله مقالات صوت</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    استخراج سرفصل‌ها از صوت به چرخه وبلاگ
                  </p>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onAddNode}
              className="mt-4 px-4 py-2 rounded-[14px] bg-[#7122fa] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs hover:bg-[#5f1cd4] transition"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن دستی اولین مقاله</span>
            </button>
          </div>
        )}

        {/* Filter Zero Results */}
        {nodes.length > 0 && filteredNodes.length === 0 && (
          <div className="text-center py-12 text-xs text-muted-foreground space-y-2">
            <p>هیچ مقاله‌ای با عبارت «{searchQuery}» مطابقت نداشت.</p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-[#7122fa] font-bold underline underline-offset-4"
            >
              پاک کردن فیلتر جستجو
            </button>
          </div>
        )}

        {/* Connected Linear Cards List */}
        {filteredNodes.map((node, index) => {
          const isSelected = effectiveSelectedIds.includes(node.id);
          const isExpanded = Boolean(expandedOutlines[node.id]);
          const outlineHeadingCount = node.outline
            ? (node.outline.match(/^#{1,4}\s+/gm) || []).length
            : 0;

          const prevNode = nodes.find((n) => n.id === node.prevNodeId);
          const nextNode = nodes.find((n) => n.id === node.nextNodeId);
          const isLoopToFirst = Boolean(firstNode && node.nextNodeId === firstNode.id && nodes.length > 1);

          return (
            <div key={node.id} className="relative group/seq">
              {/* Sequential Pipe / Connecting Line to Next Card */}
              {index < filteredNodes.length - 1 && (
                <div className="absolute right-7 top-[72px] bottom-[-20px] w-0.5 bg-gradient-to-b from-[#7122fa] to-border/70 z-0 pointer-events-none" />
              )}

              {/* Node Card Row */}
              <div
                onClick={() => onSelectNode(node.id, false)}
                className={`relative z-10 rounded-[22px] border transition-all duration-200 backdrop-blur-md p-4 sm:p-5 ${
                  isSelected
                    ? "bg-card border-[#7122fa] ring-2 ring-[#7122fa]/30 shadow-lg shadow-[#7122fa]/10"
                    : "bg-card/90 hover:bg-card border-border/80 hover:border-border hover:shadow-md"
                }`}
              >
                <div className="flex flex-col gap-3">
                  {/* Top Bar of Card */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleSelectNode(node.id, e)}
                        className={`w-5 h-5 rounded-[7px] border flex items-center justify-center transition shrink-0 ${
                          isSelected
                            ? "bg-[#7122fa] border-[#7122fa] text-white shadow-xs"
                            : "border-border/80 hover:border-[#7122fa]/60 bg-muted/30 text-transparent"
                        }`}
                        title="انتخاب برای عملیات گروهی یا زمینه پرامپت"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>

                      {/* Order Badge with Up/Down Controls */}
                      <div className="flex items-center gap-1 bg-muted/60 px-2 py-1 rounded-[12px] border border-border/60 shrink-0">
                        <span className="font-mono text-xs font-black text-[#7122fa]">
                          #{node.order}
                        </span>

                        {onReorderNodes && (
                          <div className="flex flex-col gap-0.5 mr-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => onReorderNodes(index, index - 1)}
                              title="انتقال به بالا"
                              className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-20 transition"
                            >
                              <ArrowUp className="w-2.5 h-2.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === sortedNodes.length - 1}
                              onClick={() => onReorderNodes(index, index + 1)}
                              title="انتقال به پایین"
                              className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-20 transition"
                            >
                              <ArrowDown className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Title */}
                      <h4 className="text-sm font-bold text-foreground truncate cursor-pointer hover:text-[#7122fa] transition" onClick={() => onEditNode(node)}>
                        {node.title}
                      </h4>

                      {/* Topic Pill */}
                      {node.topic && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0 border border-border/50">
                          {node.topic}
                        </span>
                      )}
                    </div>

                    {/* Quick Card Action Buttons */}
                    <div className="flex items-center gap-1 self-end sm:self-center shrink-0" onClick={(e) => e.stopPropagation()}>
                      {onAddNodeAfter && (
                        <button
                          type="button"
                          onClick={() => onAddNodeAfter(node.id)}
                          title="افزودن مقاله بلافاصله بعد از این مقاله"
                          className="p-1.5 rounded-[10px] hover:bg-[#7122fa]/10 text-muted-foreground hover:text-[#7122fa] transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onEditNode(node)}
                        title="ویرایش مشخصات مقاله"
                        className="p-1.5 rounded-[10px] hover:bg-muted text-muted-foreground hover:text-[#7122fa] transition"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {onDuplicateNode && (
                        <button
                          type="button"
                          onClick={() => onDuplicateNode(node.id)}
                          title="تکثیر مقاله"
                          className="p-1.5 rounded-[10px] hover:bg-muted text-muted-foreground hover:text-[#0381fe] transition"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}

                      {onDisconnectNode && (
                        <button
                          type="button"
                          onClick={() => onDisconnectNode(node.id)}
                          title="قطع اتصالات این مقاله"
                          className="p-1.5 rounded-[10px] hover:bg-muted text-muted-foreground hover:text-[#ff8c00] transition"
                        >
                          <Unlink className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteNode(node.id)}
                        title="حذف مقاله از جریان"
                        className="p-1.5 rounded-[10px] hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Keywords & Linking Meta Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50 text-[11px]">
                    {/* Primary Keyword */}
                    {node.primaryKeyword ? (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-[10px] bg-[#7122fa]/10 text-[#7122fa] font-medium border border-[#7122fa]/20">
                        <Tag className="w-3 h-3" />
                        <span>کلیدواژه: {node.primaryKeyword}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-[10px]">
                        بدون کلمه کلیدی اصلی
                      </span>
                    )}

                    {/* Secondary Keywords */}
                    {node.secondaryKeywords && node.secondaryKeywords.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {node.secondaryKeywords.map((kw, ki) => (
                          <span
                            key={ki}
                            className="px-2 py-0.5 rounded-[8px] bg-muted/60 text-muted-foreground text-[10px] border border-border/50"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Site Internal Links */}
                    {node.siteContentLinks && node.siteContentLinks.length > 0 && (
                      <div className="flex items-center gap-1 mr-auto">
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Link2 className="w-3 h-3 text-[#00c9a7]" />
                          <span>لینک داخلی:</span>
                        </span>
                        {node.siteContentLinks.map((link, li) => (
                          <span
                            key={li}
                            className="px-2 py-0.5 rounded-full bg-[#00c9a7]/10 text-[#00c9a7] text-[10px] font-bold border border-[#00c9a7]/20"
                            title={link.title}
                          >
                            {link.anchorSuggestion || link.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sequential Chain Connections Box */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-[16px] bg-muted/30 border border-border/60 text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-4 flex-wrap">
                      {/* Prev Link Selector */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-muted-foreground">
                          مقاله قبلی:
                        </span>
                        {onChangePrevNode ? (
                          <select
                            value={node.prevNodeId || ""}
                            onChange={(e) =>
                              onChangePrevNode(node.id, e.target.value || null)
                            }
                            className="bg-card text-foreground text-[11px] font-bold py-1 px-2 rounded-[10px] border border-border/80 focus:border-[#7122fa] outline-hidden cursor-pointer"
                          >
                            <option value="">(هیچکدام)</option>
                            {nodes
                              .filter((n) => n.id !== node.id)
                              .map((n) => (
                                <option key={n.id} value={n.id}>
                                  #{n.order}: {n.title.slice(0, 24)}
                                </option>
                              ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-bold text-foreground">
                            {prevNode ? `#${prevNode.order}: ${prevNode.title}` : "آغاز زنجیره"}
                          </span>
                        )}
                      </div>

                      <ArrowLeft className="w-3.5 h-3.5 text-muted-foreground hidden sm:inline" />

                      {/* Next Link Selector */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-muted-foreground">
                          مقاله بعدی:
                        </span>
                        {onChangeNextNode ? (
                          <select
                            value={node.nextNodeId || ""}
                            onChange={(e) =>
                              onChangeNextNode(node.id, e.target.value || null)
                            }
                            className={`text-[11px] font-bold py-1 px-2 rounded-[10px] border outline-hidden cursor-pointer ${
                              isLoopToFirst
                                ? "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30"
                                : "bg-card text-foreground border-border/80 focus:border-[#7122fa]"
                            }`}
                          >
                            <option value="">(هیچکدام)</option>
                            {nodes
                              .filter((n) => n.id !== node.id)
                              .map((n) => (
                                <option key={n.id} value={n.id}>
                                  #{n.order}: {n.title.slice(0, 24)}{" "}
                                  {firstNode && n.id === firstNode.id ? " (بازگشت چرخه)" : ""}
                                </option>
                              ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-bold text-foreground">
                            {nextNode ? `#${nextNode.order}: ${nextNode.title}` : "انتهای زنجیره"}
                          </span>
                        )}

                        {isLoopToFirst && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00c9a7] text-white flex items-center gap-1">
                            <Repeat className="w-2.5 h-2.5" />
                            <span>چرخه به #1</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Outline toggle button */}
                    {node.outline && (
                      <button
                        type="button"
                        onClick={() => toggleOutline(node.id)}
                        className="text-[10px] font-bold text-muted-foreground hover:text-[#7122fa] flex items-center gap-1 transition mr-auto"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>
                          {outlineHeadingCount > 0 ? `${outlineHeadingCount} تیتر` : "سرفصل‌ها"}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Expandable Outline Preview */}
                  {isExpanded && node.outline && (
                    <div className="p-3 rounded-[16px] bg-muted/40 border border-border/60 text-xs text-foreground font-sans leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto animate-in fade-in-50">
                      {node.outline}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Closed Loop Termination Card at Bottom of Sequence */}
        {sortedNodes.length > 1 && (
          <div className="pt-2">
            {isLoopClosed ? (
              <div className="p-4 rounded-[20px] bg-gradient-to-r from-[#00c9a7]/10 via-card to-[#7122fa]/10 border border-[#00c9a7]/30 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[14px] bg-[#00c9a7]/20 text-[#00c9a7] flex items-center justify-center shrink-0">
                    <Repeat className="w-5 h-5 animate-spin-slow" />
                  </div>
                  <div>
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <span>حلقه محتوایی بسته و پیوسته برقرار است</span>
                      <span className="text-[9px] font-mono font-black px-1.5 py-0.5 rounded-full bg-[#00c9a7] text-white">
                        CLOSED LOOP
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      مقاله پایانی (#{lastNode?.order}) به مقاله نخست (#{firstNode?.order}: {firstNode?.title.slice(0, 30)}...) هدایت می‌کند.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenAutoBlogModal}
                  className="px-3 py-1.5 rounded-[12px] bg-[#00c9a7] text-white text-xs font-bold hover:opacity-95 transition shrink-0 flex items-center gap-1.5"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>تایید و تولید خودکار</span>
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-[20px] bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[14px] bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-foreground">
                      چرخه محتوا هنوز کامل بسته نشده است
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      برای ایجاد استراتژی پیوسته و هدایت خودکار کاربر از مقاله پایانی به آغاز، روی دکمه بستن چرخه کلیک کنید.
                    </p>
                  </div>
                </div>

                {onCloseLoop && (
                  <button
                    type="button"
                    onClick={onCloseLoop}
                    className="px-3.5 py-2 rounded-[12px] bg-amber-600 dark:bg-amber-500 text-white text-xs font-bold hover:opacity-90 transition shrink-0 flex items-center gap-1.5"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>بستن چرخه به مقاله ۱</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Dedicated Bottom Offset Spacer to ensure content cards and closed loop card are never covered by the absolute agent input */}
        <div className="h-60 sm:h-72 shrink-0 pointer-events-none" aria-hidden="true" />
      </div>

      {/* Floating Agent Input Slot (Pinned absolutely at the bottom of the flow area) */}
      {children}
    </div>
  );

  // When in fullscreen mode, portal directly to document.body
  if (mounted && isFullscreen && typeof document !== "undefined") {
    return createPortal(sequenceContent, document.body);
  }

  return sequenceContent;
}
