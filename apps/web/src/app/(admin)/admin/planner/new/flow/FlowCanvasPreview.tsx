"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCode,
  GraduationCap,
  Hand,
  HelpCircle,
  Keyboard,
  LayoutGrid,
  ListOrdered,
  MapPin,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  MousePointer,
  Move,
  Music,
  Plus,
  Repeat,
  Rocket,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
  Unlink,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { FlowPostNode } from "./types";
import { FlowNodeCard } from "./FlowNodeCard";

interface FlowCanvasPreviewProps {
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
  onAddNodeAtPosition?: (x: number, y: number) => void;
  onDuplicateNode?: (id: string) => void;
  onDisconnectNode?: (id: string) => void;
  onUpdateNodePosition: (id: string, x: number, y: number) => void;
  onConnectNodes: (sourceId: string, targetId: string) => void;
  onChangePrevNode?: (nodeId: string, prevId: string | null) => void;
  onChangeNextNode?: (nodeId: string, nextId: string | null) => void;
  onTidyUpLayout: () => void;
  onCloseLoop?: () => void;
  onOpenAutoBlogModal: () => void;
  onPopulateStarterTemplate?: (template: "mini_course" | "pillar_cluster" | "podcast_series") => void;
  onExportJson?: () => void;
  onExportMarkdown?: () => void;
  onImportFile?: (file: File) => void;
  viewMode?: "board" | "sequence";
  onViewModeChange?: (mode: "board" | "sequence") => void;
  children?: React.ReactNode;
}

const CARD_WIDTH = 320;
const CARD_HEIGHT_ESTIMATE = 220;

export function FlowCanvasPreview({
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
  onAddNodeAtPosition,
  onDuplicateNode,
  onDisconnectNode,
  onUpdateNodePosition,
  onConnectNodes,
  onChangePrevNode,
  onChangeNextNode,
  onTidyUpLayout,
  onCloseLoop,
  onOpenAutoBlogModal,
  onPopulateStarterTemplate,
  onExportJson,
  onExportMarkdown,
  onImportFile,
  viewMode = "board",
  onViewModeChange,
  children,
}: FlowCanvasPreviewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 80, y: 100 });
  const [activeTool, setActiveTool] = useState<"select" | "hand">("select");
  const [isSpaceHeld, setIsSpaceHeld] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    worldX: number;
    worldY: number;
    targetNodeId: string | null;
  }>({
    isOpen: false,
    x: 0,
    y: 0,
    worldX: 0,
    worldY: 0,
    targetNodeId: null,
  });
  const importFileRef = useRef<HTMLInputElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // Marquee / Bounding Box selection state
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; currentX: number; currentY: number } | null>(null);

  // Derive effective list of selected node IDs
  const effectiveSelectedIds = selectedNodeIds.length > 0
    ? selectedNodeIds
    : selectedNodeId
    ? [selectedNodeId]
    : [];

  // Close context menu on outside click
  useEffect(() => {
    const handleOutsideContext = (e: MouseEvent) => {
      if (contextMenu.isOpen && contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu((prev) => ({ ...prev, isOpen: false }));
      }
    };
    if (contextMenu.isOpen) {
      document.addEventListener("mousedown", handleOutsideContext);
    }
    return () => document.removeEventListener("mousedown", handleOutsideContext);
  }, [contextMenu.isOpen]);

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

  // Close more menu when clicking outside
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

  // Dragging Canvas state
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  // Dragging Node state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragStartRef = useRef<{
    mouseX: number;
    mouseY: number;
    nodeX: number;
    nodeY: number;
    multiStarts: Map<string, { x: number; y: number }>;
  }>({
    mouseX: 0,
    mouseY: 0,
    nodeX: 0,
    nodeY: 0,
    multiStarts: new Map(),
  });
  const hasDraggedRef = useRef(false);

  // Interactive Connection state (dragging a wire from one node to another)
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(null);
  const [connectingMousePos, setConnectingMousePos] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-assign positions if any node lacks x/y
  const getNodePos = useCallback(
    (node: FlowPostNode, index: number) => {
      if (typeof node.x === "number" && typeof node.y === "number") {
        return { x: node.x, y: node.y };
      }
      // Default horizontal flow with gentle curve
      const col = index % 3;
      const row = Math.floor(index / 3);
      return {
        x: 80 + (2 - col) * (CARD_WIDTH + 100), // RTL layout: right-to-left
        y: 80 + row * 320,
      };
    },
    []
  );

  // Keyboard Shortcuts (Space for Hand pan, V for Select, H for Hand, Esc for Fullscreen)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger canvas hotkeys if user is typing inside textarea or input
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
        return;
      }

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setIsSpaceHeld(true);
      } else if (e.key === "Escape") {
        if (contextMenu.isOpen) {
          setContextMenu((prev) => ({ ...prev, isOpen: false }));
        }
        if (isFullscreen) setIsFullscreen(false);
        if (effectiveSelectedIds.length > 0) onSelectNode(null);
      } else if ((e.key === "a" || e.key === "A") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        onSelectAll?.();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (effectiveSelectedIds.length > 0) {
          e.preventDefault();
          if (onDeleteSelectedNodes) {
            onDeleteSelectedNodes(effectiveSelectedIds);
          } else if (selectedNodeId) {
            onDeleteNode(selectedNodeId);
          }
        }
      } else if (e.key === "v" || e.key === "V") {
        setActiveTool("select");
      } else if (e.key === "h" || e.key === "H") {
        setActiveTool("hand");
      } else if (e.key === "0" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleFitView();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpaceHeld(false);
        setIsPanning(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [isFullscreen, selectedNodeId, onSelectNode]);

  // Cursor-Centric Wheel Zoom and Trackpad Pan
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const zoomFactor = e.deltaY < 0 ? 1.09 : 0.91;
      const newZoom = Math.min(2.5, Math.max(0.3, Number((zoom * zoomFactor).toFixed(2))));

      // Keep world coordinate under mouse cursor stationary
      const newPanX = mouseX - (mouseX - pan.x) * (newZoom / zoom);
      const newPanY = mouseY - (mouseY - pan.y) * (newZoom / zoom);

      setZoom(newZoom);
      setPan({ x: Math.round(newPanX), y: Math.round(newPanY) });
    } else {
      // Natural trackpad pan
      setPan((p) => ({
        x: Math.round(p.x - e.deltaX),
        y: Math.round(p.y - e.deltaY),
      }));
    }
  };

  // Canvas MouseDown
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (contextMenu.isOpen) {
      setContextMenu((prev) => ({ ...prev, isOpen: false }));
    }

    if (e.button === 1 || activeTool === "hand" || isSpaceHeld) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      return;
    }

    // If clicking on empty canvas in Select mode: record marquee start
    if (e.target === containerRef.current && e.button === 0 && activeTool === "select") {
      const rect = containerRef.current.getBoundingClientRect();
      const clickX = (e.clientX - rect.left - pan.x) / zoom;
      const clickY = (e.clientY - rect.top - pan.y) / zoom;
      setMarquee({ startX: clickX, startY: clickY, currentX: clickX, currentY: clickY });
    }
  };

  // Canvas Right-Click (Empty space context menu)
  const handleCanvasContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const worldX = Math.round((clickX - pan.x) / zoom);
    const worldY = Math.round((clickY - pan.y) / zoom);

    setContextMenu({
      isOpen: true,
      x: Math.min(window.innerWidth - 240, e.clientX),
      y: Math.min(window.innerHeight - 280, e.clientY),
      worldX,
      worldY,
      targetNodeId: null,
    });
  };

  // Node Right-Click (Node context menu)
  const handleNodeContextMenu = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectNode(nodeId);

    setContextMenu({
      isOpen: true,
      x: Math.min(window.innerWidth - 240, e.clientX),
      y: Math.min(window.innerHeight - 280, e.clientY),
      worldX: 0,
      worldY: 0,
      targetNodeId: nodeId,
    });
  };

  // Global Window-level Pointermove and Pointerup for silky-smooth dragging
  useEffect(() => {
    const handleGlobalPointerMove = (e: PointerEvent) => {
      if (marquee && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const currX = (e.clientX - rect.left - pan.x) / zoom;
        const currY = (e.clientY - rect.top - pan.y) / zoom;
        setMarquee((prev) => (prev ? { ...prev, currentX: currX, currentY: currY } : null));
        return;
      }

      if (isPanning) {
        setPan({
          x: Math.round(e.clientX - panStartRef.current.x),
          y: Math.round(e.clientY - panStartRef.current.y),
        });
        return;
      }

      if (draggingNodeId) {
        const rawDx = e.clientX - dragStartRef.current.mouseX;
        const rawDy = e.clientY - dragStartRef.current.mouseY;

        if (Math.hypot(rawDx, rawDy) > 4) {
          hasDraggedRef.current = true;
        }

        const dx = rawDx / zoom;
        const dy = rawDy / zoom;

        // If dragging a node that is part of a multi-selection, move all selected nodes together!
        if (effectiveSelectedIds.includes(draggingNodeId) && effectiveSelectedIds.length > 1) {
          effectiveSelectedIds.forEach((id) => {
            const start = dragStartRef.current.multiStarts.get(id);
            if (start) {
              onUpdateNodePosition(id, Math.round(start.x + dx), Math.round(start.y + dy));
            }
          });
        } else {
          let targetX = Math.round(dragStartRef.current.nodeX + dx);
          let targetY = Math.round(dragStartRef.current.nodeY + dy);

          // Magnetic alignment snapping: snap to nearby node Y axis if within 14px
          const SNAP_DISTANCE = 14;
          for (const other of nodes) {
            if (other.id === draggingNodeId) continue;
            const otherPos = getNodePos(other, 0);
            if (Math.abs(targetY - otherPos.y) < SNAP_DISTANCE) {
              targetY = otherPos.y; // Snap to same horizontal row
            }
            if (Math.abs(targetX - otherPos.x) < SNAP_DISTANCE) {
              targetX = otherPos.x; // Snap to same vertical column
            }
          }

          onUpdateNodePosition(draggingNodeId, targetX, targetY);
        }
      }

      if (connectingSourceId && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const mouseCanvasX = (e.clientX - rect.left - pan.x) / zoom;
        const mouseCanvasY = (e.clientY - rect.top - pan.y) / zoom;
        setConnectingMousePos({ x: mouseCanvasX, y: mouseCanvasY });
      }
    };

    const handleGlobalPointerUp = () => {
      if (marquee) {
        const dist = Math.hypot(marquee.currentX - marquee.startX, marquee.currentY - marquee.startY);

        if (dist > 6) {
          // Calculate nodes inside marquee box
          const boxX1 = Math.min(marquee.startX, marquee.currentX);
          const boxX2 = Math.max(marquee.startX, marquee.currentX);
          const boxY1 = Math.min(marquee.startY, marquee.currentY);
          const boxY2 = Math.max(marquee.startY, marquee.currentY);

          const insideIds: string[] = [];
          nodes.forEach((n, idx) => {
            const pos = getNodePos(n, idx);
            const nodeRight = pos.x + CARD_WIDTH;
            const nodeBottom = pos.y + CARD_HEIGHT_ESTIMATE;

            const overlaps =
              pos.x < boxX2 &&
              nodeRight > boxX1 &&
              pos.y < boxY2 &&
              nodeBottom > boxY1;

            if (overlaps) {
              insideIds.push(n.id);
            }
          });

          if (insideIds.length > 0 && onSelectNodes) {
            onSelectNodes(insideIds);
          } else if (insideIds.length === 1) {
            onSelectNode(insideIds[0]);
          } else {
            onSelectNode(null);
          }
        } else {
          // Simple click on empty canvas: deselect all
          onSelectNode(null);
        }
        setMarquee(null);
      }

      setTimeout(() => {
        hasDraggedRef.current = false;
      }, 50);

      setIsPanning(false);
      setDraggingNodeId(null);
      setConnectingSourceId(null);
      setConnectingMousePos(null);
    };

    window.addEventListener("pointermove", handleGlobalPointerMove);
    window.addEventListener("pointerup", handleGlobalPointerUp);
    return () => {
      window.removeEventListener("pointermove", handleGlobalPointerMove);
      window.removeEventListener("pointerup", handleGlobalPointerUp);
    };
  }, [isPanning, draggingNodeId, connectingSourceId, zoom, pan, nodes, getNodePos, onUpdateNodePosition]);

  // Start Node Drag
  const handleStartNodeDrag = (e: React.MouseEvent, node: FlowPostNode, idx: number) => {
    if (activeTool === "hand" || isSpaceHeld) return;
    if (e.button !== 0) return; // Only left click

    hasDraggedRef.current = false;
    setDraggingNodeId(node.id);
    const currentPos = getNodePos(node, idx);

    // Save starting coordinates for all selected nodes so they can move together
    const multiStarts = new Map<string, { x: number; y: number }>();
    effectiveSelectedIds.forEach((id) => {
      const n = nodes.find((x) => x.id === id);
      if (n) multiStarts.set(id, getNodePos(n, 0));
    });
    multiStarts.set(node.id, currentPos);

    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      nodeX: currentPos.x,
      nodeY: currentPos.y,
      multiStarts,
    };
  };

  // Start Connection wire
  const handleStartConnect = (e: React.MouseEvent, sourceId: string) => {
    setConnectingSourceId(sourceId);
  };

  // Drop connection wire onto a target node
  const handleEndConnect = (targetId: string) => {
    if (connectingSourceId && connectingSourceId !== targetId) {
      onConnectNodes(connectingSourceId, targetId);
    }
    setConnectingSourceId(null);
    setConnectingMousePos(null);
  };

  // Reset view to fit all nodes
  const handleFitView = () => {
    if (nodes.length === 0) {
      setPan({ x: 80, y: 100 });
      setZoom(1);
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    nodes.forEach((n, idx) => {
      const pos = getNodePos(n, idx);
      minX = Math.min(minX, pos.x);
      maxX = Math.max(maxX, pos.x + CARD_WIDTH);
      minY = Math.min(minY, pos.y);
      maxY = Math.max(maxY, pos.y + CARD_HEIGHT_ESTIMATE);
    });

    const containerWidth = containerRef.current?.clientWidth || 1000;
    const containerHeight = containerRef.current?.clientHeight || 600;

    const graphWidth = maxX - minX + 160;
    const graphHeight = maxY - minY + 160;

    const optimalZoom = Math.min(
      1.2,
      Math.max(0.4, Math.min(containerWidth / graphWidth, containerHeight / graphHeight))
    );

    setZoom(Number(optimalZoom.toFixed(2)));
    setPan({
      x: Math.round((containerWidth - graphWidth * optimalZoom) / 2 - minX * optimalZoom + 80),
      y: Math.round((containerHeight - graphHeight * optimalZoom) / 2 - minY * optimalZoom + 60),
    });
  };

  // Calculate SVG curve paths between nodes
  const nodeMap = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    nodeMap.set(n.id, getNodePos(n, idx));
  });

  const edges: Array<{
    fromId: string;
    toId: string;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    type: "next" | "related";
    isLoopback?: boolean;
  }> = [];

  nodes.forEach((node) => {
    const fromPos = nodeMap.get(node.id);
    if (!fromPos) return;

    // Next connection (output is on the left side in RTL: x, y + 28)
    if (node.nextNodeId && nodeMap.has(node.nextNodeId)) {
      const toPos = nodeMap.get(node.nextNodeId)!;
      const isLoopback = fromPos.x <= toPos.x; // In RTL, pointing back upstream forms a loop
      edges.push({
        fromId: node.id,
        toId: node.nextNodeId,
        fromX: fromPos.x, // Left edge of source card
        fromY: fromPos.y + 28,
        toX: toPos.x + CARD_WIDTH, // Right edge of target card
        toY: toPos.y + 28,
        type: "next",
        isLoopback,
      });
    }

    // Related connections
    if (node.relatedNodeIds && Array.isArray(node.relatedNodeIds)) {
      node.relatedNodeIds.forEach((relId) => {
        if (nodeMap.has(relId) && relId !== node.nextNodeId) {
          const toPos = nodeMap.get(relId)!;
          edges.push({
            fromId: node.id,
            toId: relId,
            fromX: fromPos.x + CARD_WIDTH / 2,
            fromY: fromPos.y + 200,
            toX: toPos.x + CARD_WIDTH / 2,
            toY: toPos.y,
            type: "related",
          });
        }
      });
    }
  });

  const isCursorGrabbing = isPanning || isSpaceHeld || activeTool === "hand";

  const canvasContent = (
    <div
      className={`font-sans transition-all duration-200 select-none ${
        isFullscreen
          ? "fixed inset-0 z-[100000] bg-background w-screen h-screen overflow-hidden overscroll-none touch-none flex flex-col"
          : "relative rounded-[28px] border border-border/80 bg-background shadow-lg flex flex-col h-[calc(100vh-210px)] min-h-[620px] overflow-hidden"
      }`}
      dir="rtl"
    >
      {/* Top Control Bar */}
      <div className="absolute top-4 left-4 right-4 z-30 flex items-center justify-center sm:justify-end gap-3 pointer-events-none">
        {/* Floating Tool Switcher */}
        <div className="pointer-events-auto flex items-center gap-1 bg-background/85 border border-border/80 rounded-[20px] p-1.5 shadow-md backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTool("select")}
            title="ابزار انتخاب و جابجایی گره‌ها (V)"
            className={`p-2 rounded-[14px] transition ${
              activeTool === "select" && !isSpaceHeld
                ? "bg-[#7122fa] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <MousePointer className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTool("hand")}
            title="ابزار جابجایی صفحه / Hand Tool (H یا نگه‌داشتن Space)"
            className={`p-2 rounded-[14px] transition ${
              activeTool === "hand" || isSpaceHeld
                ? "bg-[#7122fa] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Hand className="w-4 h-4" />
          </button>

          {/* View Mode Switcher to Non-Board Sequence View */}
          {onViewModeChange && (
            <>
              <div className="w-[1px] h-5 bg-border/60 mx-0.5" />
              <button
                type="button"
                onClick={() => onViewModeChange("sequence")}
                title="تغییر به نمای ترتیبی و فهرستی جریان محتوا"
                className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-[#7122fa] transition flex items-center gap-1.5"
              >
                <ListOrdered className="w-4 h-4" />
                <span className="text-[11px] font-bold hidden md:inline">نمای ترتیبی</span>
              </button>
            </>
          )}

          <div className="w-[1px] h-5 bg-border/60 mx-0.5" />

          {/* Tidy Up / Auto Layout */}
          <button
            type="button"
            onClick={onTidyUpLayout}
            title="مرتب‌سازی خودکار و چیدمان استاندارد"
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-[#7122fa] transition"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>

          {/* Add node button */}
          <button
            type="button"
            onClick={onAddNode}
            title="افزودن مقاله جدید به بوم"
            className="p-2 rounded-[14px] hover:bg-[#7122fa]/10 text-muted-foreground hover:text-[#7122fa] transition"
          >
            <Plus className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-5 bg-border/60 mx-0.5" />

          {/* Zoom In / Out / Fit */}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            title="بزرگ‌نمایی (Ctrl + Scroll)"
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.15).toFixed(2))))}
            title="کوچک‌نمایی (Ctrl + Scroll)"
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleFitView}
            title="نمایش تمام گره‌ها در مرکز (Ctrl + 0)"
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-5 bg-border/60 mx-0.5" />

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

          {/* Three-Dot Menu (More options: Import, Export, Shortcuts) */}
          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              title="سایر گزینه‌ها (خروجی، بارگذاری و کلیدهای میانبر)"
              className={`p-2 rounded-[14px] transition ${
                showMoreMenu
                  ? "bg-card text-[#7122fa] shadow-2xs"
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showMoreMenu && (
              <div
                className="absolute top-11 left-0 z-40 p-1.5 rounded-[18px] bg-background/95 border border-border/80 shadow-2xl backdrop-blur-xl w-56 space-y-1 animate-in fade-in-50 text-right"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {/* Import */}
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
                    <span>بارگذاری فایل پشتیبان</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">.json</span>
                </button>

                {/* Export JSON */}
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

                {/* Export Markdown */}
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

                <div className="h-[1px] bg-border/50 my-1" />

                {/* Shortcuts */}
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowShortcutsHelp(true);
                  }}
                  className="w-full p-2.5 rounded-[12px] hover:bg-muted text-foreground text-xs font-medium text-right flex items-center gap-2 transition"
                >
                  <Keyboard className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>راهنمای کلیدهای میانبر</span>
                </button>
              </div>
            )}
          </div>

          <div className="w-[1px] h-5 bg-border/60 mx-0.5" />

          {/* Launch Auto Blog */}
          {nodes.length > 0 && (
            <button
              type="button"
              onClick={onOpenAutoBlogModal}
              title="ارسال به تولید خودکار وبلاگ"
              className="p-2 rounded-[14px] bg-gradient-to-r from-[#7122fa] to-[#0381fe] text-white transition flex items-center justify-center shadow-sm hover:opacity-95"
            >
              <Rocket className="w-4 h-4" />
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "خروج از تمام‌صفحه (Esc)" : "حالت تمام‌صفحه"}
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground hover:text-foreground transition"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Keyboard Shortcuts Overlay Card */}
      {showShortcutsHelp && (
        <div className="absolute top-18 left-4 z-30 p-4 rounded-[20px] bg-background/95 border border-border/80 shadow-2xl backdrop-blur-xl text-xs space-y-2 animate-in fade-in-50 w-72">
          <div className="flex items-center justify-between pb-2 border-b border-border/50">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <Keyboard className="w-4 h-4 text-[#7122fa]" />
              <span>کلیدهای میانبر بوم</span>
            </span>
            <button
              type="button"
              onClick={() => setShowShortcutsHelp(false)}
              className="p-1 rounded-[8px] hover:bg-muted text-muted-foreground transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 text-[11px] text-muted-foreground">
            <div className="flex justify-between">
              <span>جابجایی در بوم (Pan):</span>
              <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">Space + Drag</kbd>
            </div>
            <div className="flex justify-between">
              <span>بزرگ‌نمایی هدفمند:</span>
              <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">Ctrl + Scroll</kbd>
            </div>
            <div className="flex justify-between">
              <span>نمای تناسب (Fit):</span>
              <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">Ctrl + 0</kbd>
            </div>
            <div className="flex justify-between">
              <span>ابزار انتخاب / دست:</span>
              <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">V / H</kbd>
            </div>
            <div className="flex justify-between">
              <span>خروج از تمام‌صفحه:</span>
              <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">Esc</kbd>
            </div>
          </div>
        </div>
      )}

      {/* Infinite Canvas Container with Dot Grid */}
      <div
        ref={containerRef}
        onWheel={(e) => {
          e.stopPropagation();
          handleWheel(e);
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          handleCanvasMouseDown(e);
        }}
        onContextMenu={handleCanvasContextMenu}
        className={`flex-1 w-full h-full relative overflow-hidden select-none overscroll-none touch-none ${
          isCursorGrabbing ? "cursor-grab active:cursor-grabbing" : "cursor-default"
        }`}
        style={{
          backgroundColor: "var(--background)",
          backgroundImage: `radial-gradient(circle, currentColor 1px, transparent 1px)`,
          backgroundSize: `${28 * zoom}px ${28 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          color: "rgba(128, 128, 128, 0.18)",
        }}
      >
        {/* World Transform Layer (Panning & Zooming) */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
            position: "absolute",
            top: 0,
            left: 0,
            width: "5000px",
            height: "5000px",
            pointerEvents: "none",
          }}
        >
          {/* SVG Connecting Edges Layer */}
          <svg
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            style={{ zIndex: 10 }}
          >
            <defs>
              <linearGradient id="edgeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7122fa" />
                <stop offset="100%" stopColor="#0381fe" />
              </linearGradient>

              <linearGradient id="edgeLoopGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0381fe" />
                <stop offset="50%" stopColor="#00c9a7" />
                <stop offset="100%" stopColor="#7122fa" />
              </linearGradient>

              <filter id="edgeGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#7122fa" floodOpacity="0.25" />
              </filter>

              <marker
                id="arrowNext"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#0381fe" />
              </marker>

              <marker
                id="arrowLoop"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#00c9a7" />
              </marker>

              <marker
                id="arrowConnecting"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#00c9a7" />
              </marker>

              <style>{`
                @keyframes flowLoopDash {
                  to { stroke-dashoffset: -28; }
                }
                .flow-loop-animated {
                  stroke-dasharray: 7 4;
                  animation: flowLoopDash 1.2s linear infinite;
                }
              `}</style>
            </defs>

            {/* Render Sequential & Related Edges */}
            {edges.map((edge: any, i) => {
              let pathData: string;
              if (edge.isLoopback) {
                // Arched curve looping around the top of the canvas
                const archY = Math.min(edge.fromY, edge.toY) - 140;
                pathData = `M ${edge.fromX} ${edge.fromY} C ${edge.fromX - 100} ${archY}, ${edge.toX + 100} ${archY}, ${edge.toX} ${edge.toY}`;
              } else {
                const dx = Math.abs(edge.toX - edge.fromX) * 0.5;
                pathData = `M ${edge.fromX} ${edge.fromY} C ${edge.fromX - dx} ${edge.fromY}, ${edge.toX + dx} ${edge.toY}, ${edge.toX} ${edge.toY}`;
              }

              return (
                <g key={`edge_${i}`}>
                  <path
                    d={pathData}
                    fill="none"
                    stroke={edge.isLoopback ? "url(#edgeLoopGradient)" : edge.type === "next" ? "url(#edgeGradient)" : "#00c9a7"}
                    strokeWidth={edge.isLoopback ? 3.5 : edge.type === "next" ? 2.5 : 2}
                    filter={edge.isLoopback ? "url(#edgeGlow)" : undefined}
                    className={edge.isLoopback ? "flow-loop-animated" : "transition-all"}
                    markerEnd={edge.isLoopback ? "url(#arrowLoop)" : edge.type === "next" ? "url(#arrowNext)" : undefined}
                  />
                  {edge.isLoopback && (
                    <g className="cursor-pointer" onClick={onCloseLoop}>
                      <rect
                        x={(edge.fromX + edge.toX) / 2 - 48}
                        y={Math.min(edge.fromY, edge.toY) - 158}
                        width="96"
                        height="22"
                        rx="11"
                        fill="var(--card)"
                        stroke="#00c9a7"
                        strokeWidth="1.5"
                        className="shadow-sm"
                      />
                      <text
                        x={(edge.fromX + edge.toX) / 2}
                        y={Math.min(edge.fromY, edge.toY) - 144}
                        fill="#00c9a7"
                        fontSize="9.5"
                        fontWeight="bold"
                        textAnchor="middle"
                        className="font-mono select-none"
                      >
                        چرخه پیوسته
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Interactive Live Connecting Wire (while dragging connection port) */}
            {connectingSourceId && connectingMousePos && nodeMap.has(connectingSourceId) && (
              (() => {
                const sPos = nodeMap.get(connectingSourceId)!;
                const fromX = sPos.x;
                const fromY = sPos.y + 28;
                const toX = connectingMousePos.x;
                const toY = connectingMousePos.y;
                const dx = Math.abs(toX - fromX) * 0.5;
                const pathData = `M ${fromX} ${fromY} C ${fromX - dx} ${fromY}, ${toX + dx} ${toY}, ${toX} ${toY}`;

                return (
                  <path
                    d={pathData}
                    fill="none"
                    stroke="#00c9a7"
                    strokeWidth={3}
                    strokeDasharray="4 4"
                    markerEnd="url(#arrowConnecting)"
                    className="animate-pulse"
                  />
                );
              })()
            )}
          </svg>

          {/* Marquee Selection Rectangle */}
          {marquee && (
            <div
              style={{
                position: "absolute",
                left: `${Math.min(marquee.startX, marquee.currentX)}px`,
                top: `${Math.min(marquee.startY, marquee.currentY)}px`,
                width: `${Math.abs(marquee.currentX - marquee.startX)}px`,
                height: `${Math.abs(marquee.currentY - marquee.startY)}px`,
                zIndex: 35,
              }}
              className="border-2 border-dashed border-[#7122fa] bg-[#7122fa]/10 rounded-xl pointer-events-none transition-all"
            />
          )}

          {/* Draggable Node Cards Layer */}
          <div className="absolute inset-0 w-full h-full pointer-events-auto" style={{ zIndex: 20 }}>
            {nodes.map((node, idx) => {
              const pos = getNodePos(node, idx);

              return (
                <div
                  key={node.id}
                  style={{
                    position: "absolute",
                    left: `${pos.x}px`,
                    top: `${pos.y}px`,
                    zIndex: selectedNodeId === node.id ? 25 : 20,
                  }}
                  onMouseDown={(e) => handleStartNodeDrag(e, node, idx)}
                >
                  <FlowNodeCard
                    node={node}
                    allNodes={nodes}
                    totalNodes={nodes.length}
                    isSelected={effectiveSelectedIds.includes(node.id)}
                    isMultiSelected={effectiveSelectedIds.length > 1 && effectiveSelectedIds.includes(node.id)}
                    onSelect={(isMulti) => {
                      if (!hasDraggedRef.current) {
                        onSelectNode(node.id, isMulti);
                      }
                    }}
                    onToggleMultiSelect={() => onSelectNode(node.id, true)}
                    onEdit={onEditNode}
                    onDelete={onDeleteNode}
                    onStartConnect={handleStartConnect}
                    onEndConnect={handleEndConnect}
                    onChangePrevNode={onChangePrevNode}
                    onChangeNextNode={onChangeNextNode}
                    onContextMenu={handleNodeContextMenu}
                    isConnectingSource={connectingSourceId === node.id}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Empty State Banner with 1-Click Starter Templates */}
        {nodes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 pointer-events-none text-center">
            <div className="w-16 h-16 rounded-[24px] bg-[#7122fa]/10 text-[#7122fa] flex items-center justify-center mb-3">
              <Sparkles className="w-8 h-8 animate-pulse" />
            </div>
            <h4 className="text-base font-bold text-foreground">بوم تعاملی و نامحدود جریان محتوا</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-md leading-relaxed">
              یک منبع دانش (PDF، صوت، ویدیو یا پیوند وب) اضافه کنید یا یکی از الگوهای آماده زیر را انتخاب نمایید:
            </p>

            {/* Clickable Starter Flow Templates */}
            {onPopulateStarterTemplate && (
              <div className="pointer-events-auto grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 max-w-2xl w-full">
                <button
                  type="button"
                  onClick={() => onPopulateStarterTemplate("mini_course")}
                  className="p-3.5 rounded-[18px] bg-card/90 hover:bg-card border border-border/80 hover:border-[#7122fa] shadow-md transition text-right space-y-1 group"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground group-hover:text-[#7122fa]">
                    <GraduationCap className="w-4 h-4 text-[#7122fa]" />
                    <span>مینی‌کورس ۳ قسمتی</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    زنجیره یادگیری گام‌به‌گام از مقدماتی تا پیاده‌سازی عملی
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onPopulateStarterTemplate("pillar_cluster")}
                  className="p-3.5 rounded-[18px] bg-card/90 hover:bg-card border border-border/80 hover:border-[#0381fe] shadow-md transition text-right space-y-1 group"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground group-hover:text-[#0381fe]">
                    <TrendingUp className="w-4 h-4 text-[#0381fe]" />
                    <span>خوشه سئو (Pillar & Cluster)</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    یک مقاله محوری (Pillar) متصل به ۴ مقاله قمر تخصصی
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onPopulateStarterTemplate("podcast_series")}
                  className="p-3.5 rounded-[18px] bg-card/90 hover:bg-card border border-border/80 hover:border-[#00c9a7] shadow-md transition text-right space-y-1 group"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground group-hover:text-[#00c9a7]">
                    <Music className="w-4 h-4 text-[#00c9a7]" />
                    <span>تبدیل سرفصل صوت به وبلاگ</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    استخراج سرفصل‌ها و ایجاد جریان مقالات متوالی از صوت
                  </p>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Floating Input Component slot (fixed at bottom) */}
        {children}
      </div>

      {/* Custom Context Menu Portaled to document.body for 100% reliable event isolation */}
      {mounted && contextMenu.isOpen && typeof document !== "undefined" && createPortal(
        <div
          ref={contextMenuRef}
          style={{
            position: "fixed",
            left: `${contextMenu.x}px`,
            top: `${contextMenu.y}px`,
            zIndex: 100005,
          }}
          className="w-60 p-1.5 rounded-[20px] bg-background/95 border border-border/80 shadow-2xl backdrop-blur-2xl text-xs space-y-1 animate-in fade-in-50 zoom-in-95 select-none font-sans text-right"
          dir="rtl"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {effectiveSelectedIds.length > 1 && contextMenu.targetNodeId && effectiveSelectedIds.includes(contextMenu.targetNodeId) ? (
            /* Multi-Node Context Menu */
            <>
              <div className="px-3 py-1.5 border-b border-border/50 text-[10px] font-bold text-[#7122fa] truncate">
                عملیات دسته‌جمعی ({effectiveSelectedIds.length} مقاله انتخاب‌شده)
              </div>

              <button
                type="button"
                onClick={() => {
                  setContextMenu((prev) => ({ ...prev, isOpen: false }));
                  if (onDisconnectNode) {
                    effectiveSelectedIds.forEach((id) => onDisconnectNode(id));
                  }
                }}
                className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
              >
                <Unlink className="w-3.5 h-3.5 text-[#ff8c00]" />
                <span>قطع اتصالات مقالات انتخاب‌شده</span>
              </button>

              <div className="h-[1px] bg-border/50 my-1" />

              <button
                type="button"
                onClick={() => {
                  setContextMenu((prev) => ({ ...prev, isOpen: false }));
                  if (onDeleteSelectedNodes) {
                    onDeleteSelectedNodes(effectiveSelectedIds);
                  } else {
                    effectiveSelectedIds.forEach((id) => onDeleteNode(id));
                  }
                }}
                className="w-full p-2 rounded-[12px] hover:bg-destructive/10 text-destructive font-medium text-right flex items-center gap-2 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف {effectiveSelectedIds.length} مقاله انتخاب‌شده</span>
              </button>
            </>
          ) : contextMenu.targetNodeId ? (
            /* Single Node Context Menu */
            (() => {
              const targetNode = nodes.find((n) => n.id === contextMenu.targetNodeId);
              return (
                <>
                  <div className="px-3 py-1.5 border-b border-border/50 text-[10px] font-bold text-muted-foreground truncate">
                    گزینه‌های #{targetNode?.order}: {targetNode?.title.slice(0, 18)}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu((prev) => ({ ...prev, isOpen: false }));
                      if (targetNode) onEditNode(targetNode);
                    }}
                    className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#7122fa]" />
                    <span>ویرایش مشخصات مقاله</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu((prev) => ({ ...prev, isOpen: false }));
                      if (contextMenu.targetNodeId && onDuplicateNode) {
                        onDuplicateNode(contextMenu.targetNodeId);
                      }
                    }}
                    className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#0381fe]" />
                    <span>تکثیر مقاله (Duplicate)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu((prev) => ({ ...prev, isOpen: false }));
                      if (contextMenu.targetNodeId && onDisconnectNode) {
                        onDisconnectNode(contextMenu.targetNodeId);
                      }
                    }}
                    className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
                  >
                    <Unlink className="w-3.5 h-3.5 text-[#ff8c00]" />
                    <span>قطع اتصالات زنجیره</span>
                  </button>

                  <div className="h-[1px] bg-border/50 my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu((prev) => ({ ...prev, isOpen: false }));
                      if (contextMenu.targetNodeId) onDeleteNode(contextMenu.targetNodeId);
                    }}
                    className="w-full p-2 rounded-[12px] hover:bg-destructive/10 text-destructive font-medium text-right flex items-center gap-2 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف مقاله از جریان</span>
                  </button>
                </>
              );
            })()
          ) : (
            /* Canvas Context Menu */
            <>
              <div className="px-3 py-1.5 border-b border-border/50 text-[10px] font-bold text-muted-foreground">
                عملیات بوم جریان محتوا
              </div>

              <button
                type="button"
                onClick={() => {
                  setContextMenu((prev) => ({ ...prev, isOpen: false }));
                  if (onAddNodeAtPosition) {
                    onAddNodeAtPosition(contextMenu.worldX, contextMenu.worldY);
                  } else {
                    onAddNode();
                  }
                }}
                className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
              >
                <Plus className="w-3.5 h-3.5 text-[#7122fa]" />
                <span>افزودن مقاله در این نقطه</span>
              </button>

              {nodes.length >= 2 && onCloseLoop && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu((prev) => ({ ...prev, isOpen: false }));
                    onCloseLoop();
                  }}
                  className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#00c9a7]" />
                  <span>بستن چرخه محتوا (Loop)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setContextMenu((prev) => ({ ...prev, isOpen: false }));
                  onTidyUpLayout();
                }}
                className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#0381fe]" />
                <span>مرتب‌سازی خودکار چیدمان</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setContextMenu((prev) => ({ ...prev, isOpen: false }));
                  handleFitView();
                }}
                className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
              >
                <Maximize2 className="w-3.5 h-3.5 text-muted-foreground" />
                <span>نمایش تمام گره‌ها (Fit)</span>
              </button>

              <div className="h-[1px] bg-border/50 my-1" />

              <button
                type="button"
                onClick={() => {
                  setContextMenu((prev) => ({ ...prev, isOpen: false }));
                  importFileRef.current?.click();
                }}
                className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
              >
                <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                <span>بارگذاری پشتیبان (Import)</span>
              </button>

              {nodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu((prev) => ({ ...prev, isOpen: false }));
                    onOpenAutoBlogModal();
                  }}
                  className="w-full p-2 rounded-[12px] hover:bg-muted text-foreground font-medium text-right flex items-center gap-2 transition"
                >
                  <Rocket className="w-3.5 h-3.5 text-[#7122fa]" />
                  <span>ارسال به تولید خودکار وبلاگ</span>
                </button>
              )}
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  );

  // When in fullscreen mode, portal directly to document.body to break out of all parent stacking contexts
  // and completely cover and eliminate the admin panel window scrollbar
  if (mounted && isFullscreen && typeof document !== "undefined") {
    return createPortal(canvasContent, document.body);
  }

  return canvasContent;
}
