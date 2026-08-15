"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { contentCategoryFields, contentCategoryIcon } from "../fields";

export default function NewContentCategoryPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="Content Category"
        icon={contentCategoryIcon}
        fields={contentCategoryFields}
        initialData={null}
        apiEndpoint="/api/admin/content-categories"
        onSuccess={() => router.push("/admin/content-categories")}
        onCancel={() => router.push("/admin/content-categories")}
      />
    </div>
  );
}
