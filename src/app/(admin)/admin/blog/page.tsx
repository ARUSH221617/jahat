"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getBlogColumns, BlogPost } from "./columns";

export default function BlogAdminPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchPosts = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/blog?page=${page}&limit=${limit}&search=${search}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch posts");
    }
    const data = await response.json();
    return {
      data: data.posts,
      pagination: data.pagination,
    };
  };

  const handleAddPost = () => {
    router.push("/admin/blog/new");
  };

  const handleEditPost = (post: BlogPost) => {
    router.push(`/admin/blog/${post.id}/edit`);
  };

  const handleDeletePost = async (post: BlogPost) => {
    try {
      const response = await fetch(`/api/admin/blog/${post.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Post deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "Failed to delete post");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      toast.error("An error occurred while deleting the post");
      return Promise.reject();
    }
  };

  const columns = getBlogColumns(handleEditPost, handleDeletePost);

  return (
    <div className="p-6">
      <DataTable
        key={refreshTrigger}
        title="Blog Posts"
        columns={columns}
        fetchData={fetchPosts}
        onAdd={handleAddPost}
        onEdit={handleEditPost}
        onDelete={handleDeletePost}
        addButtonLabel="Add Post"
        searchPlaceholder="Search posts..."
      />
    </div>
  );
}
