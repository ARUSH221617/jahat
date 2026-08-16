"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Testimonial } from "@/types";

export const columns = [
  {
    key: "avatar",
    title: "تصویر",
    className: "w-[10%]",
    render: (testimonial: Testimonial) => (
      <Avatar>
        <AvatarImage src={testimonial.avatar} alt={testimonial.name} />
        <AvatarFallback>{testimonial.name.charAt(0)}</AvatarFallback>
      </Avatar>
    ),
  },
  {
    key: "name",
    title: "نام و نام خانوادگی",
    className: "w-[20%]",
    render: (testimonial: Testimonial) => testimonial.name,
  },
  {
    key: "role",
    title: "نقش / سمت",
    className: "w-[20%]",
    render: (testimonial: Testimonial) => testimonial.role,
  },
  {
    key: "content",
    title: "متن نظر و رضایت",
    className: "w-[40%]",
    render: (testimonial: Testimonial) => (
      <div className="max-w-md truncate" title={testimonial.content}>
        {testimonial.content}
      </div>
    ),
  },
  {
    key: "createdAt",
    title: "تاریخ ثبت",
    className: "w-[10%]",
    render: (testimonial: Testimonial) =>
      new Date(testimonial.createdAt).toLocaleDateString("fa-IR"),
  },
];
