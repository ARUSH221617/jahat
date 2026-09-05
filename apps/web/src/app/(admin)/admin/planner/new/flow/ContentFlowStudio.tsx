"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  FlowMode,
  FlowPostNode,
  FlowSource,
  SiteEntityLink,
} from "./types";
import { FlowCanvasPreview } from "./FlowCanvasPreview";
import { FlowSequenceView } from "./FlowSequenceView";
import { FlowFloatingInput } from "./FlowFloatingInput";
import { SourceUploaderModal } from "./SourceUploaderModal";
import { NodeEditModal } from "./NodeEditModal";
import { AutoBlogModal } from "./AutoBlogModal";
import {
  getSiteEntitiesAction,
  sendFlowAgentMessageAction,
} from "./actions";

export function ContentFlowStudio() {
  const [nodes, setNodes] = useState<FlowPostNode[]>([]);
  const [sources, setSources] = useState<FlowSource[]>([]);
  const [mode, setMode] = useState<FlowMode>("AGENT");
  const [viewMode, setViewMode] = useState<"board" | "sequence">("board");
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [agentMessage, setAgentMessage] = useState<{
    id: string;
    text: string;
    mode: FlowMode;
    timestamp: number;
  } | null>(null);

  const selectedNodes = nodes.filter((n) => selectedNodeIds.includes(n.id));
  const selectedNode = selectedNodes[0] || null;

  // Modals
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [isAutoBlogModalOpen, setIsAutoBlogModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<FlowPostNode | null>(null);

  // Available site entities (courses & posts) for internal linking
  const [siteEntities, setSiteEntities] = useState<SiteEntityLink[]>([]);

  // Load site entities on mount
  useEffect(() => {
    getSiteEntitiesAction().then((res) => {
      if (res.success && res.entities) {
        setSiteEntities(res.entities);
      }
    });
  }, []);

  // Automatically prune stale selection IDs if nodes are deleted or regenerated
  useEffect(() => {
    setSelectedNodeIds((prev) => {
      const valid = prev.filter((id) => nodes.some((n) => n.id === id));
      return valid.length === prev.length ? prev : valid;
    });
  }, [nodes]);

  // Handle agent message sending
  const handleSendMessage = async (userPrompt: string) => {
    setIsGenerating(true);
    try {
      const response = await sendFlowAgentMessageAction({
        message: userPrompt,
        mode,
        currentNodes: nodes,
        sources,
        focusedNodeId: selectedNode?.id || null,
        focusedNodeIds: selectedNodeIds,
      });

      // Show response message based on mode and store for the collapsible box
      if (response.message) {
        setAgentMessage({
          id: `msg_${Date.now()}`,
          text: response.message,
          mode,
          timestamp: Date.now(),
        });
        if (mode === "MINIMAL") {
          toast.success(response.message);
        } else if (mode === "ASK") {
          toast.info(response.message, { duration: 6000 });
        } else {
          toast.success(response.message, { duration: 5000 });
        }
      }

      // If in MINIMAL or AGENT mode, apply operations
      if (mode !== "ASK" && response.operations && response.operations.length > 0) {
        setNodes((prevNodes) => {
          let updated = [...prevNodes];

          for (const op of response.operations) {
            if (op.type === "create_nodes" && op.nodes) {
              // If previous nodes was empty or new sequence generated
              if (updated.length === 0) {
                updated = op.nodes;
              } else {
                // Append new nodes and adjust orders
                const maxOrder = updated.reduce((m, n) => Math.max(m, n.order), 0);
                const adjusted = op.nodes.map((n, idx) => ({
                  ...n,
                  order: maxOrder + idx + 1,
                }));
                updated.push(...adjusted);
              }
            } else if (op.type === "update_node" && op.nodeId && op.patch) {
              updated = updated.map((n) =>
                n.id === op.nodeId ? { ...n, ...op.patch } : n
              );
            } else if (op.type === "delete_node" && op.nodeId) {
              updated = updated.filter((n) => n.id !== op.nodeId);
            } else if (op.type === "connect_nodes" && op.sourceId && op.targetId) {
              updated = updated.map((n) => {
                if (n.id === op.sourceId) {
                  return { ...n, nextNodeId: op.targetId };
                }
                if (n.id === op.targetId) {
                  return { ...n, prevNodeId: op.sourceId };
                }
                return n;
              });
            } else if (op.type === "link_site_content" && op.nodeId && op.entity) {
              updated = updated.map((n) => {
                if (n.id === op.nodeId) {
                  const existing = n.siteContentLinks || [];
                  if (!existing.some((l) => l.id === op.entity?.id)) {
                    return { ...n, siteContentLinks: [...existing, op.entity!] };
                  }
                }
                return n;
              });
            } else if (op.type === "reorder_flow" && op.orderedIds) {
              const nodeMap = new Map(updated.map((n) => [n.id, n]));
              const reordered: FlowPostNode[] = [];
              op.orderedIds.forEach((id, idx) => {
                const node = nodeMap.get(id);
                if (node) {
                  reordered.push({ ...node, order: idx + 1 });
                  nodeMap.delete(id);
                }
              });
              // Append any remaining nodes
              nodeMap.forEach((node) => {
                reordered.push({ ...node, order: reordered.length + 1 });
              });
              updated = reordered;
            }
          }

          // Normalize order numbers while preserving custom connections
          return updated.map((n, idx) => ({
            ...n,
            order: idx + 1,
            prevNodeId: n.prevNodeId ?? (idx > 0 ? updated[idx - 1]?.id : null),
            nextNodeId: n.nextNodeId ?? (idx < updated.length - 1 ? updated[idx + 1]?.id : null),
          }));
        });
      }
    } catch (err: any) {
      toast.error(err?.message || "خطا در ارتباط با عامل هوشمند");
    } finally {
      setIsGenerating(false);
    }
  };

  // Direct trigger button actions
  const handleDirectTrigger = (
    action: "generate_from_sources" | "link_site_content" | "seo_analysis"
  ) => {
    if (action === "generate_from_sources") {
      if (sources.length === 0) {
        toast.error("لطفاً ابتدا حداقل یک منبع (PDF، صوت، ویدیو یا آدرس اینترنتی) بارگذاری کنید.");
        setIsSourceModalOpen(true);
        return;
      }
      handleSendMessage(
        "لطفاً بر اساس منابع متصل شده، یک زنجیره محتوایی سئومحور و منسجم شامل مقالات متوالی با سرفصل‌ها، کلمات کلیدی و اتصالات منطقی ایجاد کنید."
      );
    } else if (action === "link_site_content") {
      if (nodes.length === 0) {
        toast.error("هنوز هیچ مقاله‌ای در جریان ایجاد نشده است.");
        return;
      }
      handleSendMessage(
        "لطفاً تمام مقالات این جریان را بررسی کرده و مرتبط‌ترین دوره‌های آموزشی و مقالات وبلاگ سایت موسسه جهت را به عنوان پیوند داخلی هدف به آن‌ها متصل کنید."
      );
    } else if (action === "seo_analysis") {
      if (nodes.length === 0) {
        toast.error("هنوز هیچ مقاله‌ای در جریان ایجاد نشده است.");
        return;
      }
      handleSendMessage(
        "لطفاً ساختار سئو، کلمات کلیدی اصلی و LSI و زاویه دید مقالات این زنجیره را ارزیابی کرده و تحلیل کیفی ارائه دهید."
      );
    }
  };

  // Node editing handlers
  const handleEditNode = (node: FlowPostNode) => {
    setEditingNode(node);
    setIsEditModalOpen(true);
  };

  const handleSaveNodeEdit = (updatedNode: FlowPostNode) => {
    setNodes((prev) => {
      const oldNode = prev.find((n) => n.id === updatedNode.id);
      let list = prev.map((n) => (n.id === updatedNode.id ? updatedNode : n));

      // Synchronize prevNodeId bidirectionally
      if (oldNode?.prevNodeId !== updatedNode.prevNodeId) {
        // Clear old link
        if (oldNode?.prevNodeId) {
          list = list.map((n) =>
            n.id === oldNode.prevNodeId && n.nextNodeId === updatedNode.id
              ? { ...n, nextNodeId: null }
              : n
          );
        }
        // Establish new link
        if (updatedNode.prevNodeId) {
          list = list.map((n) =>
            n.id === updatedNode.prevNodeId
              ? { ...n, nextNodeId: updatedNode.id }
              : n
          );
        }
      }

      // Synchronize nextNodeId bidirectionally
      if (oldNode?.nextNodeId !== updatedNode.nextNodeId) {
        // Clear old link
        if (oldNode?.nextNodeId) {
          list = list.map((n) =>
            n.id === oldNode.nextNodeId && n.prevNodeId === updatedNode.id
              ? { ...n, prevNodeId: null }
              : n
          );
        }
        // Establish new link
        if (updatedNode.nextNodeId) {
          list = list.map((n) =>
            n.id === updatedNode.nextNodeId
              ? { ...n, prevNodeId: updatedNode.id }
              : n
          );
        }
      }

      return list;
    });
  };

  const handleChangePrevNode = (nodeId: string, newPrevId: string | null) => {
    setNodes((prev) => {
      const current = prev.find((n) => n.id === nodeId);
      const oldPrevId = current?.prevNodeId;

      let list = prev.map((n) => {
        if (n.id === nodeId) {
          return { ...n, prevNodeId: newPrevId };
        }
        // Clear old previous node's nextNodeId
        if (oldPrevId && n.id === oldPrevId && n.nextNodeId === nodeId) {
          return { ...n, nextNodeId: null };
        }
        // Set new previous node's nextNodeId
        if (newPrevId && n.id === newPrevId) {
          return { ...n, nextNodeId: nodeId };
        }
        return n;
      });

      return list;
    });
    toast.success(newPrevId ? "مقاله قبلی متصل شد." : "اتصال مقاله قبلی حذف شد.");
  };

  const handleChangeNextNode = (nodeId: string, newNextId: string | null) => {
    setNodes((prev) => {
      const current = prev.find((n) => n.id === nodeId);
      const oldNextId = current?.nextNodeId;

      let list = prev.map((n) => {
        if (n.id === nodeId) {
          return { ...n, nextNodeId: newNextId };
        }
        // Clear old next node's prevNodeId
        if (oldNextId && n.id === oldNextId && n.prevNodeId === nodeId) {
          return { ...n, prevNodeId: null };
        }
        // Set new next node's prevNodeId
        if (newNextId && n.id === newNextId) {
          return { ...n, prevNodeId: nodeId };
        }
        return n;
      });

      return list;
    });
    toast.success(newNextId ? "مقاله بعدی متصل شد." : "اتصال مقاله بعدی حذف شد.");
  };

  const handleDeleteNode = (id: string) => {
    setNodes((prev) => {
      const deletingNode = prev.find((n) => n.id === id);
      const prevId = deletingNode?.prevNodeId || null;
      const nextId = deletingNode?.nextNodeId || null;

      const filtered = prev.filter((n) => n.id !== id);

      // Bridge the gap: link prev to next
      return filtered.map((n, idx) => {
        let updated = { ...n, order: idx + 1 };
        if (n.id === prevId) {
          updated.nextNodeId = nextId;
        }
        if (n.id === nextId) {
          updated.prevNodeId = prevId;
        }
        return updated;
      });
    });
    toast.success("مقاله از جریان حذف شد و زنجیره ترمیم گردید.");
    setSelectedNodeIds((prev) => prev.filter((item) => item !== id));
  };

  const handleSelectNode = (id: string | null, isMulti = false) => {
    if (!id) {
      setSelectedNodeIds([]);
      return;
    }

    setSelectedNodeIds((prev) => {
      if (isMulti) {
        if (prev.includes(id)) {
          return prev.filter((item) => item !== id);
        } else {
          return [...prev, id];
        }
      }
      return [id];
    });
  };

  const handleSelectNodes = (ids: string[]) => {
    setSelectedNodeIds(ids);
  };

  const handleSelectAll = () => {
    setSelectedNodeIds(nodes.map((n) => n.id));
  };

  const handleDeleteSelectedNodes = (ids: string[]) => {
    setNodes((prev) => {
      const filtered = prev.filter((n) => !ids.includes(n.id));
      return filtered.map((n, idx) => ({ ...n, order: idx + 1 }));
    });
    setSelectedNodeIds([]);
    toast.success(`${ids.length} مقاله با موفقیت از جریان حذف شدند.`);
  };

  const handleRemoveSingleSelectedNode = (id: string) => {
    setSelectedNodeIds((prev) => prev.filter((item) => item !== id));
  };

  const handleUpdateNodePosition = (id: string, x: number, y: number) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, x, y } : n))
    );
  };

  const handleConnectNodes = (sourceId: string, targetId: string) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === sourceId) {
          return { ...n, nextNodeId: targetId };
        }
        if (n.id === targetId) {
          return { ...n, prevNodeId: sourceId };
        }
        return n;
      })
    );
    toast.success("اتصال میان دو مقاله با موفقیت برقرار شد.");
  };

  const handleEnsureClosedLoop = () => {
    if (nodes.length < 2) {
      toast.info("برای تشکیل چرخه پیوسته، حداقل ۲ مقاله نیاز است.");
      return;
    }

    setNodes((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const N = sorted.length;
      return sorted.map((n, idx) => {
        const nextIdx = (idx + 1) % N;
        const prevIdx = (idx - 1 + N) % N;
        return {
          ...n,
          order: idx + 1,
          nextNodeId: sorted[nextIdx].id,
          prevNodeId: sorted[prevIdx].id,
        };
      });
    });
    toast.success("چرخه پیوسته (Closed Content Loop) میان تمام مقالات برقرار شد.");
  };

  const handleTidyUpLayout = () => {
    setNodes((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const cols = 3;
      return sorted.map((node, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        return {
          ...node,
          x: 100 + (cols - 1 - col) * 400, // RTL flow: right to left
          y: 80 + row * 340,
        };
      });
    });
    toast.success("چیدمان بوم با موفقیت مرتب‌سازی شد.");
  };

  const handleAddManualNode = () => {
    const newId = `node_${Date.now()}`;
    const newOrder = nodes.length + 1;
    const lastNode = nodes.length > 0 ? nodes[nodes.length - 1] : null;
    const lastX = lastNode?.x ?? 800;
    const lastY = lastNode?.y ?? 100;

    const newNode: FlowPostNode = {
      id: newId,
      title: `مقاله شماره ${newOrder}`,
      topic: "موضوع و اهداف آموزشی این بخش",
      primaryKeyword: "کلیدواژه اصلی",
      secondaryKeywords: [],
      order: newOrder,
      x: Math.max(80, lastX - 380),
      y: lastY,
      prevNodeId: lastNode ? lastNode.id : null,
      nextNodeId: null,
      relatedNodeIds: [],
      siteContentLinks: [],
      status: "draft",
    };

    setNodes((prev) => {
      const updated = [...prev, newNode];
      if (prev.length > 0) {
        updated[prev.length - 1].nextNodeId = newId;
      }
      return updated;
    });

    handleEditNode(newNode);
  };

  const handleAddNodeAtPosition = (x: number, y: number) => {
    const newId = `node_${Date.now()}`;
    const newOrder = nodes.length + 1;
    const newNode: FlowPostNode = {
      id: newId,
      title: `مقاله شماره ${newOrder}`,
      topic: "موضوع و اهداف آموزشی این بخش",
      primaryKeyword: "کلیدواژه اصلی",
      secondaryKeywords: [],
      order: newOrder,
      x,
      y,
      prevNodeId: null,
      nextNodeId: null,
      relatedNodeIds: [],
      siteContentLinks: [],
      status: "draft",
    };

    setNodes((prev) => [...prev, newNode]);
    handleEditNode(newNode);
  };

  const handleDuplicateNode = (id: string) => {
    const original = nodes.find((n) => n.id === id);
    if (!original) return;

    const newId = `node_${Date.now()}`;
    const newOrder = nodes.length + 1;
    const duplicate: FlowPostNode = {
      ...original,
      id: newId,
      title: `${original.title} (کپی)`,
      order: newOrder,
      x: (original.x || 300) + 40,
      y: (original.y || 100) + 40,
      prevNodeId: null,
      nextNodeId: null,
    };

    setNodes((prev) => [...prev, duplicate]);
    toast.success("مقاله با موفقیت تکثیر شد.");
  };

  const handleDisconnectNode = (id: string) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === id) {
          return { ...n, prevNodeId: null, nextNodeId: null };
        }
        if (n.prevNodeId === id) {
          return { ...n, prevNodeId: null };
        }
        if (n.nextNodeId === id) {
          return { ...n, nextNodeId: null };
        }
        return n;
      })
    );
    toast.success("تمام اتصالات این مقاله قطع شدند.");
  };

  const handleReorderNodes = (sourceIdx: number, targetIdx: number) => {
    if (sourceIdx < 0 || targetIdx < 0 || sourceIdx >= nodes.length || targetIdx >= nodes.length) return;

    setNodes((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(sourceIdx, 1);
      copy.splice(targetIdx, 0, moved);

      const N = copy.length;
      return copy.map((n, idx) => ({
        ...n,
        order: idx + 1,
        prevNodeId: N > 1 ? copy[(idx - 1 + N) % N]?.id : null,
        nextNodeId: N > 1 ? copy[(idx + 1) % N]?.id : null,
      }));
    });
  };

  const handleAddNodeAfter = (afterNodeId: string) => {
    const afterIdx = nodes.findIndex((n) => n.id === afterNodeId);
    if (afterIdx === -1) {
      handleAddManualNode();
      return;
    }
    const afterNode = nodes[afterIdx];
    const newId = `node_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newOrder = afterNode.order + 1;

    const newNode: FlowPostNode = {
      id: newId,
      title: `مقاله جدید #${newOrder}`,
      topic: afterNode.topic || "موضوع تکمیلی",
      primaryKeyword: "",
      secondaryKeywords: [],
      order: newOrder,
      x: (afterNode.x ?? 80) - 80,
      y: (afterNode.y ?? 80) + 120,
      prevNodeId: afterNode.id,
      nextNodeId: afterNode.nextNodeId || null,
      relatedNodeIds: [],
      siteContentLinks: [],
      status: "draft",
    };

    setNodes((prev) => {
      const copy = [...prev];
      copy.splice(afterIdx + 1, 0, newNode);
      const N = copy.length;
      return copy.map((n, idx) => ({
        ...n,
        order: idx + 1,
        prevNodeId: N > 1 ? copy[(idx - 1 + N) % N]?.id : null,
        nextNodeId: N > 1 ? copy[(idx + 1) % N]?.id : null,
      }));
    });
    setSelectedNodeIds([newId]);
    toast.success(`مقاله #${newOrder} بعد از «${afterNode.title}» اضافه شد.`);
  };

  const handlePopulateStarterTemplate = (template: "mini_course" | "pillar_cluster" | "podcast_series") => {
    if (template === "mini_course") {
      const tNodes: FlowPostNode[] = [
        {
          id: "node_starter_1",
          title: "راهنمای جامع و نقشه راه شروع (بخش ۱)",
          topic: "مفاهیم بنیادی، انتخاب مسیر یادگیری و پیش‌نیازهای مهارتی",
          primaryKeyword: "نقشه راه یادگیری",
          secondaryKeywords: ["شروع از صفر", "برنامه‌ریزی آموزشی"],
          outline: "## ۱. چرایی انتخاب این مهارت\n## ۲. ابزارهای مورد نیاز\n## ۳. مراحل گام‌به‌گام یادگیری",
          order: 1,
          x: 900,
          y: 120,
          prevNodeId: "node_starter_3",
          nextNodeId: "node_starter_2",
          relatedNodeIds: [],
          siteContentLinks: siteEntities.slice(0, 1),
          status: "draft",
        },
        {
          id: "node_starter_2",
          title: "پیاده‌سازی عملی و سناریوهای کاربردی (بخش ۲)",
          topic: "پروژه‌های واقعی، تکنیک‌های کدنویسی و تحلیل عمیق چالش‌ها",
          primaryKeyword: "پروژه عملی",
          secondaryKeywords: ["نمونه کد", "بهینه‌سازی کارایی"],
          outline: "## ۱. راه‌اندازی محیط کاری\n## ۲. پیاده‌سازی گام‌به‌گام پروژه\n## ۳. نکات طلایی دیباگ",
          order: 2,
          x: 500,
          y: 120,
          prevNodeId: "node_starter_1",
          nextNodeId: "node_starter_3",
          relatedNodeIds: [],
          siteContentLinks: siteEntities.slice(1, 2),
          status: "draft",
        },
        {
          id: "node_starter_3",
          title: "تکنیک‌های پیشرفته و ورود به بازار کار (بخش ۳)",
          topic: "نکات حرفه‌ای ارتقای شغلی، پرفورمنس و پاسخ به سوالات مصاحبه",
          primaryKeyword: "ورود به بازار کار",
          secondaryKeywords: ["استخدام", "پورتفولیو حرفه‌ای"],
          outline: "## ۱. چک‌لیست تخصص‌های لازم\n## ۲. ساخت نمونه کار چشم‌گیر\n## ۳. جمع‌بندی و گام‌های آینده",
          order: 3,
          x: 100,
          y: 120,
          prevNodeId: "node_starter_2",
          nextNodeId: "node_starter_1",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
      ];
      setNodes(tNodes);
      toast.success("الگوی «مینی‌کورس ۳ قسمتی» با موفقیت روی بوم قرار گرفت.");
    } else if (template === "pillar_cluster") {
      const tNodes: FlowPostNode[] = [
        {
          id: "pillar_core",
          title: "مقاله محوری: دایره‌المعارف جامع موضوع (Pillar Post)",
          topic: "بررسی ۳۶۰ درجه کل موضوع با پوشش جامع تمام ابعاد و واژه‌شناسی",
          primaryKeyword: "راهنمای مرجع و جامع",
          secondaryKeywords: ["اصول اساسی", "سرفصل‌های کلیدی"],
          order: 1,
          x: 550,
          y: 80,
          prevNodeId: null,
          nextNodeId: null,
          relatedNodeIds: ["cluster_1", "cluster_2", "cluster_3"],
          siteContentLinks: siteEntities.slice(0, 2),
          status: "draft",
        },
        {
          id: "cluster_1",
          title: "قمر ۱: راهنمای انتخاب ابزارها و مقایسه جامع",
          topic: "بررسی مزایا، معایب و بنچمارک عملکردی ابزارهای مرتبط",
          primaryKeyword: "مقایسه ابزارها",
          secondaryKeywords: ["بهترین ابزار", "بنچمارک"],
          order: 2,
          x: 950,
          y: 420,
          prevNodeId: null,
          nextNodeId: null,
          relatedNodeIds: ["pillar_core"],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "cluster_2",
          title: "قمر ۲: ۱۰ اشتباه رایج و روش‌های حل سریع آن‌ها",
          topic: "خطاهای پرتکرار افراد و چک‌لیست عیب‌یابی سناریوهای واقعی",
          primaryKeyword: "اشتباهات رایج",
          secondaryKeywords: ["رفع باگ", "چک‌لیست عیب‌یابی"],
          order: 3,
          x: 550,
          y: 420,
          prevNodeId: null,
          nextNodeId: null,
          relatedNodeIds: ["pillar_core"],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "cluster_3",
          title: "قمر ۳: بهترین شیوه‌ها (Best Practices) در مقیاس بالا",
          topic: "استانداردهای صنعتی، امنیت و معماری تمیز در پروژه‌های بزرگ",
          primaryKeyword: "بهترین شیوه‌ها",
          secondaryKeywords: ["استانداردها", "معماری"],
          order: 4,
          x: 150,
          y: 420,
          prevNodeId: null,
          nextNodeId: null,
          relatedNodeIds: ["pillar_core"],
          siteContentLinks: [],
          status: "draft",
        },
      ];
      setNodes(tNodes);
      toast.success("الگوی «خوشه سئو (Pillar & Cluster)» روی بوم چیده شد.");
    } else {
      // podcast_series
      const tNodes: FlowPostNode[] = [
        {
          id: "podcast_p1",
          title: "اپیزود اول: بررسی ریشه‌ها و چالش‌های دنیای امروز",
          topic: "برگردان نکات طلایی دقایق ۰ تا ۲۵ فایل صوتی به متن وبلاگ",
          primaryKeyword: "تحلیل ریشه‌ای",
          secondaryKeywords: ["گفتگوی تخصصی"],
          order: 1,
          x: 750,
          y: 120,
          prevNodeId: "podcast_p2",
          nextNodeId: "podcast_p2",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "podcast_p2",
          title: "اپیزود دوم: راهکارهای عملی و درس‌های تجربی مهمان برنامه",
          topic: "برگردان دقایق ۲۵ تا ۶۰ فایل صوتی به چک‌لیست و متن وبلاگ",
          primaryKeyword: "درس‌های تجربی",
          secondaryKeywords: ["راهکار عملی"],
          order: 2,
          x: 300,
          y: 120,
          prevNodeId: "podcast_p1",
          nextNodeId: "podcast_p1",
          relatedNodeIds: [],
          siteContentLinks: siteEntities.slice(0, 1),
          status: "draft",
        },
      ];
      setNodes(tNodes);
      toast.success("الگوی «تبدیل سرفصل صوت به وبلاگ» روی بوم بارگذاری شد.");
    }
  };

  const handleExportJson = () => {
    if (nodes.length === 0) {
      toast.error("مقاله‌ای برای خروجی گرفتن وجود ندارد.");
      return;
    }

    const exportData = {
      version: "1.0",
      exportedAt: new Date().toISOString(),
      flowName: "Content Flow Export",
      nodes,
      sources,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jahat-flow-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("فایل پشتیبان کامل جریان (JSON) دانلود شد.");
  };

  const handleExportMarkdown = () => {
    if (nodes.length === 0) {
      toast.error("مقاله‌ای برای خروجی گرفتن وجود ندارد.");
      return;
    }

    const sorted = [...nodes].sort((a, b) => a.order - b.order);
    const mdLines = [
      `# طرح زنجیره محتوایی (Content Flow Plan)`,
      `تاریخ استخراج: ${new Date().toLocaleDateString("fa-IR")}`,
      `تعداد کل مقالات: ${sorted.length}\n`,
      `---`,
    ];

    sorted.forEach((n) => {
      mdLines.push(`\n## مقاله #${n.order}: ${n.title}`);
      mdLines.push(`- **موضوع:** ${n.topic}`);
      mdLines.push(`- **کلیدواژه اصلی:** \`${n.primaryKeyword}\``);
      if (n.secondaryKeywords?.length) {
        mdLines.push(`- **کلمات کلیدی LSI:** ${n.secondaryKeywords.join("، ")}`);
      }
      if (n.prevNodeId) mdLines.push(`- **پیش‌نیاز:** ${n.prevNodeId}`);
      if (n.nextNodeId) mdLines.push(`- **مکمل بعدی:** ${n.nextNodeId}`);
      if (n.siteContentLinks?.length) {
        mdLines.push(`- **پیوندهای سایت:** ${n.siteContentLinks.map((l) => l.title).join("، ")}`);
      }
      if (n.outline) {
        mdLines.push(`\n### ساختار سرفصل‌ها:\n${n.outline}`);
      }
      mdLines.push(`\n---`);
    });

    const blob = new Blob([mdLines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jahat-flow-plan-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("خروجی متنی مارک‌داون (Markdown) دانلود شد.");
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const data = JSON.parse(text);

        if (!data || !Array.isArray(data.nodes)) {
          throw new Error("ساختار فایل نامعتبر است. آرایه مقالات (nodes) یافت نشد.");
        }

        setNodes(data.nodes);
        if (Array.isArray(data.sources) && data.sources.length > 0) {
          setSources(data.sources);
        }
        toast.success(`${data.nodes.length} مقاله با موفقیت از فایل وارد بوم شدند.`);
      } catch (err: any) {
        toast.error(`خطا در بارگذاری فایل: ${err?.message || "فرمت JSON نامعتبر است"}`);
      }
    };
    reader.readAsText(file);
  };

  const floatingInputElement = (
    <FlowFloatingInput
      mode={mode}
      onModeChange={setMode}
      sources={sources}
      onRemoveSource={(id) => {
        setSources((s) => s.filter((x) => x.id !== id));
        toast.info("منبع حذف شد.");
      }}
      selectedNode={selectedNode}
      selectedNodes={selectedNodes}
      onClearSelectedNode={() => setSelectedNodeIds([])}
      onRemoveSingleSelectedNode={handleRemoveSingleSelectedNode}
      onOpenSourceUploader={() => setIsSourceModalOpen(true)}
      onSendMessage={handleSendMessage}
      isGenerating={isGenerating}
      onDirectTrigger={handleDirectTrigger}
      agentMessage={agentMessage}
      onClearAgentMessage={() => setAgentMessage(null)}
    />
  );

  return (
    <div className="space-y-6 font-sans text-right" dir="rtl">
      {/* Dynamic View: Canvas Board View vs Non-Board Sequence View */}
      {viewMode === "board" ? (
        <FlowCanvasPreview
          nodes={nodes}
          selectedNodeId={selectedNode?.id || null}
          selectedNodeIds={selectedNodeIds}
          onSelectNode={handleSelectNode}
          onSelectNodes={handleSelectNodes}
          onSelectAll={handleSelectAll}
          onDeleteSelectedNodes={handleDeleteSelectedNodes}
          onEditNode={handleEditNode}
          onDeleteNode={handleDeleteNode}
          onAddNode={handleAddManualNode}
          onAddNodeAtPosition={handleAddNodeAtPosition}
          onDuplicateNode={handleDuplicateNode}
          onDisconnectNode={handleDisconnectNode}
          onUpdateNodePosition={handleUpdateNodePosition}
          onConnectNodes={handleConnectNodes}
          onChangePrevNode={handleChangePrevNode}
          onChangeNextNode={handleChangeNextNode}
          onTidyUpLayout={handleTidyUpLayout}
          onCloseLoop={handleEnsureClosedLoop}
          onPopulateStarterTemplate={handlePopulateStarterTemplate}
          onExportJson={handleExportJson}
          onExportMarkdown={handleExportMarkdown}
          onImportFile={handleImportFile}
          onOpenAutoBlogModal={() => setIsAutoBlogModalOpen(true)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          {floatingInputElement}
        </FlowCanvasPreview>
      ) : (
        <FlowSequenceView
          nodes={nodes}
          selectedNodeId={selectedNode?.id || null}
          selectedNodeIds={selectedNodeIds}
          onSelectNode={handleSelectNode}
          onSelectNodes={handleSelectNodes}
          onSelectAll={handleSelectAll}
          onDeleteSelectedNodes={handleDeleteSelectedNodes}
          onEditNode={handleEditNode}
          onDeleteNode={handleDeleteNode}
          onAddNode={handleAddManualNode}
          onAddNodeAfter={handleAddNodeAfter}
          onDuplicateNode={handleDuplicateNode}
          onDisconnectNode={handleDisconnectNode}
          onReorderNodes={handleReorderNodes}
          onChangePrevNode={handleChangePrevNode}
          onChangeNextNode={handleChangeNextNode}
          onCloseLoop={handleEnsureClosedLoop}
          onOpenAutoBlogModal={() => setIsAutoBlogModalOpen(true)}
          onPopulateStarterTemplate={handlePopulateStarterTemplate}
          onExportJson={handleExportJson}
          onExportMarkdown={handleExportMarkdown}
          onImportFile={handleImportFile}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          {floatingInputElement}
        </FlowSequenceView>
      )}

      {/* Modals */}
      <SourceUploaderModal
        isOpen={isSourceModalOpen}
        onClose={() => setIsSourceModalOpen(false)}
        onSourceAdded={(newSource) => {
          setSources((prev) => [...prev, newSource]);
        }}
      />

      <AutoBlogModal
        isOpen={isAutoBlogModalOpen}
        onClose={() => setIsAutoBlogModalOpen(false)}
        nodes={nodes}
        onSuccess={() => {
          // clean state or redirect
        }}
      />

      <NodeEditModal
        node={editingNode}
        allNodes={nodes}
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingNode(null);
        }}
        onSave={handleSaveNodeEdit}
        availableSiteEntities={siteEntities}
      />
    </div>
  );
}
