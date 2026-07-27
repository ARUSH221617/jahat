"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { blogFields, blogIcon } from "../../fields";
import { toast } from "sonner";

interface EditBlogPostPageProps {
  params: Promise<{ id: string }>;
}

export default function EditBlogPostPage({ params }: EditBlogPostPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const response = await fetch(`/api/admin/blog/${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch blog post details");
        }
        const data = await response.json();
        if (data.tags && Array.isArray(data.tags)) {
          data.tags = data.tags.map((t: any) => t.name).join(", ");
        }
        setPost(data);
      } catch (error) {
        console.error("Error fetching blog post:", error);
        toast.error("Failed to load blog post details");
        router.push("/admin/blog");
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground">
        Loading blog post details...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="Blog Post"
        icon={blogIcon}
        fields={blogFields}
        initialData={post}
        apiEndpoint="/api/admin/blog"
        appendIdToUrl={true}
        onSuccess={() => router.push("/admin/blog")}
        onCancel={() => router.push("/admin/blog")}
      />
    </div>
  );
}
