"use client";

import { useState, useEffect } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Testimonial } from "@/types";
import { Button } from "@/components/ui/admin/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/admin/dropdown-menu";
import { MoreHorizontal, Edit, Trash2 } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/admin/avatar";

interface TestimonialsTableProps {
  title: string;
  columns: any[];
  fetchData: () => Promise<Testimonial[]>;
  onAdd?: () => void;
  onEdit?: (testimonial: Testimonial) => void;
  onDelete?: (testimonial: Testimonial) => void;
  addButtonLabel?: string;
  searchPlaceholder?: string;
}

export const columns = [
  {
    key: "avatar",
    title: "Avatar",
    className: "hidden md:table-cell",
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
    render: (testimonial: Testimonial) => testimonial.name,
  },
  {
    key: "role",
    title: "Role",
    render: (testimonial: Testimonial) => testimonial.role,
  },
  {
    key: "content",
    title: "Content",
    className: "hidden md:table-cell",
    render: (testimonial: Testimonial) => (
      <div className="max-w-md truncate" title={testimonial.content}>
        {testimonial.content.length > 50
          ? testimonial.content.substring(0, 50) + "..."
          : testimonial.content}
      </div>
    ),
  },
  {
    key: "createdAt",
    title: "Date",
    className: "hidden md:table-cell",
    render: (testimonial: Testimonial) =>
      new Date(testimonial.createdAt).toLocaleDateString(),
  },
];

export function getTestimonialsColumns() {
  return columns;
}

export default function TestimonialsTable({
  title,
  columns: propColumns,
  fetchData,
  onAdd,
  onEdit,
  onDelete,
  addButtonLabel,
  searchPlaceholder,
}: TestimonialsTableProps) {
  const [data, setData] = useState<Testimonial[]>([]);

  useEffect(() => {
    fetchData().then(setData);
  }, [fetchData]);

  const tableColumns =
    onDelete || onEdit
      ? [
          ...propColumns,
          {
            key: "actions",
            title: "Actions",
            render: (testimonial: Testimonial) => {
              return (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {onEdit && (
                      <DropdownMenuItem onClick={() => onEdit(testimonial)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                    )}
                    {onDelete && (
                      <DropdownMenuItem
                        onClick={() => onDelete(testimonial)}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            },
          },
        ]
      : propColumns;

  return (
    <DataTable
      title={title}
      columns={tableColumns as any}
      fetchData={async (params) => {
        const res = await fetchData();
        return { data: res, pagination: { page: 1, limit: res.length, totalCount: res.length, totalPages: 1 } };
      }}
      searchPlaceholder={searchPlaceholder}
      onAdd={onAdd}
      addButtonLabel={addButtonLabel}
    />
  );
}
