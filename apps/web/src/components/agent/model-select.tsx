"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { ChevronsUpDown, Check, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ModelCapabilities, ModelOption } from "@/lib/ai/model-discovery";

export function isReasoningModel(_value?: string, caps?: ModelCapabilities): boolean {
  return Boolean(caps?.reasoning);
}

export function isImageModel(_value?: string, caps?: ModelCapabilities): boolean {
  return Boolean(caps?.imageOutput);
}

export function isSearchModel(_value?: string, caps?: ModelCapabilities): boolean {
  return Boolean(caps?.webSearch ?? caps?.search);
}

export function isFetchModel(_value?: string, caps?: ModelCapabilities): boolean {
  return Boolean(caps?.webFetch);
}

export function formatContextWindow(tokens?: number): string | null {
  if (!tokens) return null;
  if (tokens >= 1_000_000)
    return `${(tokens / 1_000_000).toFixed(tokens % 1_000_000 === 0 ? 0 : 1)}M ctx`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}k ctx`;
  return `${tokens} ctx`;
}

// Flat model list → grouped by provider
export interface GroupedModel {
  provider: string;
  models: (ModelOption & { displayName: string })[];
}

export function groupModels(flat: ModelOption[]): GroupedModel[] {
  const map = new Map<string, (ModelOption & { displayName: string })[]>();

  for (const item of flat) {
    const slashIdx = item.label.indexOf(" / ");
    let provider: string;
    let displayName: string;

    if (slashIdx !== -1) {
      provider = item.label.slice(0, slashIdx).trim();
      displayName = item.label.slice(slashIdx + 3).trim();
    } else {
      const valueSlash = item.value.indexOf("/");
      if (valueSlash !== -1) {
        provider = item.value.slice(0, valueSlash);
        displayName = item.value.slice(valueSlash + 1);
      } else {
        provider = item.provider || "Other";
        displayName = item.label;
      }
    }

    if (!map.has(provider)) map.set(provider, []);
    map.get(provider)!.push({ ...item, displayName });
  }

  return Array.from(map.entries()).map(([provider, models]) => ({
    provider,
    models,
  }));
}

export interface ModelSelectProps {
  groups: GroupedModel[];
  value: string;
  onChange: (value: string, caps?: ModelCapabilities) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function ModelSelect({
  groups,
  value,
  onChange,
  placeholder = "انتخاب مدل...",
  disabled,
  className,
}: ModelSelectProps) {
  const [open, setOpen] = React.useState(false);

  const selectedModel = React.useMemo(() => {
    for (const group of groups) {
      const found = group.models.find((m) => m.value === value);
      if (found) return found;
    }
    return null;
  }, [groups, value]);

  const ctxFormatted = selectedModel?.capabilities?.contextWindow
    ? formatContextWindow(selectedModel.capabilities.contextWindow)
    : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between h-9 px-3 text-xs font-normal border-border/60 gap-2",
            !selectedModel && !value && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate flex-1 text-left font-mono">
            {selectedModel ? selectedModel.displayName : value || placeholder}
          </span>

          {/* Context window & capabilities indicators on trigger */}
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
                  {ctxFormatted}
                </Badge>
              )}
            </div>
          )}

          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50 ml-1" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0 min-w-72"
        align="start"
      >
        <Command>
          <CommandInput placeholder="جستجوی مدل‌ها…" className="h-8 text-xs" />
          <CommandList className="max-h-64">
            <CommandEmpty className="py-4 text-xs text-center text-muted-foreground">
              مدلی یافت نشد.
            </CommandEmpty>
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
                      key={model.value}
                      value={`${model.value} ${model.displayName} ${group.provider}`}
                      onSelect={() => {
                        const nextVal = model.value === value ? "" : model.value;
                        onChange(nextVal, model.capabilities);
                        setOpen(false);
                      }}
                      className="flex items-center gap-2 text-xs py-1.5 px-2 cursor-pointer"
                    >
                      <Check
                        className={cn(
                          "h-3.5 w-3.5 shrink-0",
                          value === model.value ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span className="flex-1 truncate font-mono text-left">
                        {model.displayName}
                      </span>

                      {/* Capabilities badges */}
                      <div className="flex items-center gap-1 shrink-0">
                        {tools && (
                          <Badge
                            variant="secondary"
                            className="text-[9px] h-4 px-1 font-medium bg-sky-500/10 text-sky-600 border border-sky-500/20"
                            title="Tools support"
                          >
                            tools
                          </Badge>
                        )}
                        {reasoning && (
                          <Badge
                            variant="secondary"
                            className="text-[9px] h-4 px-1.5 font-medium bg-violet-500/10 text-violet-600 border border-violet-500/20"
                          >
                            reasoning
                          </Badge>
                        )}
                        {ctx && (
                          <span className="text-[9px] font-mono text-muted-foreground/80">
                            {ctx}
                          </span>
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
  );
}

