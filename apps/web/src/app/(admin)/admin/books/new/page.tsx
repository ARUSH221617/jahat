"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { bookFields, bookIcon } from "../fields";

export default function NewBookPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="کتاب الکترونیکی"
        icon={bookIcon}
        fields={bookFields}
        initialData={null}
        apiEndpoint="/api/admin/books"
        onSuccess={() => router.push("/admin/books")}
        onCancel={() => router.push("/admin/books")}
      />
    </div>
  );
}
