"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { blogFields, blogIcon } from "../fields";

export default function NewBlogPostPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="Blog Post"
        icon={blogIcon}
        fields={blogFields}
        initialData={null}
        apiEndpoint="/api/admin/blog"
        onSuccess={() => router.push("/admin/blog")}
        onCancel={() => router.push("/admin/blog")}
      />
    </div>
  );
}
