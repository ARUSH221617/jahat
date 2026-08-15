"use client";

import { BlogForm } from "../../components/blog-form";

export default function EditBlogPostPage(props: { params: Promise<{ id: string }> }) {
  return <BlogForm isNew={false} />;
}
