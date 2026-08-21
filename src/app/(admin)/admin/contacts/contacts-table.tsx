"use client";

import { Contact } from "@/types";

export type ContactAdminData = Contact;

export function getContactsColumns(
  onView?: (contact: Contact) => void,
  onDelete?: (contact: Contact) => Promise<void>
) {
  return [
    {
      key: "name",
      title: "نام فرستنده",
      className: "w-[15%]",
      render: (contact: Contact) => (
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {contact.name || "-"}
        </span>
      ),
    },
    {
      key: "email",
      title: "ایمیل",
      className: "w-[15%] font-mono text-xs",
      render: (contact: Contact) => contact.email || "-",
    },
    {
      key: "phone",
      title: "شماره تماس",
      className: "w-[15%] font-mono text-xs hidden md:table-cell",
      render: (contact: Contact) => contact.phone || "-",
    },
    {
      key: "subject",
      title: "موضوع پیام",
      className: "w-[20%]",
      render: (contact: Contact) => (
        <span className="font-medium text-primary line-clamp-1">
          {contact.subject || "بدون موضوع"}
        </span>
      ),
    },
    {
      key: "message",
      title: "متن پیام",
      className: "w-[25%] hidden lg:table-cell",
      render: (contact: Contact) => (
        <span className="text-xs text-muted-foreground line-clamp-1">
          {contact.message || "-"}
        </span>
      ),
    },
    {
      key: "createdAt",
      title: "تاریخ دریافت",
      className: "w-[10%] hidden md:table-cell text-xs",
      render: (contact: Contact) =>
        new Date(contact.createdAt).toLocaleDateString("fa-IR"),
    },
  ];
}
