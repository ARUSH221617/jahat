"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Testimonial } from "@/types";

export const columns = [
  {
    key: "avatar",
    title: "Avatar",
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
    title: "Name",
    className: "w-[20%]",
    render: (testimonial: Testimonial) => testimonial.name,
  },
  {
    key: "role",
    title: "Role",
    className: "w-[20%]",
    render: (testimonial: Testimonial) => testimonial.role,
  },
  {
    key: "content",
    title: "Content",
    className: "w-[40%]",
    render: (testimonial: Testimonial) => (
      <div className="max-w-md truncate" title={testimonial.content}>
        {testimonial.content}
      </div>
    ),
  },
  {
    key: "createdAt",
    title: "Date",
    className: "w-[10%]",
    render: (testimonial: Testimonial) =>
      new Date(testimonial.createdAt).toLocaleDateString(),
  },
];
