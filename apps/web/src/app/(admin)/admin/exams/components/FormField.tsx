"use client";

import * as React from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/admin/label";

/**
 * Label, control and message for one field. Generates a stable `id`
 * and wires `aria-describedby` so a screen reader announces the hint
 * or the error with the control. Pass the id to the control.
 *
 * The control itself is a render prop so this stays independent of
 * whether the field is an input, a select or a custom picker.
 */
export function FormField({
  label,
  hint,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  /** Persistent helper text shown under the control. */
  hint?: string;
  /** Validation message. Replaces the hint when present. */
  error?: string;
  optional?: boolean;
  className?: string;
  /** Receives the generated id and the ids of the described elements. */
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const describedBy = error
    ? errorId
    : hint
      ? hintId
      : undefined;

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id} id={id} className="text-xs font-bold text-foreground">
        {label}
        {optional ? (
          <span className="font-normal text-muted-foreground">(اختیاری)</span>
        ) : null}
      </Label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {error ? (
        <p id={errorId} className="text-[11px] font-medium text-[#ff647c]">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[11px] leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
