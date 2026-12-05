"use client";

import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/admin/button";

/**
 * Error state for the exam builder pages: what broke (in plain words),
 * a tracking code for support, and a way forward.
 */
export function ExamErrorScreen({
  title,
  description,
  digest,
  onRetry,
}: {
  title: string;
  description: string;
  /** Next.js error digest, if one exists. */
  digest?: string;
  onRetry: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-5 rounded-[28px] border border-border/70 bg-card p-8 text-center shadow-xs">
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-[20px] bg-[#ff647c]/10 text-[#ff647c]"
      >
        <TriangleAlert className="size-7" />
      </span>
      <div className="space-y-2">
        <h1 className="text-lg font-black text-foreground">{title}</h1>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {digest ? (
        <p className="rounded-[14px] bg-muted/60 px-3 py-1.5 font-mono text-[10px] text-muted-foreground" dir="ltr">
          کد پیگیری: <bdi>{digest}</bdi>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={onRetry}>
          <RotateCcw className="size-4" />
          تلاش مجدد
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href="/admin/exams">بانک آزمون‌ها</Link>
        </Button>
      </div>
    </div>
  );
}
