"use client";

import type { ToolUIPart } from "ai";
import {
  CheckCircleIcon,
  ChevronDownIcon,
  CircleIcon,
  ClockIcon,
  WrenchIcon,
  XCircleIcon,
} from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { CodeBlock } from "./code-block";

export const TOOL_NAMES_FA: Record<string, string> = {
  getWeather: "دریافت وضعیت آب و هوا",
  createDocument: "ایجاد سند جدید",
  updateDocument: "ویرایش سند",
  requestSuggestions: "پیشنهادات متنی",
  generateSvg: "تولید وکتور و نماد گرافیکی (SVG)",
  generateChart: "رسم نمودار و دیاگرام (Mermaid)",
  readUsers: "مشاهده کاربران",
  createUser: "ایجاد کاربر جدید",
  updateUser: "ویرایش مشخصات کاربر",
  readCourses: "مشاهده دوره‌های آموزشی",
  createCourse: "ایجاد دوره آموزشی جدید",
  updateCourse: "ویرایش دوره آموزشی",
  readPosts: "مشاهده مقالات وبلاگ",
  createPost: "ایجاد مقاله جدید",
  updatePost: "ویرایش مقاله وبلاگ",
  readTestimonials: "مشاهده نظرات کاربران",
  createTestimonial: "ایجاد نظر جدید",
  readContacts: "مشاهده پیام‌های تماس",
  readSettings: "مشاهده تنظیمات سیستم",
  updateSetting: "ویرایش تنظیمات سیستم",
  // Backup & Disaster Recovery
  readBackupTelemetry: "مشاهده وضعیت زنده سلامت پشتیبان‌گیری",
  readBackups: "مشاهده تاریخچه نسخه‌های پشتیبان",
  readBackupTables: "مشاهده جداول و متادیتای پشتیبان‌گیری",
  triggerBackup: "ایجاد نسخه پشتیبان جدید پایگاه‌داده",
  runCustomBackupCheck: "اجرای بررسی پیشرفته و پشتیبان سفارشی",
  runDrDrill: "اجرای مانور تست تاب‌آوری و بازیابی (DR Drill)",
};

export const MUTATING_ADMIN_TOOLS = new Set([
  "createUser",
  "updateUser",
  "createCourse",
  "updateCourse",
  "createPost",
  "updatePost",
  "updateSetting",
  "createTestimonial",
  "triggerBackup",
  "runCustomBackupCheck",
  "runDrDrill",
]);

export type ToolProps = ComponentProps<typeof Collapsible>;

export const Tool = ({ className, ...props }: ToolProps) => (
  <Collapsible
    className={cn("not-prose mb-4 w-full rounded-md border", className)}
    {...props}
  />
);

export type ToolHeaderProps = {
  type: ToolUIPart["type"];
  state: ToolUIPart["state"];
  className?: string;
  isError?: boolean;
};

const getStatusBadge = (status: ToolUIPart["state"], isError?: boolean) => {
  if (isError || status === "output-error") {
    return (
      <Badge
        className="flex items-center gap-1 rounded-full text-xs border-destructive/30 bg-destructive/10 text-destructive"
        variant="outline"
      >
        <XCircleIcon className="size-4 text-destructive" />
        <span>خطا</span>
      </Badge>
    );
  }

  const labels = {
    "input-streaming": "در انتظار",
    "input-available": "در حال پردازش",
    "output-available": "تکمیل شد",
    "output-error": "خطا",
  } as const;

  const icons = {
    "input-streaming": <CircleIcon className="size-4" />,
    "input-available": <ClockIcon className="size-4 animate-pulse" />,
    "output-available": <CheckCircleIcon className="size-4 text-green-600" />,
    "output-error": <XCircleIcon className="size-4 text-red-600" />,
  } as const;

  return (
    <Badge
      className="flex items-center gap-1 rounded-full text-xs"
      variant="secondary"
    >
      {icons[status]}
      <span>{labels[status]}</span>
    </Badge>
  );
};

export const ToolHeader = ({
  className,
  type,
  state,
  isError,
  ...props
}: ToolHeaderProps) => {
  const rawName = type.replace(/^tool-/, "");
  const faName = TOOL_NAMES_FA[rawName];

  return (
    <CollapsibleTrigger
      className={cn(
        "flex w-full min-w-0 items-center justify-between gap-2 p-3 text-start",
        className
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <WrenchIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium text-sm">
          {faName ? `${faName} (${rawName})` : type}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {getStatusBadge(state, isError)}
        <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </div>
    </CollapsibleTrigger>
  );
};

export type ToolContentProps = ComponentProps<typeof CollapsibleContent>;

export const ToolContent = ({ className, ...props }: ToolContentProps) => (
  <CollapsibleContent
    className={cn(
      "data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2 text-popover-foreground outline-hidden data-[state=closed]:animate-out data-[state=open]:animate-in",
      className
    )}
    {...props}
  />
);

export type ToolInputProps = ComponentProps<"div"> & {
  input: ToolUIPart["input"];
};

export const ToolInput = ({ className, input, ...props }: ToolInputProps) => (
  <div className={cn("space-y-2 overflow-hidden p-4", className)} {...props}>
    <h4 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
      پارامترهای ورودی (Parameters)
    </h4>
    <div className="rounded-md bg-muted/50">
      <CodeBlock code={JSON.stringify(input, null, 2)} language="json" />
    </div>
  </div>
);

export type ToolOutputProps = ComponentProps<"div"> & {
  output: ReactNode;
  errorText: ToolUIPart["errorText"];
};

export const ToolOutput = ({
  className,
  output,
  errorText,
  ...props
}: ToolOutputProps) => {
  if (!(output || errorText)) {
    return null;
  }

  return (
    <div className={cn("space-y-2 p-4", className)} {...props}>
      <h4 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {errorText ? "خطا (Error)" : "خروجی عملیات (Result)"}
      </h4>
      <div
        className={cn(
          "overflow-x-auto rounded-md text-xs [&_table]:w-full",
          errorText
            ? "bg-destructive/10 text-destructive p-3"
            : "bg-muted/50 text-foreground"
        )}
      >
        {errorText && <div>{errorText}</div>}
        {output && <div>{output}</div>}
      </div>
    </div>
  );
};
