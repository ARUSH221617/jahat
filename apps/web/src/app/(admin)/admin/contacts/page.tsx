"use client";

import { useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/admin/dialog";
import { getContactsColumns, ContactAdminData } from "./contacts-table";

export default function AdminContactsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [viewingContact, setViewingContact] = useState<ContactAdminData | null>(null);

  const fetchContacts = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/contacts?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`
    );
    if (!response.ok) {
      throw new Error("خطا در دریافت پیام‌های تماس");
    }
    const data = await response.json();
    return {
      data: data.contacts,
      pagination: data.pagination,
    };
  };

  const handleViewContact = (contact: ContactAdminData) => {
    setViewingContact(contact);
  };

  const handleDeleteContact = async (contact: ContactAdminData) => {
    try {
      const response = await fetch(`/api/admin/contacts?id=${contact.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("پیام تماس با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف پیام تماس");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting contact:", error);
      toast.error("خطا در حذف پیام تماس");
      return Promise.reject();
    }
  };

  const columns = getContactsColumns(handleViewContact, handleDeleteContact);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <DataTable
        key={refreshTrigger}
        title="پیام‌های تماس با ما"
        columns={columns}
        fetchData={fetchContacts}
        onView={handleViewContact}
        onDelete={handleDeleteContact}
        searchPlaceholder="جستجو بر اساس نام، ایمیل یا متن پیام..."
      />

      {/* View Contact Dialog */}
      <Dialog
        open={!!viewingContact}
        onOpenChange={(open) => !open && setViewingContact(null)}
      >
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              جزئیات پیام تماس
            </DialogTitle>
          </DialogHeader>
          {viewingContact && (
            <div className="space-y-3.5 text-xs">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">فرستنده:</span>
                <span className="font-semibold">{viewingContact.name}</span>
              </div>
              {viewingContact.email && (
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">ایمیل:</span>
                  <span className="font-mono text-primary">{viewingContact.email}</span>
                </div>
              )}
              {viewingContact.phone && (
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">شماره تماس:</span>
                  <span className="font-mono">{viewingContact.phone}</span>
                </div>
              )}
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">موضوع:</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {viewingContact.subject || "بدون موضوع"}
                </span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">تاریخ ثبت:</span>
                <span>
                  {new Date(viewingContact.createdAt).toLocaleString("fa-IR")}
                </span>
              </div>
              <div className="space-y-1.5 pt-1">
                <span className="text-muted-foreground block">متن کامل پیام:</span>
                <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border leading-relaxed whitespace-pre-wrap">
                  {viewingContact.message}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
