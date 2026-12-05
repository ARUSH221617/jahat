"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * One numbered-looking block of the builder: an icon chip, a title, a
 * one-line description, and the fields. Sections are not numbered
 * because the author may fill them in any order.
 */
export function FormSection({
  icon,
  title,
  description,
  actions,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  /** Optional controls shown at the end of the heading row. */
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[28px] border border-border/70 bg-card p-5 sm:p-7 shadow-xs scroll-mt-24",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div className="flex min-w-0 items-start gap-3.5">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-[18px] bg-[#e8f2ff] text-[#0381fe] [&_svg]:size-5"
          >
            {icon}
          </span>
          <div className="min-w-0 space-y-1 pt-0.5">
            <h2 className="text-base font-bold leading-tight text-foreground">
              {title}
            </h2>
            {description ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {children}
    </section>
  );
}
