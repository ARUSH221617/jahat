"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/admin/avatar";
import { Badge } from "@/components/ui/admin/badge";
import { Testimonial } from "@/types";
import { Check, X, Clock, Sparkles } from "lucide-react";

export const getColumns = (
  onStatusChange?: (item: Testimonial, newStatus: "APPROVED" | "REJECTED" | "PENDING") => void
) => [
  {
    key: "avatar",
    title: "تصویر",
    className: "w-[8%]",
    render: (testimonial: Testimonial) => (
      <Avatar className="h-9 w-9">
        <AvatarImage src={testimonial.avatar} alt={testimonial.name} />
        <AvatarFallback>{testimonial.name?.charAt(0) || "U"}</AvatarFallback>
      </Avatar>
    ),
  },
  {
    key: "name",
    title: "کاربر / نویسنده",
    className: "w-[18%]",
    render: (testimonial: Testimonial) => (
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold text-xs text-foreground">{testimonial.name}</span>
          {testimonial.showOnLanding && (
            <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-700 font-medium bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.2 rounded border border-amber-200">
              <Sparkles className="h-2.5 w-2.5" />
              صفحه اصلی
            </span>
          )}
        </div>
        <span className="text-[10px] text-muted-foreground">{testimonial.role}</span>
      </div>
    ),
  },
  {
    key: "content",
    title: "متن نظر و دیدگاه",
    className: "w-[40%]",
    render: (testimonial: Testimonial) => (
      <div className="max-w-md truncate text-xs" title={testimonial.content}>
        {testimonial.content}
      </div>
    ),
  },
  {
    key: "status",
    title: "وضعیت تایید",
    className: "w-[18%]",
    render: (testimonial: Testimonial) => {
      const status = testimonial.status || "APPROVED";
      return (
        <div className="flex items-center gap-1.5">
          {status === "APPROVED" && (
            <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 gap-1 text-[11px]">
              <Check className="h-3 w-3" />
              تایید شده
            </Badge>
          )}
          {status === "PENDING" && (
            <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 gap-1 text-[11px]">
              <Clock className="h-3 w-3" />
              در انتظار بررسی
            </Badge>
          )}
          {status === "REJECTED" && (
            <Badge variant="secondary" className="bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300 gap-1 text-[11px]">
              <X className="h-3 w-3" />
              رد شده
            </Badge>
          )}
          {onStatusChange && (
            <div className="flex items-center gap-1 mr-1">
              {status !== "APPROVED" && (
                <button
                  type="button"
                  title="تایید دیدگاه"
                  onClick={() => onStatusChange(testimonial, "APPROVED")}
                  className="p-1 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded transition-colors"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              )}
              {status !== "REJECTED" && (
                <button
                  type="button"
                  title="رد دیدگاه"
                  onClick={() => onStatusChange(testimonial, "REJECTED")}
                  className="p-1 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/40 rounded transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      );
    },
  },
  {
    key: "createdAt",
    title: "تاریخ ثبت",
    className: "w-[12%]",
    render: (testimonial: Testimonial) => (
      <span className="text-xs text-muted-foreground">
        {new Date(testimonial.createdAt).toLocaleDateString("fa-IR")}
      </span>
    ),
  },
];

export const columns = getColumns();
