"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RoadmapCanvas } from "@/components/admin/roadmap/RoadmapCanvas";
import { RoadmapSidebarPalette } from "@/components/admin/roadmap/RoadmapSidebarPalette";
import {
  RoadmapNodeData,
  NODE_CONFIGS,
} from "@/components/admin/roadmap/RoadmapNodeCard";
import { RoadmapNodeInspectorModal } from "@/components/admin/roadmap/RoadmapNodeInspectorModal";
import { RoadmapAutoGenerateModal } from "@/components/admin/roadmap/RoadmapAutoGenerateModal";
import { RoadmapValidationBadge } from "@/components/admin/roadmap/RoadmapValidationBadge";
import { BiomeStudioModal } from "@/components/admin/roadmap/biome-studio/BiomeStudioModal";
import type {
  BiomeAssetVariant,
  BiomeScope,
  RoadmapBackgroundConfig,
} from "@/components/admin/roadmap/biome-studio/types";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Input } from "@/components/ui/admin/input";
import { Switch } from "@/components/ui/admin/switch";
import {
  ArrowRight,
  Save,
  Wand2,
  Eye,
  CheckCircle2,
  GraduationCap,
  Layers,
  MapPin,
  ExternalLink,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { RoadmapNodeType } from "@prisma/client";

interface RoadmapBuilderClientProps {
  courseId: string;
  initialCourse: {
    id: string;
    title: string;
    description?: string;
    chapters: Array<{
      id: string;
      title: string;
      lessons: Array<{ id: string; title: string; duration: number }>;
    }>;
    exams: Array<{
      id: string;
      title: string;
      type: string;
      xpReward?: number;
    }>;
  };
  initialRoadmap: {
    id: string;
    title: string;
    description?: string | null;
    isPublished: boolean;
    canvasConfig?: any;
    nodes: any[];
  } | null;
}

export function RoadmapBuilderClient({
  courseId,
  initialCourse,
  initialRoadmap,
}: RoadmapBuilderClientProps) {
  const router = useRouter();

  // Nodes state
  const [nodes, setNodes] = useState<RoadmapNodeData[]>(() => {
    if (initialRoadmap?.nodes && initialRoadmap.nodes.length > 0) {
      return initialRoadmap.nodes.map((n: any, idx: number) => ({
        id: n.id,
        title: n.title,
        description: n.description,
        type: n.type,
        order: n.order ?? idx,
        positionX: n.positionX ?? 500,
        positionY: n.positionY ?? 100 + idx * 150,
        xpReward: n.xpReward ?? 50,
        gemsReward: n.gemsReward ?? 5,
        isRequired: n.isRequired ?? true,
        unlockType: n.unlockType ?? "PREVIOUS_COMPLETED",
        unlockScore: n.unlockScore ?? null,
        requiredNodeId: n.requiredNodeId ?? null,
        chapterId: n.chapterId ?? null,
        lessonId: n.lessonId ?? null,
        examId: n.examId ?? null,
        config: n.config ?? null,
      }));
    }
    return [];
  });

  const [roadmapTitle, setRoadmapTitle] = useState(
    initialRoadmap?.title || `نقشه راه ${initialCourse.title}`
  );
  const [roadmapDescription, setRoadmapDescription] = useState(
    initialRoadmap?.description || ""
  );
  const [history, setHistory] = useState<RoadmapNodeData[][]>([]);
  const [isPublished, setIsPublished] = useState(
    initialRoadmap?.isPublished ?? false
  );
  const [canvasConfig, setCanvasConfig] = useState(
    initialRoadmap?.canvasConfig || { zoom: 0.9, panX: 0, panY: 0 }
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [inspectingNode, setInspectingNode] = useState<RoadmapNodeData | null>(
    null
  );
  const [isAutoGenerateOpen, setIsAutoGenerateOpen] = useState(false);
  const [isBiomeStudioOpen, setIsBiomeStudioOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Graph cycle & orphan detection
  const graphValidation = useMemo(() => {
    const nodeMap = new Map<string, RoadmapNodeData>();
    nodes.forEach((n) => nodeMap.set(n.id, n));

    const cyclicNodeIds = new Set<string>();
    const orphanNodeIds = new Set<string>();

    nodes.forEach((node) => {
      // 1. Cycle detection
      let cur: string | null = node.requiredNodeId || null;
      const visited = new Set<string>([node.id]);

      while (cur) {
        if (visited.has(cur)) {
          cyclicNodeIds.add(node.id);
          cyclicNodeIds.add(cur);
          break;
        }
        visited.add(cur);
        const parent = nodeMap.get(cur);
        cur = parent?.requiredNodeId || null;
      }

      // 2. Orphan check (order > 0 without parent)
      if (node.order > 0 && !node.requiredNodeId) {
        orphanNodeIds.add(node.id);
      }
    });

    return {
      cyclicNodeIds,
      orphanNodeIds,
      isValid: cyclicNodeIds.size === 0 && (orphanNodeIds.size === 0 || nodes.length <= 1),
    };
  }, [nodes]);

  // Enrich nodes with validation warnings
  const enrichedNodes = useMemo(() => {
    return nodes.map((node) => ({
      ...node,
      hasCyclicError: graphValidation.cyclicNodeIds.has(node.id),
      isOrphan: graphValidation.orphanNodeIds.has(node.id),
    }));
  }, [nodes, graphValidation]);

  const pushHistory = useCallback((snapshot: RoadmapNodeData[]) => {
    setHistory((prev) => [...prev, snapshot].slice(-30));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previousState = prev[prev.length - 1];
      setNodes(previousState);
      setHasUnsavedChanges(true);
      toast.info("آخرین تغییر بازگردانی شد.");
      return prev.slice(0, -1);
    });
  }, []);

  // Add Node from Palette
  const handleAddNode = useCallback(
    (type: RoadmapNodeType) => {
      pushHistory(nodes);
      const conf = NODE_CONFIGS[type];
      const newId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const order = nodes.length;

      // Find lowest Y position to place below other nodes
      const maxY = nodes.length > 0 ? Math.max(...nodes.map((n) => n.positionY)) : 60;
      const posX = 500 + (order % 2 === 1 ? -120 : 120);
      const posY = maxY + 160;

      // Default prerequisite to the last node
      const lastNode = nodes.length > 0 ? nodes[nodes.length - 1] : null;

      const newNode: RoadmapNodeData = {
        id: newId,
        title: `${conf.label} جدید`,
        description: null,
        type,
        order,
        positionX: posX,
        positionY: posY,
        xpReward: type.includes("EXAM") || type === "BOSS_BATTLE" ? 100 : 50,
        gemsReward: type === "FINAL_EXAM" ? 25 : type === "BOSS_BATTLE" ? 15 : 5,
        isRequired: true,
        unlockType: "PREVIOUS_COMPLETED",
        requiredNodeId: lastNode ? lastNode.id : null,
      };

      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(newId);
      setHasUnsavedChanges(true);
      toast.success(`${conf.label} به نقشه راه افزوده شد.`);
    },
    [nodes, pushHistory]
  );

  // Update node coordinates (dragging)
  const handleUpdateCoordinates = useCallback((id: string, x: number, y: number) => {
    setNodes((prev) => {
      pushHistory(prev);
      return prev.map((n) => (n.id === id ? { ...n, positionX: x, positionY: y } : n));
    });
    setHasUnsavedChanges(true);
  }, [pushHistory]);

  // Connect two nodes (target depends on source)
  const handleConnectNodes = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;

    setNodes((prev) => {
      pushHistory(prev);
      return prev.map((n) => (n.id === targetId ? { ...n, requiredNodeId: sourceId } : n));
    });
    setHasUnsavedChanges(true);
    toast.success("پیش‌نیاز با موفقیت متصل شد.");
  }, [pushHistory]);

  // Delete node
  const handleDeleteNode = useCallback((nodeToDelete: RoadmapNodeData) => {
    setNodes((prev) => {
      pushHistory(prev);
      const parentId = nodeToDelete.requiredNodeId;
      // Connect children to the deleted node's parent
      const updated = prev
        .filter((n) => n.id !== nodeToDelete.id)
        .map((n) =>
          n.requiredNodeId === nodeToDelete.id
            ? { ...n, requiredNodeId: parentId }
            : n
        );
      // Re-index orders
      return updated.map((n, idx) => ({ ...n, order: idx }));
    });

    if (selectedNodeId === nodeToDelete.id) {
      setSelectedNodeId(null);
    }
    setHasUnsavedChanges(true);
    toast.info("گره از نقشه راه حذف شد.");
  }, [selectedNodeId, pushHistory]);

  // Inspect node
  const handleInspectNode = useCallback((node: RoadmapNodeData) => {
    setInspectingNode(node);
  }, []);

  // Save node from inspector
  const handleSaveNodeInspector = useCallback((updated: RoadmapNodeData) => {
    setNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    setHasUnsavedChanges(true);
    toast.success("مشخصات مرحله به‌روز شد.");
  }, []);

  // Apply Biome Background configuration (default or per-chapter override)
  const handleApplyBiomeBackground = useCallback(
    (
      scope: BiomeScope,
      chapterId: string | null,
      variant: BiomeAssetVariant | null
    ) => {
      setCanvasConfig((prev: any) => {
        const currentBg: RoadmapBackgroundConfig = prev?.background || {};
        if (scope === "chapter" && chapterId) {
          const nextChapters = { ...(currentBg.chapters || {}) };
          if (variant) {
            nextChapters[chapterId] = variant;
          } else {
            delete nextChapters[chapterId];
          }
          return {
            ...prev,
            background: {
              ...currentBg,
              source: variant?.source || currentBg.source,
              chapters: nextChapters,
            },
          };
        }

        return {
          ...prev,
          background: {
            ...currentBg,
            source: variant?.source || currentBg.source,
            default: variant,
          },
        };
      });
      setHasUnsavedChanges(true);
    },
    []
  );

  // Zigzag Auto-Layout
  const handleAutoLayout = useCallback(() => {
    if (nodes.length === 0) return;

    const CENTER_X = 500;
    const START_Y = 120;
    const SPACING_Y = 160;
    const SPACING_X = 140;

    const sorted = [...nodes].sort((a, b) => a.order - b.order);

    const relaid = sorted.map((node, idx) => {
      let posX = CENTER_X;
      if (node.type === "BOSS_BATTLE" || node.type === "FINAL_EXAM") {
        posX = CENTER_X;
      } else {
        posX = CENTER_X + (idx % 2 === 1 ? -SPACING_X : SPACING_X);
      }

      return {
        ...node,
        order: idx,
        positionX: posX,
        positionY: START_Y + idx * SPACING_Y,
      };
    });

    setNodes(relaid);
    setHasUnsavedChanges(true);
    toast.success("چیدمان زیگزاگی نقشه راه اعمال شد.");
  }, [nodes]);

  // Auto-Generate Skeleton from API
  const handleConfirmAutoGenerate = async (config: any) => {
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/roadmap/auto-generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "خطا در تولید خودکار نقشه راه");
      }

      const data = await res.json();
      if (data.roadmap?.nodes) {
        setNodes(data.roadmap.nodes);
      }
      setHasUnsavedChanges(false);
      toast.success(data.message || "نقشه راه با موفقیت تولید شد.");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "خطا در برقراری ارتباط");
    }
  };

  // Batch Save Graph to DB
  const handleSaveRoadmap = async () => {
    if (graphValidation.cyclicNodeIds.size > 0) {
      toast.error("لطفاً ابتدا خطاهای وابستگی دوری (Loop) را برطرف کنید.");
      return;
    }

    try {
      setIsSaving(true);
      const res = await fetch(`/api/admin/courses/${courseId}/roadmap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: roadmapTitle,
          description: roadmapDescription,
          canvasConfig,
          nodes,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "خطا در ذخیره نقشه راه");
      }

      const data = await res.json();
      if (data.roadmap?.nodes) {
        setNodes(data.roadmap.nodes);
      }
      setHasUnsavedChanges(false);
      toast.success("نقشه راه با موفقیت ذخیره شد.");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "خطا در ذخیره‌سازی");
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle Publish Status
  const handleTogglePublish = async (checked: boolean) => {
    if (checked && nodes.length === 0) {
      toast.error("امکان انتشار نقشه راه خالی وجود ندارد.");
      return;
    }
    if (checked && graphValidation.cyclicNodeIds.size > 0) {
      toast.error("به دلیل وجود حلقه در گراف، نقشه راه نمی‌تواند منتشر شود.");
      return;
    }

    try {
      const res = await fetch(`/api/admin/courses/${courseId}/roadmap/publish`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: checked }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "خطا در تغییر وضعیت انتشار");
      }

      const data = await res.json();
      setIsPublished(data.isPublished);
      toast.success(data.message);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "خطا در تغییر وضعیت");
    }
  };

  const totalLessons = initialCourse.chapters.reduce(
    (sum, ch) => sum + ch.lessons.length,
    0
  );

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] w-full overflow-hidden bg-background">
      {/* Top Bar Header */}
      <header className="h-16 px-4 md:px-6 border-b border-border/80 bg-card/80 backdrop-blur-md flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Course Info & Back Link */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/courses"
            className="p-2 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
            title="بازگشت به لیست دوره‌ها"
          >
            <ArrowRight className="w-4 h-4" />
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary shrink-0" />
              <h1 className="text-sm font-bold truncate">
                {initialCourse.title}
              </h1>
              <Badge variant="outline" className="text-[10px] hidden sm:inline-flex">
                سازنده بصری نقشه راه
              </Badge>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <Input
                value={roadmapTitle}
                onChange={(e) => {
                  setRoadmapTitle(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="عنوان نقشه راه..."
                className="h-7 w-40 md:w-48 text-xs"
              />
              <Input
                value={roadmapDescription}
                onChange={(e) => {
                  setRoadmapDescription(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="توضیحات نقشه راه..."
                className="h-7 w-44 md:w-56 text-xs hidden lg:inline-flex"
              />
              <RoadmapValidationBadge
                cyclicCount={graphValidation.cyclicNodeIds.size}
                orphanCount={graphValidation.orphanNodeIds.size}
                totalNodes={nodes.length}
                isPublished={isPublished}
              />
            </div>
          </div>
        </div>

        {/* Action Controls: Undo, Curriculum, Publish, Save */}
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleUndo}
            disabled={history.length === 0 || isSaving}
            title="بازگردانی آخرین تغییر"
            className="h-8 w-8"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </Button>
          {/* Link to Curriculum Studio */}
          <Link
            href={`/admin/courses/${courseId}/curriculum`}
            className="hidden md:inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1.5 hover:bg-muted transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>استودیوی سرفصل‌ها</span>
          </Link>

          {/* Publish Switch */}
          <div className="flex items-center gap-2 bg-muted/40 border border-border/60 px-3 py-1.5 rounded-xl">
            <span className="text-xs font-semibold text-muted-foreground">
              انتشار عمومی:
            </span>
            <Switch
              checked={isPublished}
              onCheckedChange={handleTogglePublish}
              disabled={isSaving}
            />
          </div>

          {/* Save Button */}
          <Button
            type="button"
            onClick={handleSaveRoadmap}
            disabled={isSaving || !graphValidation.isValid}
            className="bg-primary text-primary-foreground gap-1.5 text-xs h-9 font-medium shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? "در حال ذخیره..." : "ذخیره نقشه راه"}</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace: Canvas + Sidebar Palette */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Interactive Canvas Area */}
        <main className="flex-1 relative h-full">
          <RoadmapCanvas
            nodes={enrichedNodes}
            selectedNodeId={selectedNodeId}
            onSelectNode={(node) => setSelectedNodeId(node ? node.id : null)}
            onUpdateNodeCoordinates={handleUpdateCoordinates}
            onConnectNodes={handleConnectNodes}
            onDeleteNode={handleDeleteNode}
            onInspectNode={handleInspectNode}
            canvasConfig={canvasConfig}
            onCanvasConfigChange={setCanvasConfig}
          />
        </main>

        {/* Right Tools Palette */}
        <RoadmapSidebarPalette
          onAddNode={handleAddNode}
          onAutoLayout={handleAutoLayout}
          onOpenAutoGenerate={() => setIsAutoGenerateOpen(true)}
          onOpenBiomeStudio={() => setIsBiomeStudioOpen(true)}
        />
      </div>

      {/* Node Inspector Modal */}
      <RoadmapNodeInspectorModal
        node={inspectingNode}
        allNodes={nodes}
        chapters={initialCourse.chapters}
        exams={initialCourse.exams}
        isOpen={inspectingNode !== null}
        onClose={() => setInspectingNode(null)}
        onSave={handleSaveNodeInspector}
      />

      {/* Auto-Generate Wizard Modal */}
      <RoadmapAutoGenerateModal
        isOpen={isAutoGenerateOpen}
        onClose={() => setIsAutoGenerateOpen(false)}
        onConfirm={handleConfirmAutoGenerate}
        chaptersCount={initialCourse.chapters.length}
        lessonsCount={totalLessons}
        examsCount={initialCourse.exams.length}
      />

      {/* Dual-Mode Biome Background Studio Modal */}
      <BiomeStudioModal
        isOpen={isBiomeStudioOpen}
        onClose={() => setIsBiomeStudioOpen(false)}
        courseId={courseId}
        courseTitle={initialCourse.title}
        chapters={initialCourse.chapters.map((ch) => ({
          id: ch.id,
          title: ch.title,
        }))}
        backgroundConfig={canvasConfig?.background || null}
        onApply={handleApplyBiomeBackground}
      />
    </div>
  );
}
