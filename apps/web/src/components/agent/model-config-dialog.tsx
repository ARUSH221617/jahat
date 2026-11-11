"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/agent/ui/button";
import { Label } from "@/components/agent/ui/label";
import { toast } from "@/components/agent/toast";
import { LoaderIcon } from "@/components/agent/icons";
import {
  ModelSelect,
  groupModels,
  type GroupedModel,
} from "@/components/agent/model-select";
import { getDynamicModels } from "@/app/(admin)/admin/settings/models/actions";
import type { ModelOption } from "@/lib/ai/model-discovery";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function ModelConfigDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: settings, mutate: mutateSettings } = useSWR(
    "/api/settings",
    fetcher
  );

  const [flatModels, setFlatModels] = useState<ModelOption[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(true);

  const [agentModel, setAgentModel] = useState("");
  const [reasoningModel, setReasoningModel] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadModels() {
      setIsLoadingModels(true);
      try {
        const dynModels = await getDynamicModels();
        if (dynModels && dynModels.length > 0) {
          setFlatModels(dynModels);
          setIsLoadingModels(false);
          return;
        }
      } catch {
        // Continue to fetch via chat models endpoint
      }

      try {
        const res = await fetch("/api/chat/models");
        if (res.ok) {
          const data = await res.json();
          if (data?.models && Array.isArray(data.models)) {
            setFlatModels(data.models);
          }
        }
      } catch (err) {
        console.error("Failed to load models for config dialog:", err);
      } finally {
        setIsLoadingModels(false);
      }
    }

    if (open) {
      loadModels();
    }
  }, [open]);

  useEffect(() => {
    if (settings) {
      setAgentModel(settings.agentModel || "");
      setReasoningModel(settings.reasoningModel || "");
    }
  }, [settings]);

  const modelGroups: GroupedModel[] = useMemo(() => {
    return groupModels(flatModels);
  }, [flatModels]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            agentModel,
            reasoningModel,
          },
        }),
      });

      if (!res.ok) throw new Error("Failed to save");

      await mutateSettings();
      toast({ type: "success", description: "تنظیمات مدل با موفقیت ذخیره شد" });
      onOpenChange(false);
    } catch {
      toast({ type: "error", description: "خطا در ذخیره تنظیمات" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-130 overflow-visible font-sans" dir="rtl">
        <DialogHeader className="text-right">
          <DialogTitle className="text-lg font-bold">پیکربندی مدل‌ها (Model Configuration)</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            تعیین مدل‌های پیش‌فرض برای حالت‌های عامل هوشمند (Agent) و تفکر استدلالی (Reasoning).
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="agent-model" className="text-right text-xs font-semibold text-foreground flex items-center justify-between">
              <span>مدل عامل هوشمند (Agent Model)</span>
              <span className="text-[10px] text-muted-foreground font-normal">مناسب برای ابزارها و اجرای تسک‌ها</span>
            </Label>
            <div>
              {isLoadingModels ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <LoaderIcon size={14} className="animate-spin" />
                  در حال بارگذاری مدل‌ها...
                </div>
              ) : (
                <ModelSelect
                  groups={modelGroups}
                  value={agentModel}
                  onChange={(val) => setAgentModel(val)}
                  placeholder="انتخاب مدل Agent..."
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="reasoning-model" className="text-right text-xs font-semibold text-foreground flex items-center justify-between">
              <span>مدل استدلال و تفکر (Reasoning Model)</span>
              <span className="text-[10px] text-muted-foreground font-normal">مناسب برای حل مسائل عمیق و منطق ریاضی</span>
            </Label>
            <div>
              {isLoadingModels ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <LoaderIcon size={14} className="animate-spin" />
                  در حال بارگذاری مدل‌ها...
                </div>
              ) : (
                <ModelSelect
                  groups={modelGroups}
                  value={reasoningModel}
                  onChange={(val) => setReasoningModel(val)}
                  placeholder="انتخاب مدل Reasoning..."
                />
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-row items-center justify-end gap-2 pt-2 border-t border-border/40">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            انصراف
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving && (
              <div className="ml-2 animate-spin">
                <LoaderIcon size={14} />
              </div>
            )}
            ذخیره تغییرات
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
