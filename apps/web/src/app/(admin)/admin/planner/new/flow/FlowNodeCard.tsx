"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  GraduationCap,
  GripHorizontal,
  Hash,
  Link2,
  ListTree,
  MoreHorizontal,
  Plus,
  Repeat,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { FlowPostNode, SiteEntityLink } from "./types";

interface FlowNodeCardProps {
  node: FlowPostNode;
  allNodes?: FlowPostNode[];
  totalNodes: number;
  isSelected: boolean;
  isMultiSelected?: boolean;
  onSelect: (isMulti?: boolean) => void;
  onToggleMultiSelect?: (nodeId: string) => void;
  onEdit: (node: FlowPostNode) => void;
  onDelete: (id: string) => void;
  onStartConnect?: (e: React.MouseEvent, nodeId: string) => void;
  onEndConnect?: (nodeId: string) => void;
  onChangePrevNode?: (nodeId: string, prevId: string | null) => void;
  onChangeNextNode?: (nodeId: string, nextId: string | null) => void;
  onContextMenu?: (e: React.MouseEvent, nodeId: string) => void;
  isConnectingSource?: boolean;
}

export function FlowNodeCard({
  node,
  allNodes = [],
  totalNodes,
  isSelected,
  isMultiSelected = false,
  onSelect,
  onToggleMultiSelect,
  onEdit,
  onDelete,
  onStartConnect,
  onEndConnect,
  onChangePrevNode,
  onChangeNextNode,
  onContextMenu,
  isConnectingSource = false,
}: FlowNodeCardProps) {
  const [isManualExpanded, setIsManualExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isOutlineOpen, setIsOutlineOpen] = useState(false);

  // Expanded when hovered, focused, selected, or manually pinned open
  const isCardOpen = isManualExpanded || isHovered || isFocused || isSelected || isMultiSelected;

  const candidateNodes = allNodes.filter((n) => n.id !== node.id);

  // Check if this node forms the closing loopback connection
  const firstNode = allNodes[0];
  const lastNode = allNodes[allNodes.length - 1];
  const isLoopClosingNode = Boolean(firstNode && node.nextNodeId === firstNode.id && allNodes.length > 1);
  const isLoopStartingNode = Boolean(lastNode && node.prevNodeId === lastNode.id && allNodes.length > 1);

  // Count outline headings
  const outlineHeadingCount = node.outline
    ? (node.outline.match(/^#{1,4}\s+/gm) || []).length
    : 0;

  return (
    <div
      onClick={(e) => {
        onSelect(e.shiftKey || e.ctrlKey || e.metaKey);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onEdit(node);
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsFocused(false);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e, node.id);
      }}
      tabIndex={0}
      className={`relative group w-[330px] rounded-[22px] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] select-none text-right border backdrop-blur-xl outline-none ${
        isSelected
          ? "bg-card/98 border-[#7122fa] ring-2 ring-[#7122fa]/30 shadow-2xl shadow-[#7122fa]/15 scale-[1.01]"
          : isConnectingSource
          ? "bg-card/98 border-[#00c9a7] ring-2 ring-[#00c9a7]/40 shadow-xl"
          : "bg-card/90 hover:bg-card border-border/80 hover:border-border/90 shadow-md hover:shadow-xl"
      } ${isCardOpen ? "p-4.5" : "p-3.5"}`}
    >
      {/* Output Connection Port (Left edge in RTL - Drag to connect next) */}
      <div
        title="اتصال به مقاله بعدی (Drag to Connect)"
        onMouseDown={(e) => {
          e.stopPropagation();
          onStartConnect?.(e, node.id);
        }}
        className={`absolute -left-3.5 top-[28px] -translate-y-1/2 w-7 h-7 rounded-full bg-card border-2 flex items-center justify-center cursor-crosshair shadow-md transition-all z-30 group-hover:scale-110 ${
          isConnectingSource
            ? "border-[#00c9a7] bg-[#00c9a7] text-white animate-pulse opacity-100 scale-110"
            : "border-[#7122fa] hover:bg-[#7122fa] hover:text-white text-[#7122fa] opacity-0 group-hover:opacity-85 hover:!opacity-100 focus-within:opacity-85"
        }`}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
      </div>

      {/* Input Connection Port (Right edge in RTL - Target of incoming connection) */}
      <div
        title="نقطه اتصال مقاله قبلی"
        onMouseUp={(e) => {
          e.stopPropagation();
          onEndConnect?.(node.id);
        }}
        className="absolute -right-3 top-[28px] -translate-y-1/2 w-6 h-6 rounded-full bg-card border-2 border-[#0381fe] hover:bg-[#0381fe] hover:text-white text-[#0381fe] flex items-center justify-center shadow-md transition-all z-30 hover:scale-110 opacity-0 group-hover:opacity-85 hover:!opacity-100 focus-within:opacity-85"
      >
        <div className="w-2 h-2 rounded-full bg-[#0381fe]" />
      </div>

      {/* Top Banner: Order Badge / Checkbox, Title, Category and Options */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (onToggleMultiSelect) {
                onToggleMultiSelect(node.id);
              } else {
                onSelect(true);
              }
            }}
            title={isSelected ? "حذف از انتخاب چندگانه" : "افزودن به انتخاب چندگانه (یا نگه داشتن Shift و کلیک)"}
            className={`w-7 h-7 rounded-[11px] shrink-0 flex items-center justify-center font-mono text-xs font-black shadow-xs transition hover:scale-105 ${
              isSelected
                ? "bg-[#7122fa] text-white ring-2 ring-white/30"
                : isLoopClosingNode
                ? "bg-gradient-to-tr from-[#7122fa] to-[#00c9a7] text-white"
                : "bg-muted text-muted-foreground group-hover:bg-[#7122fa]/15 group-hover:text-[#7122fa]"
            }`}
          >
            {isSelected ? <Check className="w-3.5 h-3.5 text-white" /> : `#${node.order}`}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="text-xs font-bold text-foreground leading-snug truncate">
                {node.title || "عنوان مقاله بدون نام"}
              </h4>
              {isLoopClosingNode && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#7122fa]/15 text-[#7122fa] text-[9px] font-bold font-mono">
                  <Repeat className="w-2.5 h-2.5" />
                  <span>بستن چرخه</span>
                </span>
              )}
            </div>

            {/* Category / Topic display in compact first state */}
            <div className="flex items-center gap-1 mt-0.5 min-w-0">
              <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold px-1.5 py-0.2 rounded-[6px] bg-[#0381fe]/10 text-[#0381fe] shrink-0">
                <Tag className="w-2 h-2" />
                <span className="truncate max-w-[85px]">{node.primaryKeyword || "دسته‌بندی"}</span>
              </span>
              <p className="text-[10px] text-muted-foreground truncate leading-relaxed">
                {node.topic || "شرح موضوع و اهداف آموزشی"}
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: Collapse Toggle & Three-dot Menu */}
        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Manual Expand / Collapse Toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsManualExpanded(!isManualExpanded);
            }}
            title={isCardOpen ? "بستن جزئیات کارت" : "باز کردن کامل جزئیات کارت"}
            className="p-1 rounded-[8px] hover:bg-muted text-muted-foreground hover:text-foreground transition opacity-60 group-hover:opacity-100"
          >
            {isCardOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Options three-dot button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onContextMenu?.(e, node.id);
            }}
            title="گزینه‌ها (ویرایش، تکثیر، حذف)"
            className="p-1 rounded-[8px] hover:bg-muted text-muted-foreground hover:text-foreground transition opacity-60 group-hover:opacity-100"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Expanded Content Section: Keywords, Next/Prev Selectors, Site Links, Outline */}
      <div
        className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${
          isCardOpen
            ? "max-h-[500px] opacity-100 pt-2.5 mt-2.5 border-t border-border/40"
            : "max-h-0 opacity-0 pt-0 mt-0 border-none pointer-events-none"
        }`}
      >
        {/* Primary & Secondary Keywords */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-[8px] bg-[#0381fe]/10 text-[#0381fe] border border-[#0381fe]/20">
            <Tag className="w-2.5 h-2.5" />
            {node.primaryKeyword || "بدون کلمه کلیدی"}
          </span>

          {node.secondaryKeywords &&
            node.secondaryKeywords.slice(0, 2).map((kw, i) => (
              <span
                key={i}
                className="text-[9px] font-medium px-1.5 py-0.5 rounded-[6px] bg-muted/60 text-muted-foreground truncate max-w-[90px]"
              >
                {kw}
              </span>
            ))}

          {node.secondaryKeywords && node.secondaryKeywords.length > 2 && (
            <span className="text-[9px] text-muted-foreground font-mono">
              +{node.secondaryKeywords.length - 2}
            </span>
          )}
        </div>

        {/* Interactive Loop-Aware Prev/Next Selectors (Subtle opacity, full on hover/focus) */}
        <div
          className="grid grid-cols-2 gap-2 pt-2.5 mt-2.5 border-t border-border/40 text-[10px] transition-opacity duration-200 opacity-70 hover:opacity-100 focus-within:opacity-100"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Prev Node Selector */}
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-muted-foreground flex items-center justify-between">
              <span>مقاله قبلی:</span>
              {isLoopStartingNode && (
                <span className="text-[#00c9a7] font-mono text-[8px] flex items-center gap-0.5">
                  <Repeat className="w-2.5 h-2.5" />
                  <span>چرخه</span>
                </span>
              )}
            </span>
            <select
              value={node.prevNodeId || ""}
              onChange={(e) => {
                const val = e.target.value || null;
                onChangePrevNode?.(node.id, val);
              }}
              className={`w-full py-1.5 px-2 rounded-[10px] border text-[10px] font-medium text-foreground outline-none cursor-pointer truncate transition ${
                isLoopStartingNode
                  ? "bg-[#00c9a7]/10 border-[#00c9a7]/40 text-[#00c9a7]"
                  : "bg-muted/40 hover:bg-muted/70 border-border/60"
              }`}
            >
              <option value="">(شروع زنجیره)</option>
              {candidateNodes.map((n) => {
                const isLoop = n.id === allNodes[allNodes.length - 1]?.id && node.order === 1;
                return (
                  <option key={n.id} value={n.id}>
                    #{n.order} {n.title.slice(0, 20)} {isLoop ? "(اتصال چرخه‌ای)" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Next Node Selector */}
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-muted-foreground flex items-center justify-between">
              <span>مقاله بعدی:</span>
              {isLoopClosingNode && (
                <span className="text-[#7122fa] font-mono text-[8px] flex items-center gap-0.5">
                  <Repeat className="w-2.5 h-2.5" />
                  <span>حلقه</span>
                </span>
              )}
            </span>
            <select
              value={node.nextNodeId || ""}
              onChange={(e) => {
                const val = e.target.value || null;
                onChangeNextNode?.(node.id, val);
              }}
              className={`w-full py-1.5 px-2 rounded-[10px] border text-[10px] font-medium text-foreground outline-none cursor-pointer truncate transition ${
                isLoopClosingNode
                  ? "bg-[#7122fa]/10 border-[#7122fa]/40 text-[#7122fa]"
                  : "bg-muted/40 hover:bg-muted/70 border-border/60"
              }`}
            >
              <option value="">(پایان زنجیره)</option>
              {candidateNodes.map((n) => {
                const isLoop = n.id === allNodes[0]?.id;
                return (
                  <option key={n.id} value={n.id}>
                    #{n.order} {n.title.slice(0, 20)} {isLoop ? "(اتصال چرخه‌ای)" : ""}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Site Content Links */}
        {node.siteContentLinks && node.siteContentLinks.length > 0 && (
          <div className="pt-2 mt-2 border-t border-border/40 space-y-1">
            <div className="flex items-center justify-between text-[9px] font-bold text-[#00c9a7]">
              <span className="flex items-center gap-1">
                <Link2 className="w-2.5 h-2.5" />
                <span>پیوندهای سایت جهت:</span>
              </span>
              <span className="font-mono text-[8px] px-1.5 py-0.5 rounded-full bg-[#00c9a7]/10">
                {node.siteContentLinks.length} لینک
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {node.siteContentLinks.slice(0, 2).map((link, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 text-[9px] font-medium px-1.5 py-0.5 rounded-[6px] bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20 truncate max-w-[120px]"
                  title={link.anchorSuggestion || link.title}
                >
                  {link.type === "course" ? (
                    <GraduationCap className="w-2.5 h-2.5 shrink-0" />
                  ) : (
                    <BookOpen className="w-2.5 h-2.5 shrink-0" />
                  )}
                  <span className="truncate">{link.title}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Expandable Outline Preview with Heading Count Badge */}
        {node.outline && (
          <div className="pt-2 mt-2 border-t border-border/40" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsOutlineOpen(!isOutlineOpen)}
                className="flex items-center gap-1 text-[9px] font-bold text-[#7122fa] hover:underline"
              >
                {isOutlineOpen ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
                <span>{isOutlineOpen ? "بستن سرفصل‌ها" : "مشاهده سرفصل‌ها"}</span>
              </button>

              {outlineHeadingCount > 0 && (
                <span className="text-[9px] font-mono text-muted-foreground flex items-center gap-1">
                  <ListTree className="w-2.5 h-2.5" />
                  <span>{outlineHeadingCount} بخش</span>
                </span>
              )}
            </div>

            {isOutlineOpen && (
              <div className="mt-2 p-2.5 rounded-[14px] bg-muted/40 text-[10px] font-mono leading-relaxed text-foreground whitespace-pre-wrap max-h-40 overflow-y-auto border border-border/50 animate-in fade-in-50">
                {node.outline}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
