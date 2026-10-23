"use client";

import { useState, useEffect, useTransition } from "react";
import * as React from "react";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import {
  Plus,
  X,
  Save,
  RefreshCw,
  GitBranch,
  Check,
  ChevronsUpDown,
  Sliders,
  Zap,
  Wrench,
  Box,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/admin/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/admin/command";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Switch } from "@/components/ui/admin/switch";
import { cn } from "@/lib/utils";
import { getDynamicModels } from "../actions";
import type { ModelCapabilities, ModelOption } from "@/lib/ai/model-discovery";
import {
  ModelSelect,
  groupModels,
  isReasoningModel,
  isImageModel,
  isSearchModel,
  isFetchModel,
  formatContextWindow,
  type GroupedModel,
  type ModelSelectProps,
} from "@/components/agent/model-select";

const TASK_ICONS: Record<string, string> = {
  chat: "💬",
  agentic_planner: "📅",
  search_intent: "🎯",
  cannibalization: "🔍",
  web_search: "🌐",
  web_fetch: "📥",
  research: "🔬",
  lightweight_outline: "📝",
  content_expansion: "✍️",
  fact_verification: "🛡️",
  entity_extraction: "🕸️",
  smart_mention: "🔗",
  quality_evaluation: "⚖️",
  seo_audit: "📊",
  semantic_seo: "📈",
  content_visual_enhancer: "🎨",
  image_gen: "🖼️",
  svg_gen: "📐",
  content_refresh: "🔄",
  prompt_evaluation: "🧪",
};

// Tasks that explicitly require or benefit from tools (e.g. Topic Research & Planning)
const TASK_TOOL_REQUIREMENTS: Record<string, boolean> = {
  agentic_planner: true,
  search_intent: true,
  research: true,
  chat: true,
};

// ─── ModelMatrixForm ──────────────────────────────────────────────────────────

export function ModelMatrixForm({
  defaultTasks: propDefaultTasks,
  tasks: propTasks,
  initialConfigs: propInitialConfigs,
  configs: propConfigs,
  saveAllConfigs: propSaveAllConfigs,
  onSaveAll,
}: any) {
  const defaultTasks = propDefaultTasks || propTasks || [];
  const initialConfigs = propInitialConfigs || propConfigs || [];
  const saveAllConfigs = propSaveAllConfigs || onSaveAll || (async () => {});
  const [isPending, startTransition] = useTransition();
  const [flatModels, setFlatModels] = useState<ModelOption[]>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(true);

  useEffect(() => {
    async function fetchModels() {
      setIsFetchingModels(true);
      try {
        const dynModels = await getDynamicModels();
        setFlatModels(dynModels || []);
      } catch (e) {
        console.error("Failed to dynamically fetch models", e);
      } finally {
        setIsFetchingModels(false);
      }
    }
    fetchModels();
  }, []);

  const filterModelsForTask = (
    models: ModelOption[],
    taskId: string,
  ): ModelOption[] => {
    if (taskId === "image_gen") {
      return models.filter((m) => isImageModel(m.value, m.capabilities));
    }
    if (taskId === "web_search") {
      return models.filter((m) => isSearchModel(m.value, m.capabilities));
    }
    if (taskId === "web_fetch") {
      return models.filter((m) => isFetchModel(m.value, m.capabilities));
    }
    return models.filter(
      (m) =>
        !isImageModel(m.value, m.capabilities) &&
        !m.capabilities?.webFetch &&
        !(
          m.capabilities?.webSearch &&
          !m.capabilities?.tools &&
          !m.capabilities?.reasoning &&
          !m.capabilities?.vision
        ),
    );
  };

  const groupedTextModels = React.useMemo(
    () => groupModels(filterModelsForTask(flatModels, "text")),
    [flatModels],
  );

  const [configs, setConfigs] = useState(() => {
    const state: any = {};
    defaultTasks.forEach((task: any) => {
      const config = initialConfigs.find(
        (c: any) => c.taskName === task.id,
      ) || {
        primaryModelName: "",
        fallbackModels: [],
      };
      let fallbacks: string[] = [];
      if (Array.isArray(config.fallbackModels)) {
        fallbacks = [...config.fallbackModels];
      } else {
        if (config.fallback1ModelName)
          fallbacks.push(config.fallback1ModelName);
        if (config.fallback2ModelName)
          fallbacks.push(config.fallback2ModelName);
      }

      let parsedConfig: any = {};
      if (config.config) {
        try {
          parsedConfig =
            typeof config.config === "string"
              ? JSON.parse(config.config)
              : config.config;
        } catch (e) {}
      }

      state[task.id] = {
        primary: config.primaryModelName,
        fallbacks,
        effort: parsedConfig.effort || "medium",
        enableThinking: parsedConfig.enableThinking ?? true,
        capabilities: parsedConfig.capabilities,
      };
    });
    return state;
  });

  const getTaskState = (prev: any, taskId: string) => {
    return (
      prev[taskId] || {
        primary: "",
        fallbacks: [],
        effort: "medium",
        enableThinking: true,
      }
    );
  };

  const updatePrimary = (
    taskId: string,
    val: string,
    caps?: ModelCapabilities,
  ) => {
    setConfigs((prev: any) => {
      const current = getTaskState(prev, taskId);
      return {
        ...prev,
        [taskId]: {
          ...current,
          primary: val,
          capabilities: caps ?? current.capabilities,
        },
      };
    });
  };

  const setGlobalPrimaryModel = (val: string, caps?: ModelCapabilities) => {
    if (!val) return;
    setConfigs((prev: any) => {
      const next = { ...prev };
      defaultTasks.forEach((t: any) => {
        const taskId = t.id;
        if (
          taskId === "image_gen" ||
          taskId === "web_search" ||
          taskId === "web_fetch"
        )
          return;
        const current = getTaskState(next, taskId);
        next[taskId] = {
          ...current,
          primary: val,
          capabilities: caps ?? current.capabilities,
        };
      });
      return next;
    });
  };

  const updateFallback = (taskId: string, index: number, val: string) => {
    setConfigs((prev: any) => {
      const current = getTaskState(prev, taskId);
      const newFallbacks = Array.isArray(current.fallbacks)
        ? [...current.fallbacks]
        : [];
      newFallbacks[index] = val;
      return { ...prev, [taskId]: { ...current, fallbacks: newFallbacks } };
    });
  };

  const updateEffort = (taskId: string, val: string) => {
    setConfigs((prev: any) => {
      const current = getTaskState(prev, taskId);
      return { ...prev, [taskId]: { ...current, effort: val } };
    });
  };

  const updateEnableThinking = (taskId: string, val: boolean) => {
    setConfigs((prev: any) => {
      const current = getTaskState(prev, taskId);
      return { ...prev, [taskId]: { ...current, enableThinking: val } };
    });
  };

  const addFallback = (taskId: string) => {
    setConfigs((prev: any) => {
      const current = getTaskState(prev, taskId);
      const newFallbacks = Array.isArray(current.fallbacks)
        ? [...current.fallbacks]
        : [];
      return {
        ...prev,
        [taskId]: { ...current, fallbacks: [...newFallbacks, ""] },
      };
    });
  };

  const removeFallback = (taskId: string, index: number) => {
    setConfigs((prev: any) => {
      const current = getTaskState(prev, taskId);
      const newFallbacks = Array.isArray(current.fallbacks)
        ? [...current.fallbacks]
        : [];
      newFallbacks.splice(index, 1);
      return { ...prev, [taskId]: { ...current, fallbacks: newFallbacks } };
    });
  };

  const handleSaveAll = () => {
    startTransition(async () => {
      await saveAllConfigs(configs);
    });
  };

  return (
    <div className="space-y-4 text-right" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            ماتریس مسیریابی مدل‌های هوش مصنوعی
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
            {isFetchingModels ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin" />
                در حال دریافت مدل‌های فعال...
              </>
            ) : (
              <>
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${
                    flatModels.length > 0 ? "bg-emerald-500" : "bg-destructive"
                  }`}
                />
                {flatModels.length.toLocaleString("fa-IR")} مدل فعال و در دسترس
              </>
            )}
          </p>
        </div>
        <Button
          onClick={handleSaveAll}
          disabled={isPending}
          size="sm"
          className="h-8 gap-1.5 text-xs font-medium"
        >
          {isPending ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin ml-1" />
          ) : (
            <Save className="w-3.5 h-3.5 ml-1" />
          )}
          {isPending ? "در حال ذخیره‌سازی..." : "ذخیره تمام تنظیمات"}
        </Button>
      </div>

      {/* Global Model Switcher */}
      <div className="bg-muted/40 border border-border/80 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <Zap className="w-4 h-4 text-amber-500" />
          <span className="text-xs font-semibold text-foreground">
            تنظیم مدل اصلی برای تمام وظایف متنی:
          </span>
        </div>
        <div className="w-full sm:w-80">
          <ModelSelect
            groups={groupedTextModels}
            value=""
            onChange={(val, caps) => setGlobalPrimaryModel(val, caps)}
            placeholder="انتخاب مدل اعمال سراسری..."
            disabled={isFetchingModels}
          />
        </div>
      </div>

      {/* Task cards */}
      <div className="space-y-2.5">
        {defaultTasks.map((task: any) => {
          const taskConfig = configs[task.id] || {
            primary: "",
            fallbacks: [],
            effort: "medium",
            enableThinking: true,
          };
          const fallbacks: string[] = Array.isArray(taskConfig.fallbacks)
            ? taskConfig.fallbacks
            : [];
          const icon = TASK_ICONS[task.id] ?? "⚡";
          const modelCount = fallbacks.length + 1;

          // Find current primary model option
          const primaryModelOpt = flatModels.find(
            (m) => m.value === taskConfig.primary,
          );
          const isPrimaryReasoning = isReasoningModel(
            taskConfig.primary,
            primaryModelOpt?.capabilities,
          );
          const requiresTools = TASK_TOOL_REQUIREMENTS[task.id];
          const hasToolsSupport = primaryModelOpt?.capabilities?.tools;
          const ctxWindow = primaryModelOpt?.capabilities?.contextWindow;

          return (
            <div
              key={task.id}
              className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
            >
              {/* Task header */}
              <div className="flex items-center gap-2 mb-3">
                <span className="text-base leading-none">{icon}</span>
                <span className="text-sm font-semibold text-foreground">
                  {task.name}
                </span>

                {/* Requirement badge for research/tools */}
                {requiresTools && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[9px] h-4 px-1.5 gap-1 border",
                      hasToolsSupport
                        ? "bg-sky-500/10 text-sky-600 border-sky-500/20"
                        : "bg-amber-500/10 text-amber-600 border-amber-500/20",
                    )}
                  >
                    <Wrench className="w-2.5 h-2.5" />
                    {hasToolsSupport ? "پشتیبانی از ابزار" : "نیازمند ابزار"}
                  </Badge>
                )}

                {/* Context Window Info */}
                {ctxWindow && (
                  <Badge
                    variant="secondary"
                    className="text-[9px] h-4 px-1.5 font-mono bg-muted/60 text-muted-foreground font-normal"
                    dir="ltr"
                  >
                    <Box className="w-2.5 h-2.5 mr-1" />
                    {formatContextWindow(ctxWindow)}
                  </Badge>
                )}

                <Badge
                  variant="secondary"
                  className="text-[10px] h-4 px-1.5 bg-muted/60 text-muted-foreground font-normal mr-auto"
                >
                  {modelCount.toLocaleString("fa-IR")} مدل
                </Badge>
              </div>

              {/* Model rows */}
              <div className="space-y-2">
                {/* Primary */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex items-center gap-1.5 w-24 shrink-0">
                    <span className="inline-block w-2 h-2 rounded-full bg-primary shrink-0" />
                    <span className="text-[11px] font-semibold text-foreground">
                      مدل اصلی
                    </span>
                  </div>
                  <div className="flex-1">
                    <ModelSelect
                      groups={groupModels(
                        filterModelsForTask(flatModels, task.id),
                      )}
                      value={taskConfig.primary}
                      onChange={(val, caps) =>
                        updatePrimary(task.id, val, caps)
                      }
                      placeholder="انتخاب مدل..."
                      disabled={isFetchingModels}
                    />
                  </div>
                </div>

                {/* Reasoning Controls (effort / thinking toggle) */}
                {isPrimaryReasoning && (
                  <div className="flex flex-wrap items-center gap-4 pr-2 sm:pr-24 pt-1 pb-1 text-xs border-r-2 border-violet-500/30 mr-1 sm:mr-3.5 my-1">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        سطح تفکر عمیق (Reasoning):
                      </span>
                      <Select
                        value={taskConfig.effort || "medium"}
                        onValueChange={(val) => updateEffort(task.id, val)}
                      >
                        <SelectTrigger className="h-7 text-xs w-28 border-border/60">
                          <SelectValue placeholder="سطح تلاش" />
                        </SelectTrigger>
                        <SelectContent dir="rtl">
                          <SelectItem value="low" className="text-xs">
                            کم (Low)
                          </SelectItem>
                          <SelectItem value="medium" className="text-xs">
                            متوسط (Medium)
                          </SelectItem>
                          <SelectItem value="high" className="text-xs">
                            زیاد (High)
                          </SelectItem>
                          <SelectItem value="max" className="text-xs">
                            حداکثر (Max)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center gap-2 border-r border-border/50 pr-4">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        فعال‌سازی تفکر عمیق:
                      </span>
                      <Switch
                        checked={taskConfig.enableThinking ?? true}
                        onCheckedChange={(checked) =>
                          updateEnableThinking(task.id, checked)
                        }
                      />
                    </div>
                  </div>
                )}

                {/* Fallback rows */}
                {fallbacks.map((fb: string, index: number) => (
                  <div key={index} className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex items-center gap-1.5 w-24 shrink-0">
                      <GitBranch className="w-3 h-3 text-muted-foreground shrink-0" />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        پشتیبان { (index + 1).toLocaleString("fa-IR") }
                      </span>
                    </div>
                    <div className="flex-1 flex gap-1.5">
                      <div className="flex-1">
                        <ModelSelect
                          groups={groupModels(
                            filterModelsForTask(flatModels, task.id),
                          )}
                          value={fb}
                          onChange={(val) =>
                            updateFallback(task.id, index, val)
                          }
                          placeholder="انتخاب مدل جایگزین..."
                          disabled={isFetchingModels}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => removeFallback(task.id, index)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}

                {/* Add fallback */}
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="w-24 shrink-0 hidden sm:block" />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1 px-2"
                    onClick={() => addFallback(task.id)}
                  >
                    <Plus className="h-3 w-3 ml-1" />
                    افزودن مدل جایگزین (Fallback)
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
