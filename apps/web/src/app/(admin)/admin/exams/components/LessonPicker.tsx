"use client";

import * as React from "react";
import { useId } from "react";
import { defaultFilter } from "cmdk";
import { Check, ChevronsUpDown, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/admin/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/admin/command";
import type { LessonOption } from "./exam-form.types";
import { toFaNumber } from "./exam-form.utils";

/**
 * Searchable lesson picker for in-video checkpoints. A course can hold
 * dozens of lessons, so this filters as the author types.
 */
export function LessonPicker({
  id,
  lessons,
  value,
  onChange,
  invalid,
  describedBy,
  /** Shown when the list is empty: differs before/after a course is picked. */
  emptyHint,
}: {
  id: string;
  lessons: LessonOption[];
  value: string;
  onChange: (lessonId: string) => void;
  invalid?: boolean;
  describedBy?: string;
  emptyHint: string;
}) {
  const [open, setOpen] = React.useState(false);
  const listId = useId();
  const selected = lessons.find((l) => l.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-[20px] border border-border/70 bg-muted/30 px-4 text-xs font-medium shadow-xs transition-all outline-none focus:border-[#0381fe] focus:ring-2 focus:ring-[#0381fe]/20 aria-invalid:border-[#ff647c] aria-invalid:ring-2 aria-invalid:ring-[#ff647c]/20 cursor-pointer",
            !selected && "text-muted-foreground",
          )}
        >
          <span className="truncate">
            {selected ? selected.title : "درس را انتخاب کنید"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[var(--radix-popover-trigger-width)] p-0"
      >
        <Command filter={persianFilter}>
          <CommandInput placeholder="جستجوی درس…" />
          <CommandList id={listId} className="max-h-64">
            <CommandEmpty>{emptyHint}</CommandEmpty>
            <CommandGroup>
              {lessons.map((lesson) => (
                <CommandItem
                  key={lesson.id}
                  value={lesson.id}
                  keywords={[lesson.title]}
                  onSelect={() => {
                    onChange(lesson.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "size-4 shrink-0 text-[#0381fe]",
                      value === lesson.id ? "opacity-100" : "opacity-0",
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
                  {lesson.durationMin ? (
                    <span className="flex shrink-0 items-center gap-1 text-[10px] tabular-nums text-muted-foreground">
                      <PlayCircle className="size-3.5" aria-hidden="true" />
                      {toFaNumber(lesson.durationMin)} دقیقه
                    </span>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * cmdk's ranking, with Persian and Arabic "ی" and "ک" treated as the
 * same letter and diacritics ignored, so typing either form matches.
 */
function persianFilter(value: string, search: string, keywords?: string[]): number {
  return defaultFilter(
    foldPersian(value),
    foldPersian(search),
    keywords?.map(foldPersian),
  );
}

function foldPersian(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک")
    .replaceAll("\u200c", "")
    .replace(/[\u064b-\u0652]/g, "");
}
