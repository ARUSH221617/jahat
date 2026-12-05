"use client";

import * as React from "react";
import { useId } from "react";
import { defaultFilter } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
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
import type { CourseOption } from "./exam-form.types";

/**
 * Searchable course picker. The exam form loads every course, which is
 * far too many for a native select, so this filters as the author types.
 */
export function CoursePicker({
  id,
  courses,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  courses: CourseOption[];
  value: string;
  onChange: (courseId: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const listId = useId();
  const selected = courses.find((c) => c.id === value);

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
            {selected ? selected.title : "دوره را انتخاب کنید"}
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
          <CommandInput placeholder="جستجوی دوره…" />
          <CommandList id={listId} className="max-h-64">
            <CommandEmpty>
              {courses.length === 0
                ? "هنوز دوره‌ای ثبت نشده است"
                : "دوره‌ای با این نام پیدا نشد"}
            </CommandEmpty>
            <CommandGroup>
              {courses.map((course) => (
                <CommandItem
                  key={course.id}
                  value={course.id}
                  keywords={[course.title]}
                  onSelect={() => {
                    onChange(course.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "size-4 shrink-0 text-[#0381fe]",
                      value === course.id ? "opacity-100" : "opacity-0",
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{course.title}</span>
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
