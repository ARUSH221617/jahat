"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { RoadmapNodeData, RoadmapNodeCard } from "./RoadmapNodeCard";
import { RoadmapConnectionLine } from "./RoadmapConnectionLine";
import { Button } from "@/components/ui/admin/button";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Grid,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface RoadmapCanvasProps {
  nodes: RoadmapNodeData[];
  selectedNodeId: string | null;
  onSelectNode: (node: RoadmapNodeData | null) => void;
  onUpdateNodeCoordinates: (id: string, x: number, y: number) => void;
  onConnectNodes: (sourceId: string, targetId: string) => void;
  onDeleteNode: (node: RoadmapNodeData) => void;
  onInspectNode: (node: RoadmapNodeData) => void;
  canvasConfig?: { zoom?: number; panX?: number; panY?: number };
  onCanvasConfigChange?: (config: { zoom: number; panX: number; panY: number }) => void;
}

export function RoadmapCanvas({
  nodes,
  selectedNodeId,
  onSelectNode,
  onUpdateNodeCoordinates,
  onConnectNodes,
  onDeleteNode,
  onInspectNode,
  canvasConfig,
  onCanvasConfigChange,
}: RoadmapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Zoom & Pan state
  const [zoom, setZoom] = useState(canvasConfig?.zoom || 1);
  const [pan, setPan] = useState({ x: canvasConfig?.panX || 0, y: canvasConfig?.panY || 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);

  // Dragging node state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Connecting nodes state
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(null);
  const [mousePosOnCanvas, setMousePosOnCanvas] = useState<{ x: number; y: number } | null>(null);

  // Synchronize zoom/pan changes
  const updateZoomPan = (newZoom: number, newPan: { x: number; y: number }) => {
    setZoom(newZoom);
    setPan(newPan);
    onCanvasConfigChange?.({ zoom: newZoom, panX: newPan.x, panY: newPan.y });
  };

  // Convert client mouse coordinates to Canvas coordinates
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      const x = (clientX - rect.left - pan.x) / zoom;
      const y = (clientY - rect.top - pan.y) / zoom;
      return { x, y };
    },
    [pan, zoom]
  );

  // Wheel zoom handler
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    const newZoom = Math.min(Math.max(zoom * zoomFactor, 0.3), 2.5);

    // Zoom towards mouse position
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const newPanX = mouseX - (mouseX - pan.x) * (newZoom / zoom);
      const newPanY = mouseY - (mouseY - pan.y) * (newZoom / zoom);

      updateZoomPan(newZoom, { x: newPanX, y: newPanY });
    }
  };

  // Background pointer down -> Start Panning
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return; // Left or Middle click
    setIsPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    onSelectNode(null);
    if (connectingSourceId) {
      setConnectingSourceId(null);
      setMousePosOnCanvas(null);
    }
  };

  // Start Node Dragging
  const handleNodePointerDown = (node: RoadmapNodeData, e: React.PointerEvent) => {
    e.stopPropagation();
    onSelectNode(node);

    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    setDraggingNodeId(node.id);
    setDragOffset({
      x: canvasPos.x - node.positionX,
      y: canvasPos.y - node.positionY,
    });
  };

  // Pointer Move (handles panning, dragging nodes & drawing connection preview)
  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPanning) {
      const newPan = {
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      };
      setPan(newPan);
      onCanvasConfigChange?.({ zoom, panX: newPan.x, panY: newPan.y });
      return;
    }

    if (draggingNodeId) {
      const canvasPos = screenToCanvas(e.clientX, e.clientY);
      let newX = canvasPos.x - dragOffset.x;
      let newY = canvasPos.y - dragOffset.y;

      // Snap to Grid (20px)
      if (showGrid) {
        newX = Math.round(newX / 20) * 20;
        newY = Math.round(newY / 20) * 20;
      }

      onUpdateNodeCoordinates(draggingNodeId, newX, newY);
      return;
    }

    if (connectingSourceId) {
      const canvasPos = screenToCanvas(e.clientX, e.clientY);
      setMousePosOnCanvas(canvasPos);
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  // Connect actions
  const handleStartConnect = (node: RoadmapNodeData) => {
    setConnectingSourceId(node.id);
    setMousePosOnCanvas({
      x: node.positionX + 130,
      y: node.positionY + 120,
    });
  };

  const handleCompleteConnect = (targetNode: RoadmapNodeData) => {
    if (!connectingSourceId) return;
    if (connectingSourceId === targetNode.id) {
      setConnectingSourceId(null);
      setMousePosOnCanvas(null);
      return;
    }
    onConnectNodes(connectingSourceId, targetNode.id);
    setConnectingSourceId(null);
    setMousePosOnCanvas(null);
  };

  // Fit view to nodes
  const handleFitView = () => {
    if (nodes.length === 0 || !containerRef.current) {
      updateZoomPan(1, { x: 0, y: 0 });
      return;
    }

    const minX = Math.min(...nodes.map((n) => n.positionX));
    const maxX = Math.max(...nodes.map((n) => n.positionX + 260));
    const minY = Math.min(...nodes.map((n) => n.positionY));
    const maxY = Math.max(...nodes.map((n) => n.positionY + 140));

    const contentWidth = maxX - minX + 200;
    const contentHeight = maxY - minY + 200;

    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = rect.width / contentWidth;
    const scaleY = rect.height / contentHeight;
    const newZoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.4), 1.2);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const newPanX = rect.width / 2 - centerX * newZoom;
    const newPanY = rect.height / 2 - centerY * newZoom;

    updateZoomPan(newZoom, { x: newPanX, y: newPanY });
  };

  const sourceNodeConnecting = connectingSourceId
    ? nodes.find((n) => n.id === connectingSourceId)
    : null;

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={cn(
        "relative w-full h-full overflow-hidden bg-background select-none",
        isPanning ? "cursor-grabbing" : "cursor-default"
      )}
    >
      {/* Floating Canvas Controls */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 bg-card/90 backdrop-blur-md p-1.5 rounded-xl border border-border/80 shadow-md">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => updateZoomPan(Math.min(zoom + 0.15, 2.5), pan)}
          title="بزرگ‌نمایی (Zoom In)"
        >
          <ZoomIn className="w-4 h-4" />
        </Button>
        <span className="text-[11px] font-mono font-bold w-12 text-center text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => updateZoomPan(Math.max(zoom - 0.15, 0.3), pan)}
          title="کوچک‌نمایی (Zoom Out)"
        >
          <ZoomOut className="w-4 h-4" />
        </Button>
        <div className="h-4 w-px bg-border my-auto mx-1" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleFitView}
          title="تنظیم خودکار کادر (Fit View)"
        >
          <Maximize2 className="w-4 h-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("h-8 w-8", showGrid && "text-primary bg-primary/10")}
          onClick={() => setShowGrid(!showGrid)}
          title="تغییر وضعیت نمایش گرید"
        >
          <Grid className="w-4 h-4" />
        </Button>
      </div>

      {/* Main Zoomable/Pannable Viewport */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "0 0",
        }}
        className="absolute top-0 left-0 w-[5000px] h-[5000px] pointer-events-none"
      >
        {/* Subtle Background Grid */}
        {showGrid && (
          <div
            className="absolute inset-0 opacity-[0.06] dark:opacity-[0.08]"
            style={{
              backgroundImage: `radial-gradient(currentColor 1.5px, transparent 1.5px)`,
              backgroundSize: "24px 24px",
            }}
          />
        )}

        {/* SVG Layer for Curved Connections */}
        <svg className="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-0">
          <defs>
            <marker
              id="arrowhead"
              viewBox="0 0 10 10"
              refX="5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="hsl(var(--primary))" />
            </marker>
          </defs>

          {/* Render existing prerequisite connections */}
          {nodes.map((node) => {
            if (!node.requiredNodeId) return null;
            const parent = nodes.find((n) => n.id === node.requiredNodeId);
            if (!parent) return null;

            // Connect bottom of parent (parent.x + 130, parent.y + 110)
            // to top of child (node.x + 130, node.y)
            const startX = parent.positionX + 130;
            const startY = parent.positionY + 110;
            const endX = node.positionX + 130;
            const endY = node.positionY;

            return (
              <RoadmapConnectionLine
                key={`edge-${parent.id}-${node.id}`}
                startX={startX}
                startY={startY}
                endX={endX}
                endY={endY}
                isValid={!node.hasCyclicError}
              />
            );
          })}

          {/* Dynamic interactive connection preview while dragging wire */}
          {sourceNodeConnecting && mousePosOnCanvas && (
            <RoadmapConnectionLine
              startX={sourceNodeConnecting.positionX + 130}
              startY={sourceNodeConnecting.positionY + 110}
              endX={mousePosOnCanvas.x}
              endY={mousePosOnCanvas.y}
              isAnimated
            />
          )}
        </svg>

        {/* Nodes Layer */}
        <div className="absolute inset-0 pointer-events-auto z-10">
          {nodes.map((node) => {
            const isConnecting = connectingSourceId === node.id;
            const isValidTarget =
              connectingSourceId !== null && connectingSourceId !== node.id;

            return (
              <div
                key={node.id}
                onPointerDown={(e) => handleNodePointerDown(node, e)}
              >
                <RoadmapNodeCard
                  node={node}
                  isSelected={selectedNodeId === node.id}
                  isConnectingSource={isConnecting}
                  isValidConnectionTarget={isValidTarget}
                  onSelect={onSelectNode}
                  onStartConnect={handleStartConnect}
                  onCompleteConnect={handleCompleteConnect}
                  onDelete={onDeleteNode}
                  onInspect={onInspectNode}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
