"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { BlogFormSeoPanel } from "./blog-form-seo-panel";

interface Category {
  id: string;
  name: string;
}

interface Tag {
  id: string;
  name: string;
}

interface PostData {
  id?: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  featuredImage: string | null;
  published: boolean;
  publishedAt: Date | null;
  metaTitle: string | null;
  metaDescription: string | null;
  authorId: string;
  categoryIds: string[];
  tags: string[];
  categories?: Category[];
}

interface BlogFormProps {
  initialData?: PostData | null;
  isNew?: boolean;
}

export function BlogForm({ initialData = null, isNew = false }: BlogFormProps) {
  const router = useRouter();
  const params = useParams();
  const [postId, setPostId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    featuredImage: "",
    published: false,
    metaTitle: "",
    metaDescription: "",
    categoryIds: [] as string[],
    tags: "",
  });

  // Get post ID from URL params if in edit mode
  useEffect(() => {
    if (!isNew && params?.id) {
      setPostId(params.id as string);
    }
  }, [params, isNew]);

  // Load post data for edit mode
  useEffect(() => {
    async function loadPost() {
      if (!isNew && postId) {
        try {
          const response = await fetch(`/api/admin/blog/${postId}`);
          if (!response.ok) throw new Error("Failed to load post");
          const data = await response.json();
          
          setFormData({
            title: data.title || "",
            slug: data.slug || "",
            excerpt: data.excerpt || "",
            content: data.content || "",
            featuredImage: data.featuredImage || "",
            published: data.published || false,
            metaTitle: data.metaTitle || "",
            metaDescription: data.metaDescription || "",
            categoryIds: data.categories?.map((c: Category) => c.id) || [],
            tags: data.tags?.map((t: Tag) => t.name).join(", ") || "",
          });
        } catch (error) {
          toast.error("Failed to load blog post");
          console.error(error);
        } finally {
          setLoading(false);
        }
      } else if (isNew) {
        setLoading(false);
      }
    }
    
    loadPost();
  }, [postId, isNew]);

  const updateField = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Auto-generate slug from title
  useEffect(() => {
    if (formData.title && (!formData.slug || isNew)) {
      const autoSlug = formData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      if (!formData.slug || formData.slug === "") {
        setFormData((prev) => ({ ...prev, slug: autoSlug }));
      }
    }
  }, [formData.title, isNew]);

  const handleSave = async () => {
    try {
      setSaving(true);
      
      const submitData = {
        ...formData,
        categoryIds: Array.isArray(formData.categoryIds) ? formData.categoryIds : [],
        tags: typeof formData.tags === "string" 
          ? formData.tags.split(",").map((t: string) => t.trim()).filter(Boolean) 
          : [],
      };

      const url = isNew 
        ? "/api/admin/blog" 
        : `/api/admin/blog/${postId}`;
      
      const method = isNew ? "POST" : "PUT";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });

      if (!response.ok) throw new Error("Failed to save");
      
      toast.success(isNew ? "Blog post created successfully" : "Blog post updated successfully");
      router.push("/admin/blog");
    } catch (error) {
      toast.error("Failed to save blog post");
      console.error(error);
    } finally {
      setSaving(false);
    }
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
      {/* LEFT: Editor Panel */}
      <div className="flex-1 border-r overflow-y-auto bg-white p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">{isNew ? "Create New Blog Post" : "Edit Blog Post"}</h1>
          <div className="space-x-2">
            <Button variant="outline" onClick={() => router.push("/admin/blog")}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isNew ? "Create Post" : "Save Changes"}
            </Button>
          </div>
        </div>

        {/* Form Fields - WordPress-like Layout */}
        <div className="space-y-6 max-w-3xl">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium mb-2">Title</label>
            <Input
              value={formData.title}
              onChange={(e) => updateField("title", e.target.value)}
              className="text-lg font-semibold"
              placeholder="Enter post title"
            />
          </div>

          {/* Slug */}
          <div>
            <label className="block text-sm font-medium mb-2">Slug (URL)</label>
            <Input
              value={formData.slug}
              onChange={(e) => updateField("slug", e.target.value)}
              placeholder="auto-generated-from-title"
            />
          </div>

          {/* Featured Image */}
          <div>
            <label className="block text-sm font-medium mb-2">Featured Image</label>
            <Input
              value={formData.featuredImage || ""}
              onChange={(e) => updateField("featuredImage", e.target.value)}
              placeholder="https://example.com/image.jpg"
            />
            {formData.featuredImage && (
              <img
                src={formData.featuredImage}
                alt="Featured"
                className="mt-2 w-full max-w-md rounded-lg border"
              />
            )}
          </div>

          {/* Excerpt */}
          <div>
            <label className="block text-sm font-medium mb-2">Excerpt</label>
            <textarea
              value={formData.excerpt || ""}
              onChange={(e) => updateField("excerpt", e.target.value)}
              className="w-full min-h-[100px] p-3 border rounded-md"
              placeholder="Short summary for SEO and previews"
            />
          </div>

          {/* Content */}
          <div>
            <label className="block text-sm font-medium mb-2">Content</label>
            <textarea
              value={formData.content || ""}
              onChange={(e) => updateField("content", e.target.value)}
              className="w-full min-h-[400px] p-4 font-mono text-sm border rounded-md"
              placeholder="Write your blog post content here..."
            />
          </div>

          {/* Categories */}
          <div>
            <label className="block text-sm font-medium mb-2">Categories</label>
            <Input
              value={formData.categoryIds.join(", ")}
              onChange={(e) => updateField("categoryIds", e.target.value.split(",").map((s: string) => s.trim()))}
              placeholder="Category IDs (comma separated)"
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium mb-2">Tags</label>
            <Input
              value={formData.tags}
              onChange={(e) => updateField("tags", e.target.value)}
              placeholder="nextjs, react, seo"
            />
          </div>

          {/* Publish Status */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="published"
              checked={formData.published}
              onChange={(e) => updateField("published", e.target.checked)}
              className="h-4 w-4"
            />
            <label htmlFor="published" className="text-sm font-medium">Publish immediately</label>
          </div>
        </div>
      </div>

      {/* RIGHT: SEO Agent Inspector Panel */}
      <BlogFormSeoPanel formData={formData} onUpdateField={updateField} />
    </div>
  );
}
