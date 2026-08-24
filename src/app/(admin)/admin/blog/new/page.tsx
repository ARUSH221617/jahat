"use client";

import { BlogPostEditor } from "@/components/admin/blog/blog-post-editor";

export default function NewBlogPostPage() {
  return (
    <div className="w-full text-right" dir="rtl">
      <BlogPostEditor isNew={true} />
    </div>
  );
}
