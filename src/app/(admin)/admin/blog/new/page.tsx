"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { blogFields, blogIcon } from "../../fields";
import { BlogFormSeoPanel } from "../../components/blog-form-seo-panel";

export default function NewBlogPostPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<Record<string, any>>({});

  const handleUpdateField = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
      <div className="flex-1 overflow-y-auto bg-white p-6">
        <DynamicForm
          title="Blog Post"
          icon={blogIcon}
          fields={blogFields}
          initialData={null}
          apiEndpoint="/api/admin/blog"
          onSuccess={() => router.push("/admin/blog")}
          onCancel={() => router.push("/admin/blog")}
          onFormDataChange={handleUpdateField}
        />
      </div>
      <BlogFormSeoPanel formData={formData} onUpdateField={handleUpdateField} />
    </div>
  );
}
