"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronsUpDown,
  Cpu,
  RotateCcw,
  Settings2,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Badge } from "@/components/ui/admin/badge";
import { Label } from "@/components/ui/admin/label";
import { Skeleton } from "@/components/ui/admin/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  formatContextWindow,
  groupModels,
  isReasoningModel,
} from "@/components/agent/model-select";
import type { ModelOption } from "@/lib/ai/model-discovery";
import { cn } from "@/lib/utils";

export const GLOBAL_MODEL_VALUE = "__global__";

export interface BiomeModelSelectorProps {
  models: ModelOption[];
  value: string;
  onChange: (value: string) => void;
  defaultModelName?: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function BiomeModelSelector({
  models,
  value,
  onChange,
  defaultModelName,
  loading,
  error,
  onRetry,
  disabled = false,
  label = "مدل هوش مصنوعی (فقط برای همین اجرا)",
  className,
}: BiomeModelSelectorProps) {
  const [open, setOpen] = React.useState(false);

  const groups = React.useMemo(() => groupModels(models), [models]);

  const selectedModel = React.useMemo(() => {
    if (!value || value === GLOBAL_MODEL_VALUE) return null;
    for (const group of groups) {
      const found = group.models.find((m) => m.value === value);
      if (found) return found;
    }
    return null;
  }, [groups, value]);

  const isGlobal = !value || value === GLOBAL_MODEL_VALUE;
  const ctxFormatted = selectedModel?.capabilities?.contextWindow
    ? formatContextWindow(selectedModel.capabilities.contextWindow)
    : null;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
          <Cpu className="w-3.5 h-3.5 text-primary" />
          <span>{label}</span>
        </Label>
        {!isGlobal && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(GLOBAL_MODEL_VALUE)}
            className="text-[10px] text-primary hover:underline disabled:opacity-50"
          >
            بازگشت به پیش‌فرض سیستم
          </button>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-9 w-full rounded-md" />
      ) : (
        <>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between h-9 px-3 text-xs font-normal border-border/60 gap-2 bg-background"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {isGlobal ? (
                    <>
                      <span className="font-medium text-foreground shrink-0">
                        پیش‌فرض سیستم
                      </span>
                      {defaultModelName ? (
                        <Badge
                          variant="secondary"
                          className="text-[10px] h-5 px-1.5 font-mono truncate max-w-[180px]"
                        >
                          <bdi dir="ltr">{defaultModelName}</bdi>
                        </Badge>
                      ) : (
                        <span className="text-[10px] text-muted-foreground truncate">
                          (تنظیمات سراسری)
                        </span>
                      )}
                    </>
                  ) : (
                    <bdi
                      dir="ltr"
                      className="truncate font-mono text-left text-foreground"
                    >
                      {selectedModel ? selectedModel.displayName : value}
                    </bdi>
                  )}
                </div>

                {selectedModel && (
                  <div className="flex items-center gap-1 shrink-0">
                    {selectedModel.capabilities?.tools && (
                      <span title="پشتیبانی از ابزارها (Tools)">
                        <Wrench className="w-3 h-3 text-sky-500" />
                      </span>
                    )}
                    {ctxFormatted && (
                      <Badge
                        variant="outline"
                        className="text-[9px] h-4 px-1 font-mono text-muted-foreground border-border/60 bg-muted/30"
                      >
                        <bdi dir="ltr">{ctxFormatted}</bdi>
                      </Badge>
                    )}
                  </div>
                )}

                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-[--radix-popover-trigger-width] p-0 min-w-72"
              align="start"
            >
              <Command>
                <CommandInput
                  placeholder="جستجوی مدل‌ها…"
                  className="h-8 text-xs"
                />
                <CommandList className="max-h-64">
                  <CommandEmpty className="py-4 text-xs text-center text-muted-foreground">
                    مدلی یافت نشد.
                  </CommandEmpty>

                  <CommandGroup heading="پیش‌فرض">
                    <CommandItem
                      value={`__global__ پیش‌فرض سیستم ${defaultModelName ?? ""}`}
                      onSelect={() => {
                        onChange(GLOBAL_MODEL_VALUE);
                        setOpen(false);
                      }}
                      className="flex items-center gap-2 text-xs py-1.5 px-2 cursor-pointer"
                    >
                      <Check
                        className={cn(
                          "h-3.5 w-3.5 shrink-0",
                          isGlobal ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span className="font-medium shrink-0">پیش‌فرض سیستم</span>
                      {defaultModelName && (
                        <bdi
                          dir="ltr"
                          className="text-[10px] font-mono text-muted-foreground truncate flex-1 text-left"
                        >
                          {defaultModelName}
                        </bdi>
                      )}
                    </CommandItem>
                  </CommandGroup>

                  {groups.map((group) => (
                    <CommandGroup
                      key={group.provider}
                      heading={group.provider}
                      className="**:[[cmdk-group-heading]]:text-[10px] **:[[cmdk-group-heading]]:font-semibold **:[[cmdk-group-heading]]:uppercase **:[[cmdk-group-heading]]:tracking-wide **:[[cmdk-group-heading]]:text-muted-foreground **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5"
                    >
                      {group.models.map((model) => {
                        const reasoning = isReasoningModel(
                          model.value,
                          model.capabilities
                        );
                        const tools = model.capabilities?.tools;
                        const ctx = formatContextWindow(
                          model.capabilities?.contextWindow
                        );

                        return (
                          <CommandItem
                            key={`${group.provider}:${model.value}`}
                            value={`${model.value} ${model.displayName} ${group.provider}`}
                            onSelect={() => {
                              onChange(model.value);
                              setOpen(false);
                            }}
                            className="flex items-center gap-2 text-xs py-1.5 px-2 cursor-pointer"
                          >
                            <Check
                              className={cn(
                                "h-3.5 w-3.5 shrink-0",
                                value === model.value
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            <bdi
                              dir="ltr"
                              className="flex-1 truncate font-mono text-left"
                            >
                              {model.displayName}
                            </bdi>

                            <div className="flex items-center gap-1 shrink-0">
                              {tools && (
                                <Badge
                                  variant="secondary"
                                  className="text-[9px] h-4 px-1 font-medium bg-sky-500/10 text-sky-600 border border-sky-500/20"
                                  title="Tools support"
                                >
                                  <bdi dir="ltr">tools</bdi>
                                </Badge>
                              )}
                              {reasoning && (
                                <Badge
                                  variant="secondary"
                                  className="text-[9px] h-4 px-1.5 font-medium bg-violet-500/10 text-violet-600 border border-violet-500/20"
                                >
                                  <bdi dir="ltr">reasoning</bdi>
                                </Badge>
                              )}
                              {ctx && (
                                <bdi
                                  dir="ltr"
                                  className="text-[9px] font-mono text-muted-foreground/80"
                                >
                                  {ctx}
                                </bdi>
                              )}
                            </div>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] text-destructive">
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  خطا در دریافت لیست مدل‌ها؛ از پیش‌فرض سیستم استفاده می‌شود.
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRetry}
                disabled={disabled}
                className="h-6 px-2 text-[10px] gap-1 shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تلاش مجدد</span>
              </Button>
            </div>
          )}

          {!error && models.length === 0 && (
            <div className="rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="truncate">
                هیچ مدل فعالی برای این بخش یافت نشد.
              </span>
              <Link
                href="/admin/settings/models"
                className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline shrink-0"
              >
                <Settings2 className="w-3 h-3" />
                <span>تنظیمات مدل‌ها</span>
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
