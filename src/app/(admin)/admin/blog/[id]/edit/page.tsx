"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { blogFields, blogIcon } from "../../fields";
import { BlogFormSeoPanel } from "../../components/blog-form-seo-panel";
import { Loader2 } from "lucide-react";

export default function EditBlogPostPage(props: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [postId, setPostId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [initialData, setInitialData] = useState<any>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});

  useEffect(() => {
    async function loadPost() {
      const { id } = await props.params;
      setPostId(id);
      
      try {
        const response = await fetch(`/api/admin/blog/${id}`);
        if (!response.ok) throw new Error("Failed to load post");
        const data = await response.json();
        
        setInitialData(data);
        setFormData({
          title: data.title || "",
          slug: data.slug || "",
          excerpt: data.excerpt || "",
          content: data.content || "",
          featuredImage: data.featuredImage || "",
          metaTitle: data.metaTitle || "",
          metaDescription: data.metaDescription || "",
        });
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    
    loadPost();
  }, [props.params]);

  const handleUpdateField = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
      <div className="flex-1 overflow-y-auto bg-white p-6">
        <DynamicForm
          title="Blog Post"
          icon={blogIcon}
          fields={blogFields}
          initialData={initialData}
          apiEndpoint={`/api/admin/blog/${postId}`}
          method="PUT"
          onSuccess={() => router.push("/admin/blog")}
          onCancel={() => router.push("/admin/blog")}
          onFormDataChange={handleUpdateField}
        />
      </div>
      <BlogFormSeoPanel formData={formData} onUpdateField={handleUpdateField} />
    </div>
  );
}
