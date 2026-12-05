"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, FileQuestion, MonitorPlay } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/admin/button";
import { toFaNumber } from "./exam-form.utils";
import { ink, surface } from "./form-tokens";
import type { ExamFormApi } from "./use-exam-form";

/**
 * Page header: breadcrumb, title and the save actions on desktop. On
 * mobile the actions move to a fixed bottom bar so saving and the
 * exam's status stay reachable while scrolling a long question bank.
 */
export function ExamHeader({
  form,
  isEditing,
  examTitle,
  isSaving,
  onAttemptLeave,
}: {
  form: ExamFormApi;
  isEditing: boolean;
  examTitle?: string;
  isSaving: boolean;
  /** Called when a navigation that would discard changes is requested. */
  onAttemptLeave: () => void;
}) {
  const { values, totals, videoTotals, isDirty, warnings, hasErrors } = form;
  const isVideo = values.type === "IN_VIDEO";
  const headingId = "exam-form-heading";

  return (
    <>
      <header className="space-y-4">
        <nav aria-label="مسیر" className="flex items-center gap-1.5 text-xs">
          {isDirty ? (
            <button
              type="button"
              onClick={onAttemptLeave}
              className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[#0381fe] focus-visible:ring-2 focus-visible:ring-[#0381fe]/40 outline-none rounded-md"
            >
              بانک آزمون‌ها
              <ChevronLeft className="size-3.5" aria-hidden="true" />
            </button>
          ) : (
            <Link
              href="/admin/exams"
              className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[#0381fe]"
            >
              بانک آزمون‌ها
              <ChevronLeft className="size-3.5" aria-hidden="true" />
            </Link>
          )}
          <span className="font-bold text-foreground">
            {isEditing ? "ویرایش آزمون" : isVideo ? "آزمونک‌های ویدیویی جدید" : "آزمون جدید"}
          </span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1
            id={headingId}
            className="flex items-center gap-3 text-2xl font-black tracking-tight text-foreground"
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-12 items-center justify-center rounded-[18px]",
                isVideo ? "bg-[#f3ebff] text-[#7122fa]" : "bg-[#e8f2ff] text-[#0381fe]",
              )}
            >
              {isVideo ? <MonitorPlay className="size-6" /> : <FileQuestion className="size-6" />}
            </span>
            {isEditing
              ? `ویرایش آزمون: ${examTitle || "بدون عنوان"}`
              : isVideo
                ? "آزمونک‌های ویدیویی جدید"
                : "طراحی آزمون جدید"}
          </h1>

          {/* Desktop actions; on mobile the bottom bar carries them. */}
          <div className="hidden items-center gap-3 lg:flex">
            <Button type="button" variant="outline" onClick={onAttemptLeave}>
              انصراف
            </Button>
            <Button type="submit" loading={isSaving} loadingText="در حال ذخیره…">
              {isEditing ? "ذخیره تغییرات" : isVideo ? "افزودن آزمونک‌ها" : "ساخت آزمون"}
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <StatusLine form={form} className="min-w-0 flex-1" />
          <Button
            type="submit"
            loading={isSaving}
            loadingText="در حال ذخیره…"
          >
            {isEditing ? "ذخیره" : isVideo ? "افزودن" : "ساخت آزمون"}
          </Button>
        </div>
      </div>
      {/* Spacer so fixed bar never covers the rail's last field. */}
      <div className="h-20 lg:hidden" aria-hidden="true" />

      <span className="sr-only">
        {hasErrors
          ? "فرم آزمون خطا دارد"
          : warnings.length > 0
            ? "فرم آزمون هشدار دارد"
            : "فرم آزمون آماده است"}
      </span>
    </>
  );
}

/** One-line status: what stands between the author and a sound assessment. */
function StatusLine({ form, className }: { form: ExamFormApi; className?: string }) {
  const { values, totals, videoTotals, warnings, hasErrors } = form;
  const text = hasErrors
    ? "خطاهای فرم را برطرف کنید"
    : warnings.length > 0
      ? warnings[0]
      : values.type === "IN_VIDEO"
        ? `${toFaNumber(videoTotals.checkpointCount)} آزمونک · ${toFaNumber(videoTotals.totalXp)} امتیاز`
        : `${toFaNumber(totals.questionCount)} سوال · ${toFaNumber(totals.maxScore)} نمره · ${toFaNumber(totals.totalDamage)} ضربه`;

  return (
    <p
      aria-live="polite"
      className={cn(
        "truncate rounded-[16px] px-3 py-2 text-[11px] font-medium",
        className,
        hasErrors
          ? cn(surface.warning, ink.warning)
          : warnings.length > 0
            ? cn(surface.warning, ink.warning)
            : cn(surface.success, ink.success),
      )}
    >
      {text}
    </p>
  );
}
